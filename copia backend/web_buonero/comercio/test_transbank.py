from datetime import timedelta
from unittest.mock import patch
from uuid import uuid4

from django.contrib.auth.models import User
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from catalogo.store import database
from .models import Orden


class FakeTransbank:
    """Implementa solo create/commit/status/refund; sin red ni credenciales."""

    def __init__(self):
        self.creadas = []
        self.confirmaciones = []
        self.consultas = []
        self.reembolsos = []
        self.montos = {}
        self.resultado = {'status': 'AUTHORIZED', 'response_code': '0'}
        self.estados = []

    def create(self, buy_order, session_id, amount, return_url):
        self.creadas.append((buy_order, session_id, amount, return_url))
        token = f'tok-{buy_order}'
        self.montos[token] = amount
        return {'url': 'https://webpay3gint.transbank.cl/pagar', 'token': token}

    def _respuesta(self, token, estado):
        return {
            'buy_order': self.creadas[0][0] if self.creadas else '',
            'session_id': '1',
            'amount': self.montos.get(token, 0),
            'status': estado,
            'response_code': '0' if estado == 'AUTHORIZED' else '-1',
            'authorization_code': '123456',
            'payment_type_code': 'VN',
            'transaction_date': '2026-11-29T12:00:00Z',
            'card_detail': {'card_number': '1234'},
        }

    def commit(self, token):
        self.confirmaciones.append(token)
        return self._respuesta(token, self.resultado['status'])

    def status(self, token):
        self.consultas.append(token)
        estado = self.estados.pop(0) if self.estados else self.resultado['status']
        return self._respuesta(token, estado)

    def refund(self, token, amount):
        self.reembolsos.append((token, amount))
        return {}


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
class PagoTransbankTests(APITestCase):
    def setUp(self):
        self.pid = str(uuid4())
        self.db = database()
        self.db.productos.insert_one({
            '_id': self.pid, 'nombre': 'Producto de pago', 'descripcion': 'Prueba',
            'precio': 1000, 'moneda': 'CLP', 'stock_fisico': 10, 'stock_reservado': 0,
            'activo': True, 'imagenes': ['https://example.com/a.png'] * 4,
        })
        self.anon = str(uuid4())
        self.client.credentials(HTTP_X_CARRITO=self.anon)
        self.client.post('/carrito/', {'producto_id': self.pid, 'cantidad': 1}, format='json')
        self.usuario = User.objects.create_user('pagador')
        self.client.force_authenticate(self.usuario)
        self.client.post('/carrito/combinar/')

    def tearDown(self):
        ids = [str(o.id) for o in Orden.objects.all()]
        self.db.reservas.delete_many({'_id': {'$in': ids}})
        self.db.movimientos.delete_many({'_id': {'$in': ids}})
        self.db.productos.delete_one({'_id': self.pid})

    def checkout(self):
        respuesta = self.client.post('/checkout/', {
            'clave': str(uuid4()), 'nombre': 'Cliente Pago',
            'correo': 'pago@example.com', 'metodo_pago': 'TRANSBANK',
        }, format='json')
        self.assertEqual(respuesta.status_code, 201, respuesta.data)
        return respuesta.data['id']

    def producto(self):
        return self.db.productos.find_one({'_id': self.pid})

    def test_checkout_reserva_pero_no_descuenta_stock(self):
        oid = self.checkout()
        orden = Orden.objects.get(pk=oid)
        self.assertEqual(orden.estado, 'PAGO_PENDIENTE')
        self.assertEqual(orden.pago_estado, 'PENDIENTE')
        self.assertEqual(orden.total, 1000)
        self.assertEqual(self.producto()['stock_fisico'], 10)
        self.assertEqual(self.producto()['stock_reservado'], 1)
        self.assertEqual(self.db.movimientos.count_documents({'_id': oid}), 0)
        self.assertEqual(self.client.get('/carrito/').data['lineas'][0]['cantidad'], 1)

    def test_iniciar_es_idempotente_y_devuelve_url(self):
        oid = self.checkout()
        falso = FakeTransbank()
        with patch('comercio.pagos.transaccion', return_value=falso):
            primera = self.client.post(f'/pagos/transbank/iniciar/{oid}/')
            segunda = self.client.post(f'/pagos/transbank/iniciar/{oid}/')
        self.assertEqual(primera.status_code, 201)
        self.assertEqual(segunda.status_code, 200)
        self.assertEqual(segunda.data['token'], primera.data['token'])
        self.assertEqual(len(falso.creadas), 1)
        buy_order, session_id, amount, return_url = falso.creadas[0]
        self.assertEqual(len(buy_order), 26)
        self.assertEqual(session_id, str(self.usuario.id))
        self.assertEqual(amount, 1000)
        self.assertTrue(return_url.endswith('/pagos/transbank/confirmar/'))
        self.assertEqual(Orden.objects.get(pk=oid).pago_buy_order, buy_order)

    def test_confirmar_autorizado_confirma_stock_correo_y_no_repite_commit(self):
        oid = self.checkout()
        falso = FakeTransbank()
        with patch('comercio.pagos.transaccion', return_value=falso):
            iniciar = self.client.post(f'/pagos/transbank/iniciar/{oid}/')
            token = iniciar.data['token']
            primera = self.client.post('/pagos/transbank/confirmar/', {'token_ws': token}, format='json')
            segunda = self.client.post('/pagos/transbank/confirmar/', {'token_ws': token}, format='json')

        self.assertEqual(primera.status_code, 200)
        self.assertEqual(primera.data['estado'], 'CONFIRMADA')
        self.assertEqual(primera.data['pago_estado'], 'AUTORIZADA')
        self.assertEqual(segunda.status_code, 200)
        self.assertEqual(len(falso.confirmaciones), 1)
        orden = Orden.objects.get(pk=oid)
        self.assertEqual(orden.notificacion, 'ENVIADA')
        self.assertEqual(orden.pago_detalle['authorization_code'], '123456')
        self.assertNotIn('card_detail', orden.pago_detalle)
        self.assertEqual(self.producto()['stock_fisico'], 9)
        self.assertEqual(self.producto()['stock_reservado'], 0)
        self.assertEqual(self.db.movimientos.count_documents({'_id': oid}), 1)
        self.assertEqual(self.client.get('/carrito/').data['lineas'], [])

    def test_commit_rechazado_libera_reserva_y_conserva_carrito(self):
        oid = self.checkout()
        falso = FakeTransbank()
        falso.resultado = {'status': 'REJECTED', 'response_code': '-1'}
        with patch('comercio.pagos.transaccion', return_value=falso):
            token = self.client.post(f'/pagos/transbank/iniciar/{oid}/').data['token']
            respuesta = self.client.post('/pagos/transbank/confirmar/', {'token_ws': token}, format='json')

        self.assertEqual(respuesta.status_code, 409)
        self.assertEqual(respuesta.data['pago_estado'], 'RECHAZADA')
        self.assertEqual(self.producto()['stock_fisico'], 10)
        self.assertEqual(self.producto()['stock_reservado'], 0)
        self.assertEqual(self.client.get('/carrito/').data['lineas'][0]['cantidad'], 1)

    def test_cancelacion_en_transbank_anula_y_libera(self):
        oid = self.checkout()
        falso = FakeTransbank()
        with patch('comercio.pagos.transaccion', return_value=falso):
            self.client.post(f'/pagos/transbank/iniciar/{oid}/')
        buy_order = Orden.objects.get(pk=oid).pago_buy_order
        respuesta = self.client.post('/pagos/transbank/confirmar/', {
            'TBK_TOKEN': 'cancelado', 'TBK_ORDEN_COMPRA': buy_order,
        }, format='json')
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['pago_estado'], 'ANULADA')
        self.assertEqual(Orden.objects.get(pk=oid).estado, 'CANCELADA')
        self.assertEqual(self.producto()['stock_reservado'], 0)

    def test_orden_vencida_no_puede_iniciar(self):
        oid = self.checkout()
        orden = Orden.objects.get(pk=oid)
        orden.vence = timezone.now() - timedelta(seconds=1)
        orden.save(update_fields=['vence'])
        respuesta = self.client.post(f'/pagos/transbank/iniciar/{oid}/')
        self.assertEqual(respuesta.status_code, 410)
        self.assertEqual(Orden.objects.get(pk=oid).estado, 'VENCIDA')
        self.assertEqual(self.producto()['stock_reservado'], 0)

    def test_estado_recupera_orden_si_se_perdio_el_callback(self):
        oid = self.checkout()
        falso = FakeTransbank()
        falso.estados = ['INITIALIZED', 'AUTHORIZED']
        with patch('comercio.pagos.transaccion', return_value=falso):
            self.client.post(f'/pagos/transbank/iniciar/{oid}/')
            pendiente = self.client.get(f'/pagos/transbank/{oid}/estado/')
            self.assertEqual(pendiente.data['pago_estado'], 'PENDIENTE')
            eventual = self.client.get(f'/pagos/transbank/{oid}/estado/')
        self.assertEqual(eventual.status_code, 200)
        self.assertEqual(eventual.data['estado'], 'CONFIRMADA')
        self.assertEqual(Orden.objects.get(pk=oid).pago_estado, 'AUTORIZADA')
        self.assertEqual(self.producto()['stock_fisico'], 9)

    def test_checkout_directo_no_cambia(self):
        respuesta = self.client.post('/checkout/', {
            'clave': str(uuid4()), 'nombre': 'Cliente', 'correo': 'directo@example.com',
        }, format='json')
        self.assertEqual(respuesta.status_code, 201)
        self.assertEqual(respuesta.data['estado'], 'CONFIRMADA')
        self.assertEqual(respuesta.data['metodo_pago'], 'DIRECTO')
        self.assertEqual(self.producto()['stock_fisico'], 9)

    def test_confirmar_desde_navegador_redirige_a_la_tienda(self):
        oid = self.checkout()
        falso = FakeTransbank()
        with patch('comercio.pagos.transaccion', return_value=falso):
            token = self.client.post(f'/pagos/transbank/iniciar/{oid}/').data['token']
            respuesta = self.client.post(
                '/pagos/transbank/confirmar/', f'token_ws={token}',
                content_type='application/x-www-form-urlencoded',
                HTTP_ACCEPT='text/html,application/xhtml+xml',
            )
        self.assertEqual(respuesta.status_code, 302)
        self.assertIn('/?pago=autorizado&orden=', respuesta['Location'])
        self.assertTrue(respuesta['Location'].endswith('#resumen'))
        self.assertEqual(Orden.objects.get(pk=oid).estado, 'CONFIRMADA')
