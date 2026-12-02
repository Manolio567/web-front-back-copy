import logging
from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from pymongo.errors import PyMongoError
from catalogo.reservas import reservar, finalizar
from catalogo.store import NoDisponible
from .models import Orden, Carrito

logger = logging.getLogger(__name__)


def consumir_carrito(orden):
    with transaction.atomic():
        actual = Orden.objects.select_for_update().get(pk=orden.pk)
        if actual.estado == 'CONFIRMADA' and not actual.carrito_consumido:
            cart = Carrito.objects.select_for_update().filter(usuario_id=actual.usuario_id).first()
            if cart:
                for pid, qty in actual.solicitud.items():
                    restante = cart.lineas.get(pid, 0) - qty
                    if restante > 0:
                        cart.lineas[pid] = restante
                    else:
                        cart.lineas.pop(pid, None)
                cart.save(update_fields=['lineas'])
            actual.carrito_consumido = True
            actual.save(update_fields=['carrito_consumido'])


def conciliar(orden):
    if orden.estado not in ('CONFIRMACION_PENDIENTE', 'REVISION_REQUERIDA'):
        if orden.estado == 'CONFIRMADA':
            consumir_carrito(orden)
            exportar_compras(orden)
        return orden
    try:
        doc = reservar(str(orden.id), orden.solicitud, orden.vence)
        if doc is None:
            orden.estado = 'VENCIDA'
        else:
            doc = finalizar(str(orden.id))
            orden.snapshot = doc['snapshot']
            orden.total = sum(l['subtotal'] for l in orden.snapshot)
            orden.estado = doc['estado']
        orden.save(update_fields=['estado', 'snapshot', 'total'])
    except NoDisponible:
        # Un rechazo de la transacción de reserva no deja reservas parciales.
        # Si el fallo aparece al consolidar, conservar revisión para no ocultar inventario reservado.
        from catalogo.store import database
        doc = database().reservas.find_one({'_id': str(orden.id)})
        orden.estado = 'REVISION_REQUERIDA' if doc else 'RECHAZADA'
        orden.save(update_fields=['estado'])
    except PyMongoError:
        orden.estado = 'REVISION_REQUERIDA'
        orden.save(update_fields=['estado'])
    logger.info('orden resultado fecha=%s actor=%s correlacion=%s estado=%s',
                timezone.now().isoformat(), orden.usuario_id, orden.id, orden.estado)
    if orden.estado == 'CONFIRMADA':
        consumir_carrito(orden)
    return orden

def exportar_compras(orden):
    """Actualiza el CSV sin afectar una compra ya confirmada."""
    try:
        from scripts.guardar_compras import guardar_compras_csv
        archivo = guardar_compras_csv()
        logger.info('compras exportadas fecha=%s correlacion=%s archivo=%s',
                    timezone.now().isoformat(), orden.id, archivo)
    except Exception:
        # El CSV es una exportación; un problema de disco no revierte la orden.
        logger.exception('fallo exportando compra fecha=%s correlacion=%s',
                         timezone.now().isoformat(), orden.id)

def notificar(order_id):
    with transaction.atomic():
        orden = Orden.objects.select_for_update().get(pk=order_id)
        if orden.estado != 'CONFIRMADA' or orden.notificacion == 'ENVIADA':
            return orden
        orden.intentos_notificacion += 1
        try:
            count = send_mail('Resumen de compra El Buhonero',
                f'Orden {orden.id}\nEstado: CONFIRMADA\nTotal: {orden.total} CLP',
                settings.DEFAULT_FROM_EMAIL, [orden.correo], fail_silently=False)
            if count:
                orden.notificacion = 'ENVIADA'
        except Exception:
            # Un fallo SMTP no puede revertir la compra ni revelar credenciales en logs.
            logger.warning('notificacion pendiente fecha=%s actor=%s correlacion=%s',
                           timezone.now().isoformat(), orden.usuario_id, orden.id)
        orden.save(update_fields=['notificacion', 'intentos_notificacion'])
    return orden

# --- Webpay Plus -----------------------------------------------------------

def preparar_pago(orden):
    """Reserva el inventario y fija el monto; NO descuenta stock ni notifica.

    La reserva se crea antes de cobrar para que el snapshot (y por lo tanto el
    total cobrado) no pueda cambiar mientras el cliente está en Transbank.
    """
    doc = reservar(str(orden.id), orden.solicitud, orden.vence)
    if doc is None:
        orden.estado = 'VENCIDA'
        orden.pago_estado = 'VENCIDA'
        orden.save(update_fields=['estado', 'pago_estado'])
        return orden
    orden.snapshot = doc['snapshot']
    orden.total = sum(linea['subtotal'] for linea in doc['snapshot'])
    orden.estado = 'PAGO_PENDIENTE'
    orden.pago_estado = 'PENDIENTE'
    orden.save(update_fields=['snapshot', 'total', 'estado', 'pago_estado'])
    return orden


