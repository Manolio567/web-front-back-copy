from datetime import timedelta
from django.contrib.auth import get_user_model
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from gestion.permissions import AdministradorActivo
from .models import Carrito, Orden
from .views import obtener_carrito, cliente_o_visitante
from .services import conciliar, notificar


class CheckoutSerializer(serializers.Serializer):
    clave = serializers.UUIDField()
    nombre = serializers.CharField(max_length=160, min_length=2)
    correo = serializers.EmailField()


class OrdenSerializer(serializers.ModelSerializer):
    class Meta:
        model = Orden
        fields = ['id', 'estado', 'snapshot', 'total', 'nombre', 'correo', 'creada', 'vence',
                  'notificacion', 'intentos_notificacion']
        read_only_fields = fields


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def checkout(request):
    cliente_o_visitante(request)
    s = CheckoutSerializer(data=request.data)
    s.is_valid(raise_exception=True)
    data = s.validated_data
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
                vence=timezone.now() + timedelta(minutes=15), **data)
            # El intento persiste antes de modificar MongoDB. El carrito se consume
            # una sola vez después de consolidar, también durante recuperación.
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


@api_view(['POST'])
@permission_classes([AdministradorActivo])
def reintentar(request, order_id):
    orden = get_object_or_404(Orden, pk=order_id)
    orden = conciliar(orden)
    if orden.estado == 'CONFIRMADA':
        orden = notificar(orden.pk)
    return Response(OrdenSerializer(orden).data)
