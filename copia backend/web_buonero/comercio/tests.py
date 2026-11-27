from uuid import uuid4
from django.contrib.auth.models import User
from rest_framework.test import APITestCase
from catalogo.store import database
from .models import Carrito
from .models import Orden
from django.test import override_settings
from unittest.mock import patch
from django.utils import timezone
from datetime import timedelta
from concurrent.futures import ThreadPoolExecutor
from catalogo.reservas import reservar, finalizar
from catalogo.store import NoDisponible
from pymongo.errors import PyMongoError


class CarritoTests(APITestCase):
    def setUp(self):
        self.reserva_ids = []
        self.pid = str(uuid4())
        self.db = database()
        self.db.productos.insert_one({'_id': self.pid, 'nombre': 'Accesorio de prueba',
            'descripcion': 'Prueba aislada', 'precio': 1000, 'moneda': 'CLP',
            'stock_fisico': 10, 'stock_reservado': 0, 'activo': True,
            'imagenes': ['https://example.com/a.png'] * 4})
        self.anon = str(uuid4())
        self.client.credentials(HTTP_X_CARRITO=self.anon)

    def tearDown(self):
        ids = self.reserva_ids + [str(o.id) for o in Orden.objects.all()]
        self.db.reservas.delete_many({'_id': {'$in': ids}})
        self.db.movimientos.delete_many({'_id': {'$in': ids}})
        self.db.productos.delete_one({'_id': self.pid})

    def add(self, qty=1, **extra):
        return self.client.post('/carrito/', {'producto_id': self.pid, 'cantidad': qty, **extra}, format='json')

    def test_precios_autoritativos_sin_reserva_y_linea_unica(self):
        self.assertEqual(self.add(precio=1).data['total'], 1000)
        data = self.add(2).data
        self.assertEqual(len(data['lineas']), 1)
        self.assertEqual(data['total'], 3000)
        self.assertEqual(self.db.productos.find_one({'_id': self.pid})['stock_reservado'], 0)
        self.assertEqual(self.client.patch('/carrito/', {'producto_id': self.pid, 'cantidad': 2}, format='json').data['total'], 2000)
        self.assertEqual(self.client.delete('/carrito/', {'producto_id': self.pid}, format='json').data['lineas'], [])

    def test_invalidos_no_modifican_carrito(self):
        self.add()
        for qty in (0, -1, 1.5, True, '2', 1000):
            self.assertEqual(self.add(qty).status_code, 400)
        self.assertEqual(self.add(10).status_code, 409)
        self.db.productos.update_one({'_id': self.pid}, {'$set': {'activo': False}})
        self.assertEqual(self.add().status_code, 404)
        self.assertEqual(self.client.get('/carrito/').data['lineas'][0]['estado'], 'inactivo')

    def test_merge_idempotente_y_roles(self):
        self.add(3)
        user = User.objects.create_user('comprador')
        self.client.force_authenticate(user)
        self.add(2)
        r = self.client.post('/carrito/combinar/')
        self.assertEqual(r.data['lineas'][0]['cantidad'], 5)
        self.assertTrue(r.data['ajustes'])
        self.assertEqual(self.client.post('/carrito/combinar/').data['lineas'][0]['cantidad'], 5)
        user.is_staff = True
        user.save()
        self.assertEqual(self.client.get('/carrito/').status_code, 403)

    def test_no_consulta_carrito_ajeno(self):
        owner = User.objects.create_user('propietario')
        Carrito.objects.create(id=self.anon, usuario=owner)
        self.assertEqual(self.client.get('/carrito/').status_code, 403)

    def test_catalogo_paginado_y_producto_inactivo(self):
        r = self.client.get('/productos/')
        self.assertEqual(r.status_code, 200)
        self.assertLessEqual(len(r.data['results']), 50)
        self.assertEqual(self.client.get(f'/productos/{self.pid}/').status_code, 200)
        self.db.productos.update_one({'_id': self.pid}, {'$set': {'activo': False}})
        self.assertEqual(self.client.get(f'/productos/{self.pid}/').status_code, 404)

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
    def test_checkout_snapshot_idempotencia_propiedad_y_notificacion(self):
        self.add(2)
        user = User.objects.create_user('comprador')
        self.client.force_authenticate(user)
        self.client.post('/carrito/combinar/')
        payload = {'clave': str(uuid4()), 'nombre': 'Cliente de prueba', 'correo': 'cliente@example.com'}
        r = self.client.post('/checkout/', payload, format='json')
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data['estado'], 'CONFIRMADA')
        oid = r.data['id']
        for _ in range(5):
            self.assertEqual(self.client.post('/checkout/', payload, format='json').data['id'], oid)
        self.assertEqual(Orden.objects.count(), 1)
        self.assertEqual(self.db.movimientos.count_documents({'_id': str(oid)}), 1)
        self.assertEqual(self.db.productos.find_one({'_id': self.pid})['stock_fisico'], 8)
        self.assertEqual(self.client.get('/carrito/').data['lineas'], [])
        self.db.productos.update_one({'_id': self.pid}, {'$set': {'precio': 9000, 'nombre': 'Editado'}})
        detail = self.client.get(f'/ordenes/{oid}/')
        self.assertEqual(detail.data['snapshot'][0]['precio'], 1000)
        self.assertEqual(detail.data['notificacion'], 'ENVIADA')
        self.client.force_authenticate(User.objects.create_user('ajeno'))
        self.assertEqual(self.client.get(f'/ordenes/{oid}/').status_code, 404)

    def test_rechazo_conserva_carrito_y_correo_fallido_no_revierte(self):
        self.add()
        user = User.objects.create_user('cliente')
        self.client.force_authenticate(user)
        self.client.post('/carrito/combinar/')
        payload = {'clave': str(uuid4()), 'nombre': 'Cliente', 'correo': 'c@example.com'}
        with patch('comercio.services.send_mail', side_effect=OSError('fallo SMTP')):
            r = self.client.post('/checkout/', payload, format='json')
        self.assertEqual(r.data['estado'], 'CONFIRMADA')
        self.assertEqual(r.data['notificacion'], 'PENDIENTE')
        self.add()
        self.db.productos.update_one({'_id': self.pid}, {'$set': {'activo': False}})
        payload['clave'] = str(uuid4())
        r = self.client.post('/checkout/', payload, format='json')
        self.assertEqual(r.data['estado'], 'RECHAZADA')
        self.assertTrue(self.client.get('/carrito/').data['lineas'])

    def test_reserva_indivisible_y_expiracion(self):
        oid = str(uuid4()); self.reserva_ids.append(oid)
        with self.assertRaises(NoDisponible):
            reservar(oid, {self.pid: 1, 'producto-inexistente': 1}, timezone.now() + timedelta(minutes=15))
        self.assertEqual(self.db.productos.find_one({'_id': self.pid})['stock_reservado'], 0)
        reservar(oid, {self.pid: 1}, timezone.now() + timedelta(minutes=15))
        self.db.reservas.update_one({'_id': oid}, {'$set': {'vence': timezone.now() - timedelta(seconds=1)}})
        self.assertEqual(finalizar(oid)['estado'], 'VENCIDA')
        p = self.db.productos.find_one({'_id': self.pid})
        self.assertEqual((p['stock_fisico'], p['stock_reservado']), (10, 0))

    def test_ultima_unidad_20_repeticiones(self):
        for _ in range(20):
            self.db.productos.update_one({'_id': self.pid}, {'$set': {'stock_fisico': 1, 'stock_reservado': 0}})
            ids = [str(uuid4()), str(uuid4())]; self.reserva_ids.extend(ids)
            def competir(oid):
                try:
                    reservar(oid, {self.pid: 1}, timezone.now() + timedelta(minutes=15))
                    return True
                except NoDisponible:
                    return False
            with ThreadPoolExecutor(max_workers=2) as pool:
                self.assertEqual(sum(pool.map(competir, ids)), 1)
            p = self.db.productos.find_one({'_id': self.pid})
            self.assertEqual((p['stock_fisico'], p['stock_reservado']), (1, 1))

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
    def test_interrupcion_se_recupera_y_reintento_correo(self):
        self.add()
        user = User.objects.create_user('cliente')
        self.client.force_authenticate(user)
        self.client.post('/carrito/combinar/')
        data = {'clave': str(uuid4()), 'nombre': 'Cliente', 'correo': 'c@example.com'}
        with patch('comercio.services.finalizar', side_effect=PyMongoError('interrupción')):
            r = self.client.post('/checkout/', data, format='json')
        self.assertEqual(r.data['estado'], 'REVISION_REQUERIDA')
        oid = r.data['id']
        self.assertEqual(self.client.get(f'/ordenes/{oid}/').data['estado'], 'CONFIRMADA')
        user.is_staff = True; user.save()
        r = self.client.post(f'/gestion/ordenes/{oid}/reintentar/')
        self.assertEqual(r.data['notificacion'], 'ENVIADA')
        self.assertEqual(self.db.movimientos.count_documents({'_id': str(oid)}), 1)

    def test_checkout_roles_y_validaciones(self):
        self.assertEqual(self.client.post('/checkout/', {}).status_code, 401)
        user = User.objects.create_user('admin', is_staff=True)
        self.client.force_authenticate(user)
        self.assertEqual(self.client.post('/checkout/', {}).status_code, 403)
        user.is_staff = False; user.save()
        self.assertEqual(self.client.post('/checkout/', {}).status_code, 400)
        self.assertEqual(Orden.objects.count(), 0)
