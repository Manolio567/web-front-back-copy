from uuid import uuid4
from pymongo import ReturnDocument
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from gestion.permissions import AdministradorActivo
from .store import database, producto, representar, NoDisponible
from datetime import datetime, timezone

class ProductoSerializer(serializers.Serializer):
    nombre = serializers.CharField(max_length=160)
    categoria = serializers.CharField(max_length=100, required=False, allow_blank=True, default='')
    descripcion = serializers.CharField(max_length=10000)
    precio = serializers.IntegerField(min_value=1)
    stock_fisico = serializers.IntegerField(min_value=0)
    imagenes = serializers.ListField(child=serializers.CharField(), min_length=4, max_length=6)

    def validate_imagenes(self, values):
        if any(not v.startswith(('http://', 'https://', 'data:image/')) for v in values):
            raise serializers.ValidationError('Usa imágenes HTTP(S) o archivos de imagen válidos.')
        return values

@api_view(['GET'])
@permission_classes([AllowAny])
def listado(request):
    try:
        page = max(1, int(request.query_params.get('page', 1)))
    except (ValueError, TypeError):
        raise serializers.ValidationError({'page': 'Debe ser un entero.'})
    db = database()
    query = {'activo': True}
    docs = db.productos.find(query).sort('_id', 1).skip((page - 1) * 50).limit(50)
    return Response({'count': db.productos.count_documents(query), 'page': page,
                     'results': [representar(p) for p in docs]})


@api_view(['GET'])
@permission_classes([AllowAny])
def detalle(request, product_id):
    return Response(producto(product_id))


@api_view(['GET', 'POST'])
@permission_classes([AdministradorActivo])
def gestion_productos(request):
    if request.method == 'GET':
        docs = database().productos.find({}).sort('_id', 1)
        return Response([representar(p) for p in docs])

    serializer = ProductoSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    doc = {
        '_id': str(uuid4()),
        **serializer.validated_data,
        'moneda': 'CLP',
        'stock_reservado': 0,
        'activo': request.data.get('activo', True) is not False,
    }
    database().productos.insert_one(doc)
    return Response(representar(doc), status=201)


@api_view(['GET', 'PATCH'])
@permission_classes([AdministradorActivo])
def editar(request, product_id):
    if request.method == 'GET':
        return Response(producto(product_id, public=False))
    permitidos = {'nombre', 'categoria', 'descripcion', 'precio', 'imagenes', 'activo'}
    if set(request.data) - permitidos:
        raise serializers.ValidationError({'campos': 'Identificador, moneda y stock no son editables aquí.'})
    serializer = ProductoSerializer(data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    cambios = serializer.validated_data
    if 'activo' in request.data:
        if type(request.data['activo']) is not bool:
            raise serializers.ValidationError({'activo': 'Debe ser booleano.'})
        cambios['activo'] = request.data['activo']
    producto(product_id, public=False)
    if cambios:
        doc = database().productos.find_one_and_update({'_id': product_id}, {'$set': cambios}, return_document=ReturnDocument.AFTER)
        return Response(representar(doc))
    return Response(producto(product_id, public=False))

# nuevas vistas

@api_view(['POST', 'PATCH'])
@permission_classes([AdministradorActivo])
def ajustar_stock(request, product_id):
    nuevo_stock = request.data.get('stock_fisico')
    if type(nuevo_stock) is not int or nuevo_stock < 0:
        raise serializers.ValidationError({'stock_fisico': 'Debe ser un entero mayor o igual a 0.'})

    db = database()
    anterior = producto(product_id, public=False)  # Verifica que exista (404 si no)

    # Operación atómica: impide bajar stock_fisico por debajo de stock_reservado bajo concurrencia
    doc = db.productos.find_one_and_update(
        {'_id': product_id, 'stock_reservado': {'$lte': nuevo_stock}},
        {'$set': {'stock_fisico': nuevo_stock}},
        return_document=ReturnDocument.AFTER,
    )
    if not doc:
        raise serializers.ValidationError({
            'stock_fisico': 'No puede ser menor al stock reservado actual.'
        })

    # Registro de auditoría exigido por RF-19
    db.ajustes_stock.insert_one({
        'producto_id': product_id,
        'valor_anterior': anterior['stock_fisico'],
        'valor_nuevo': nuevo_stock,
        'administrador': request.user.username,
        'fecha': datetime.now(timezone.utc),
    })
    return Response(representar(doc))