"""Endpoints de Webpay Plus (transbank-sdk).

Flujo:
    1. POST /checkout/ con ``metodo_pago: "TRANSBANK"`` reserva el stock y fija el total.
    2. POST /pagos/transbank/iniciar/ crea la transacción y devuelve la URL de Transbank.
    3. Transbank redirige al cliente a /pagos/transbank/confirmar/ con ``token_ws``.
    4. Ese endpoint hace commit; solo si hay AUTHORIZED se descuenta stock y se notifica.
"""
import logging
from django.conf import settings
from django.db import transaction
from django.http import HttpResponseRedirect
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from drf_spectacular.utils import extend_schema, inline_serializer
from urllib.parse import urlencode
from pymongo.errors import PyMongoError
from requests import RequestException
from rest_framework import serializers
from rest_framework.decorators import (
    api_view, authentication_classes, permission_classes,
)
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from transbank.error.transbank_error import TransbankError

from catalogo.store import NoDisponible
from .models import Orden
from .ordenes import OrdenSerializer
from .services import (
    aplicar_respuesta, anular_pago, marcar_revision, reembolsar,
)
from .transbank import buy_order, session_id, transaccion
from .views import cliente_o_visitante

logger = logging.getLogger(__name__)

ESTADOS_TERMINALES = ('AUTORIZADA', 'RECHAZADA', 'ANULADA', 'VENCIDA', 'REVISION_REQUERIDA')
ESTADOS_RETORNO = {
    'AUTORIZADA': 'autorizado', 'RECHAZADA': 'rechazado', 'ANULADA': 'cancelado',
    'VENCIDA': 'expirado', 'REVISION_REQUERIDA': 'revision', 'PENDIENTE': 'pendiente',
}

PagoResponse = inline_serializer(name='PagoTransbankResponse', fields={
    'orden_id': serializers.UUIDField(),
    'estado': serializers.CharField(),
    'metodo_pago': serializers.CharField(),
    'pago_estado': serializers.CharField(),
    'total': serializers.IntegerField(),
    'pago_detalle': serializers.DictField(),
    'token': serializers.CharField(required=False),
    'url': serializers.URLField(required=False),
    'detalle': serializers.CharField(required=False),
    'orden': serializers.DictField(required=False),
})
IniciarRequest = inline_serializer(name='IniciarPagoRequest', fields={})
ConfirmarRequest = inline_serializer(name='ConfirmarTransbankRequest', fields={
    'token_ws': serializers.CharField(required=False),
    'TBK_TOKEN': serializers.CharField(required=False),
    'TBK_ORDEN_COMPRA': serializers.CharField(required=False),
})


def resumen_pago(orden):
    return {
        'orden_id': str(orden.id),
        'estado': orden.estado,
        'metodo_pago': orden.metodo_pago,
        'pago_estado': orden.pago_estado,
        'total': orden.total,
        'pago_detalle': orden.pago_detalle,
    }


def _es_terminal(orden):
    return orden.estado != 'PAGO_PENDIENTE' or orden.pago_estado in ESTADOS_TERMINALES


def _datos_peticion(request):
    datos = request.query_params.dict()
    datos.update(request.data.dict() if hasattr(request.data, 'dict') else dict(request.data))
    return datos


def _retorno(request, datos, estado='', codigo=200):
    """JSON para clientes API; redirección a la tienda para el navegador.

    Transbank publica el callback desde el navegador del cliente: devolver JSON
    dejaría al usuario en la API. Los clientes que piden JSON (tests, SPA) siguen
    recibiendo el mismo cuerpo y código de estado de siempre.
    """
    accept = request.headers.get('Accept', '')
    tipo = request.headers.get('Content-Type', '').split(';')[0].strip().lower()
    es_navegador = (
        request.method == 'POST'
        and tipo in ('application/x-www-form-urlencoded', 'multipart/form-data')
    ) or (request.method == 'GET' and 'text/html' in accept)
    if not es_navegador or 'application/json' in accept:
        return Response(datos, status=codigo)
    if not estado:
        estado = ESTADOS_RETORNO.get(
            datos.get('pago_estado', ''),
            'autorizado' if datos.get('estado') == 'CONFIRMADA' else 'pendiente',
        )
    consulta = urlencode({'pago': estado, 'orden': datos.get('orden_id', '')})
    return HttpResponseRedirect(
        f"{settings.TRANSBANK_FRONT_URL.rstrip('/')}/?{consulta}#resumen"
    )