def detalle_pago(respuesta):
    """Guarda solo campos no sensibles del resultado de Transbank."""
    campos = (
        'buy_order', 'session_id', 'amount', 'status', 'response_code',
        'authorization_code', 'payment_type_code', 'transaction_date',
        'accounting_date', 'installments_number', 'balance',
    )
    return {campo: respuesta[campo] for campo in campos if campo in respuesta}


def aplicar_respuesta(orden, respuesta):
    """Aplica el resultado de commit/status de Transbank a la orden.

    Solo confirma (finalizar + correo) cuando hay AUTHORIZED y el monto
    coincide con el total de la orden. En caso contrario libera la reserva.
    """
    estado_tx = str(respuesta.get('status', '')).upper()
    with transaction.atomic():
        actual = Orden.objects.select_for_update().get(pk=orden.pk)
        if actual.estado == 'CONFIRMADA' and actual.pago_estado == 'AUTORIZADA':
            return actual
        if estado_tx in ('INITIALIZED', 'PENDING'):
            actual.pago_detalle = detalle_pago(respuesta)
            actual.save(update_fields=['pago_detalle'])
            return actual
        aprobado = (
            estado_tx == 'AUTHORIZED'
            and str(respuesta.get('response_code')) == '0'
        )
        try:
            monto_ok = (
                respuesta.get('amount') is not None
                and abs(float(respuesta['amount']) - float(actual.total)) < 0.01
            )
        except (TypeError, ValueError):
            monto_ok = False
        if aprobado and monto_ok:
            actual.pago_estado = 'AUTORIZADA'
        elif not aprobado:
            actual.pago_estado = 'RECHAZADA'
        else:
            actual.pago_estado = 'REVISION_REQUERIDA'
        actual.pago_detalle = detalle_pago(respuesta)
        actual.save(update_fields=['pago_estado', 'pago_detalle'])

    if actual.pago_estado == 'AUTORIZADA':
        doc = finalizar(str(actual.id), confirmar=True)
        if not doc or doc.get('estado') != 'CONFIRMADA':
            raise NoDisponible('La reserva no se pudo confirmar; requiere revisión.')
        with transaction.atomic():
            actual = Orden.objects.select_for_update().get(pk=actual.pk)
            actual.estado = 'CONFIRMADA'
            actual.save(update_fields=['estado'])
        consumir_carrito(actual)
        notificar(actual.pk)
        return actual

    try:
        descartar(str(actual.id))
    except (NoDisponible, PyMongoError):
        with transaction.atomic():
            actual.estado = 'REVISION_REQUERIDA'
            actual.pago_estado = 'REVISION_REQUERIDA'
            actual.save(update_fields=['estado', 'pago_estado'])
    else:
        with transaction.atomic():
            actual.estado = 'RECHAZADA'
            actual.save(update_fields=['estado'])
    return actual


def anular_pago(orden, pago_estado='ANULADA', estado_final='CANCELADA'):
    """Cancela o vence el pago y libera la reserva sin cobro."""
    with transaction.atomic():
        actual = Orden.objects.select_for_update().get(pk=orden.pk)
        if actual.estado == 'CONFIRMADA':
            return actual
        actual.pago_estado = pago_estado
        actual.save(update_fields=['pago_estado'])
    try:
        descartar(str(actual.id))
    except (NoDisponible, PyMongoError):
        return marcar_revision(actual)
    with transaction.atomic():
        actual.estado = estado_final
        actual.save(update_fields=['estado'])
    return actual


def marcar_revision(orden):
    with transaction.atomic():
        actual = Orden.objects.select_for_update().get(pk=orden.pk)
        actual.estado = 'REVISION_REQUERIDA'
        actual.pago_estado = 'REVISION_REQUERIDA'
        actual.save(update_fields=['estado', 'pago_estado'])
    return actual


def reembolsar(orden):
    """Intenta devolver un cobro ya autorizado que no se pudo concretar."""
    if not orden.pago_token or not orden.total:
        return False
    try:
        from .transbank import transaccion
        transaccion().refund(orden.pago_token, float(orden.total))
        return True
    except Exception:
        logger.warning('reembolso fallido fecha=%s correlacion=%s',
                       timezone.now().isoformat(), orden.id)
        return False