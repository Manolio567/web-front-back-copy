"""Catálogo/inventario: fuente única MongoDB, nunca un respaldo en SQL."""
import os
from functools import lru_cache
from pymongo import MongoClient
from rest_framework.exceptions import APIException, NotFound


class NoDisponible(APIException):
    status_code = 409
    default_detail = 'Producto sin disponibilidad suficiente.'


@lru_cache
def database():
    client = MongoClient(os.environ.get('MONGO_URI', 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true'),
                         serverSelectionTimeoutMS=3000, tz_aware=True)
    return client[os.environ.get('MONGO_DB', 'buhonero')]


def producto(product_id, public=True):
    query = {'_id': str(product_id)}
    if public:
        query['activo'] = True
    doc = database().productos.find_one(query)
    if not doc:
        raise NotFound('Producto inexistente o inactivo.')
    return representar(doc)


def representar(doc):
    stock_disponible = doc['stock_fisico'] - doc['stock_reservado']
    activo = doc.get('activo', True)
    if not activo:
        estado='Descontinuado'
    elif stock_disponible > 0:
        estado='Disponible'
    else:
        estado='Agotado'
    return {'id': doc['_id'], **{k: v for k, v in doc.items() if k != '_id'},
            'disponible': stock_disponible,
            'Estado': estado
    }