@extend_schema(summary='Iniciar pago Webpay Plus', description='Crea la transacción y devuelve la URL de redirección.',
               request=IniciarRequest,
               responses={200: PagoResponse, 201: PagoResponse, 410: PagoResponse, 502: PagoResponse})
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def iniciar(request, order_id):
    """Crea la transacción Webpay Plus y entrega la URL de pago al frontend."""
    cliente_o_visitante(request)
    orden = get_object_or_404(Orden, pk=order_id, usuario=request.user)
    if orden.metodo_pago != 'TRANSBANK':
        raise serializers.ValidationError({'pago': 'La orden no fue creada con Transbank.'})
    if orden.pago_token:
        return Response({**resumen_pago(orden), 'token': orden.pago_token,
                         'url': orden.pago_url}, status=200)
    if orden.estado != 'PAGO_PENDIENTE':
        raise serializers.ValidationError({'pago': f'La orden está {orden.estado}.'})
    if not orden.snapshot or orden.total <= 0:
        raise serializers.ValidationError({'pago': 'La orden no tiene un monto calculado.'})
    if orden.vence <= timezone.now():
        orden = anular_pago(orden, pago_estado='VENCIDA', estado_final='VENCIDA')
        return Response({**resumen_pago(orden), 'detail': 'La orden expiró.'}, status=410)

    with transaction.atomic():
        actual = Orden.objects.select_for_update().get(pk=orden.pk)
        if actual.pago_token:
            return Response({**resumen_pago(actual), 'token': actual.pago_token,
                             'url': actual.pago_url}, status=200)
        try:
            resultado = transaccion().create(
                buy_order=buy_order(actual),
                session_id=session_id(actual),
                amount=float(actual.total),
                return_url=settings.TRANSBANK_RETURN_URL,
            )
        except TransbankError as error:
            logger.warning('creacion transbank fallida orden=%s codigo=%s', actual.id,
                           getattr(error, 'code', None))
            return Response({'detail': 'Transbank rechazó la creación de la transacción.'}, status=502)
        except (RequestException, ValueError) as error:
            logger.warning('creacion transbank sin conexion orden=%s', actual.id)
            return Response({'detail': 'No se pudo conectar con Transbank.'}, status=503)

    if not isinstance(resultado, dict) or not resultado.get('token') or not resultado.get('url'):
        return Response({'detail': 'Respuesta inválida de Transbank.'}, status=502)

    actual.pago_token = resultado['token']
    actual.pago_url = resultado['url']
    actual.pago_buy_order = buy_order(actual)
    actual.pago_estado = 'PENDIENTE'
    actual.save(update_fields=['pago_token', 'pago_url', 'pago_buy_order', 'pago_estado'])
    return Response({**resumen_pago(actual), 'token': actual.pago_token,
                     'url': actual.pago_url}, status=201)


@csrf_exempt
@extend_schema(summary='Callback de Webpay Plus', description='Recibe token_ws (o TBK_TOKEN si canceló) y concreta la orden.',
               request=ConfirmarRequest,
               responses={200: PagoResponse, 400: PagoResponse, 404: PagoResponse,
                          409: PagoResponse, 410: PagoResponse, 502: PagoResponse})
