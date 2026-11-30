from datetime import timedelta
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from pymongo.errors import PyMongoError
from catalogo.reservas import descartar
from catalogo.store import NoDisponible
from gestion.permissions import AdministradorActivo
from .models import Carrito, Orden
from .views import obtener_carrito, cliente_o_visitante
from .services import conciliar, notificar, preparar_pago


class CheckoutSerializer(serializers.Serializer):
    clave = serializers.UUIDField()
    nombre = serializers.CharField(max_length=160, min_length=2)
    correo = serializers.EmailField()
    metodo_pago = serializers.ChoiceField(
        choices=Orden.METODOS_PAGO, required=False, default='DIRECTO',
    )


class OrdenSerializer(serializers.ModelSerializer):
    class Meta:
        model = Orden
        fields = ['id', 'estado', 'snapshot', 'total', 'nombre', 'correo', 'creada', 'vence',
                  'notificacion', 'intentos_notificacion', 'metodo_pago', 'pago_estado',
                  'pago_detalle']
        read_only_fields = fields


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def checkout(request):
    cliente_o_visitante(request)
    s = CheckoutSerializer(data=request.data)
    s.is_valid(raise_exception=True)
    data = s.validated_data
    minutos = settings.TRANSBANK_TIMEOUT_MINUTES if data['metodo_pago'] == 'TRANSBANK' else 15
    with transaction.atomic():
        # Serializa dos solicitudes simultáneas de una misma cuenta/clave.
        get_user_model().objects.select_for_update().get(pk=request.user.pk)
        orden = Orden.objects.filter(usuario=request.user, clave=data['clave']).first()
        if not orden:
            cart = obtener_carrito(request)
            cart = Carrito.objects.select_for_update().get(pk=cart.pk)
            if not cart.lineas:
                raise serializers.ValidationError({'carrito': 'El carrito está vacío.'})
            orden = Orden.objects.create(usuario=request.user, solicitud=dict(cart.lineas),
                vence=timezone.now() + timedelta(minutes=minutos),
                estado='PAGO_PENDIENTE' if data['metodo_pago'] == 'TRANSBANK'
                       else 'CONFIRMACION_PENDIENTE', **data)
            # El intento persiste antes de modificar MongoDB. El carrito se consume
            # una sola vez después de consolidar, también durante recuperación.

    if orden.metodo_pago == 'TRANSBANK':
        # Reserva y fija el monto, pero NO descuenta stock hasta el pago aprobado.
        try:
            orden = preparar_pago(orden)
        except NoDisponible as error:
            orden.estado = 'RECHAZADA'
            orden.pago_estado = 'RECHAZADA'
            orden.save(update_fields=['estado', 'pago_estado'])
            raise serializers.ValidationError({'carrito': str(error)}) from error
        except PyMongoError:
            orden.estado = 'REVISION_REQUERIDA'
            orden.pago_estado = 'REVISION_REQUERIDA'
            orden.save(update_fields=['estado', 'pago_estado'])
            return Response(OrdenSerializer(orden).data, status=503)
        return Response(OrdenSerializer(orden).data, status=201)

    orden = conciliar(orden)
    if orden.estado == 'CONFIRMADA':
        orden = notificar(orden.pk)
    return Response(OrdenSerializer(orden).data, status=201 if orden.estado == 'CONFIRMADA' else 202)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def historial(request):
    cliente_o_visitante(request)
    return Response(OrdenSerializer(Orden.objects.filter(usuario=request.user)[:50], many=True).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def detalle(request, order_id):
    cliente_o_visitante(request)
    orden = get_object_or_404(Orden, pk=order_id, usuario=request.user)
    return Response(OrdenSerializer(conciliar(orden)).data)


@api_view(['GET'])
@permission_classes([AdministradorActivo])
def gestion_ordenes(request):
    return Response(OrdenSerializer(Orden.objects.all()[:50], many=True).data)


@api_view(['GET'])
@permission_classes([AdministradorActivo])
def cantidad_ordenes(request):
    return Response({'cantidad': Orden.objects.count()})


@api_view(['POST'])
@permission_classes([AdministradorActivo])
def reintentar(request, order_id):
    orden = get_object_or_404(Orden, pk=order_id)
    orden = conciliar(orden)
    if orden.estado == 'CONFIRMADA':
        orden = notificar(orden.pk)
    return Response(OrdenSerializer(orden).data)


@api_view(['DELETE'])
@permission_classes([AdministradorActivo])
def eliminar(request, order_id):
    orden = get_object_or_404(Orden, pk=order_id)
    try:
        descartar(str(orden.id))
    except NoDisponible as error:
        return Response({'detail': str(error)}, status=409)
    except PyMongoError:
        return Response({'detail': 'No se pudo limpiar el inventario; la orden no se eliminó.'}, status=503)
    orden.delete()
    return Response(status=204)
