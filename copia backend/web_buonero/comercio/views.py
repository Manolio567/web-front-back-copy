from uuid import UUID
from django.db import transaction
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from catalogo.store import producto, NoDisponible
from .models import Carrito


def cliente_o_visitante(request):
    if request.user.is_authenticated and (request.user.is_staff or not request.user.is_active):
        raise PermissionDenied('Solo clientes activos y visitantes pueden usar el carrito.')


def anon_id(request):
    try:
        return UUID(request.headers.get('X-Carrito', ''))
    except (ValueError, TypeError):
        raise serializers.ValidationError({'carrito': 'Falta un identificador anónimo UUID válido.'})


def obtener_carrito(request):
    cliente_o_visitante(request)
    if request.user.is_authenticated:
        obj, _ = Carrito.objects.get_or_create(usuario=request.user)
    else:
        obj, _ = Carrito.objects.get_or_create(pk=anon_id(request))
        if obj.usuario_id:
            raise PermissionDenied('Carrito no disponible.')
    return obj


def resumen(obj):
    from rest_framework.exceptions import NotFound
    lineas = []
    for product_id, cantidad in obj.lineas.items():
        try:
            p = producto(product_id, public=False)
            estado = 'inactivo' if not p['activo'] else 'agotado' if p['disponible'] == 0 else 'ajustar' if cantidad > p['disponible'] else 'disponible'
            lineas.append({'producto_id': product_id, 'nombre': p['nombre'], 'precio': p['precio'],
                           'cantidad': cantidad, 'subtotal': p['precio'] * cantidad,
                           'disponible': p['disponible'], 'estado': estado})
        except NotFound:
            lineas.append({'producto_id': product_id, 'nombre': 'Producto no disponible',
                           'precio': 0, 'cantidad': cantidad, 'subtotal': 0,
                           'disponible': 0, 'estado': 'inactivo'})
    return {'lineas': lineas, 'moneda': 'CLP', 'total': sum(l['subtotal'] for l in lineas),
            'comprable': bool(lineas) and all(l['estado'] == 'disponible' for l in lineas)}


@api_view(['GET', 'POST', 'PATCH', 'DELETE'])
@permission_classes([AllowAny])
def carrito(request):
    obj = obtener_carrito(request)
    if request.method == 'GET':
        return Response(resumen(obj))
    product_id = request.data.get('producto_id')
    if not isinstance(product_id, str) or not product_id:
        raise serializers.ValidationError({'producto_id': 'Identificador requerido.'})
    with transaction.atomic():
        obj = Carrito.objects.select_for_update().get(pk=obj.pk)
        if request.method == 'DELETE':
            obj.lineas.pop(product_id, None)
        else:
            cantidad = request.data.get('cantidad')
            if type(cantidad) is not int or not 1 <= cantidad <= 999:
                raise serializers.ValidationError({'cantidad': 'Debe ser un entero de 1 a 999.'})
            p = producto(product_id)
            nueva = cantidad + obj.lineas.get(product_id, 0) if request.method == 'POST' else cantidad
            if nueva > p['disponible'] or nueva > 999:
                raise NoDisponible()
            if product_id not in obj.lineas and len(obj.lineas) >= 50:
                raise serializers.ValidationError({'carrito': 'Máximo 50 productos distintos.'})
            obj.lineas[product_id] = nueva
        data = resumen(obj)
        obj.save(update_fields=['lineas'])
    return Response(data)


@api_view(['POST'])
@permission_classes([AllowAny])
def combinar(request):
    if not request.user.is_authenticated:
        from rest_framework.exceptions import NotAuthenticated
        raise NotAuthenticated()
    obj = obtener_carrito(request)
    anonymous = anon_id(request)
    ajustes = []
    with transaction.atomic():
        carts = {c.id: c for c in Carrito.objects.select_for_update().filter(pk__in=[obj.pk, anonymous]).order_by('id')}
        obj = carts[obj.pk]
        origen = carts.get(anonymous)
        if origen and origen.usuario_id is None:
            for product_id, cantidad in origen.lineas.items():
                from rest_framework.exceptions import NotFound
                try:
                    p = producto(product_id)
                    nueva = min(cantidad + obj.lineas.get(product_id, 0), p['disponible'], 999)
                except NotFound:
                    nueva = 0
                if nueva and (product_id in obj.lineas or len(obj.lineas) < 50):
                    obj.lineas[product_id] = nueva
                else:
                    nueva = 0
                ajustes.append({'producto_id': product_id, 'cantidad': nueva,
                                'mensaje': 'Carritos combinados; cantidad ajustada a disponibilidad.'})
            obj.save(update_fields=['lineas'])
            origen.delete()
        data = resumen(obj)
    return Response({**data, 'ajustes': ajustes})