@api_view(['GET', 'POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def confirmar(request):
    """Callback de Transbank: hace commit y concreta (o revierte) la compra."""
    datos = _datos_peticion(request)

    # El cliente canceló en la pasarela: Transbank envía TBK_TOKEN en vez de token_ws.
    if not datos.get('token_ws') and datos.get('TBK_TOKEN'):
        orden = Orden.objects.filter(
            pago_buy_order=datos.get('TBK_ORDEN_COMPRA'), metodo_pago='TRANSBANK',
        ).first()
        if not orden:
            return _retorno(request, {'detail': 'No se encontró la orden cancelada.'},
                            'error', 404)
        return _retorno(request, resumen_pago(anular_pago(orden)), 'cancelado')

    token = datos.get('token_ws')
    if not token:
        raise serializers.ValidationError({'token_ws': 'Requerido.'})

    orden = Orden.objects.filter(pago_token=token, metodo_pago='TRANSBANK').first()
    if not orden:
        return _retorno(request, {'detail': 'No se encontró la orden para ese token.'},
                        'error', 404)
    if _es_terminal(orden):
        return _retorno(request, resumen_pago(orden))

    if orden.vence <= timezone.now():
        orden = anular_pago(orden, pago_estado='VENCIDA', estado_final='VENCIDA')
        return _retorno(request, {**resumen_pago(orden), 'detail': 'La reserva expiró antes del pago.'},
                        'expirado', 410)

    try:
        resultado = transaccion().commit(token)
    except TransbankError as error:
        logger.warning('commit transbank fallido orden=%s codigo=%s', orden.id,
                       getattr(error, 'code', None))
        return _retorno(request, resumen_pago(marcar_revision(orden)), 'revision', 502)
    except (RequestException, ValueError):
        return _retorno(request, resumen_pago(marcar_revision(orden)), 'revision', 503)

    try:
        orden = aplicar_respuesta(orden, resultado)
    except NoDisponible as error:
        reembolsar(orden)
        return _retorno(request, {**resumen_pago(marcar_revision(orden)), 'detail': str(error)},
                        'revision', 409)
    except PyMongoError:
        return _retorno(request, resumen_pago(marcar_revision(orden)), 'revision', 503)

    confirmada = orden.estado == 'CONFIRMADA'
    respuesta = {**resumen_pago(orden), **({'orden': OrdenSerializer(orden).data} if confirmada else {})}
    return _retorno(request, respuesta, codigo=200 if confirmada else 409)


@extend_schema(summary='Estado del pago Webpay Plus', description='Consulta Transbank; si ya fue autorizado, recupera la orden.',
               responses={200: PagoResponse, 409: PagoResponse, 502: PagoResponse})
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def estado(request, order_id):
    """Consulta el estado en Transbank; si ya fue autorizada, recupera la orden."""
    orden = get_object_or_404(Orden, pk=order_id)
    if not (request.user.is_staff or orden.usuario_id == request.user.id):
        raise PermissionDenied('No puedes consultar esta orden.')
    if orden.metodo_pago != 'TRANSBANK':
        raise serializers.ValidationError({'pago': 'La orden no usa Transbank.'})
    if not orden.pago_token:
        return Response(resumen_pago(orden), status=200)

    if orden.pago_estado in ('PENDIENTE', ''):
        try:
            resultado = transaccion().status(orden.pago_token)
        except TransbankError:
            return Response({**resumen_pago(orden), 'detail': 'No se pudo consultar Transbank.'}, status=502)
        except (RequestException, ValueError):
            return Response({**resumen_pago(orden), 'detail': 'No se pudo conectar con Transbank.'}, status=503)
        try:
            orden = aplicar_respuesta(orden, resultado)
        except NoDisponible as error:
            reembolsar(orden)
            return Response({**resumen_pago(marcar_revision(orden)), 'detail': str(error)}, status=409)
        except PyMongoError:
            return Response(resumen_pago(marcar_revision(orden)), status=503)

    return Response({**resumen_pago(orden), 'orden': OrdenSerializer(orden).data}, status=200)
