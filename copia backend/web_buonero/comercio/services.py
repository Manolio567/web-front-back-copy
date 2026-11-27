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
