"""Transacciones MongoDB: inventario y marcador idempotente cambian juntos."""
from datetime import datetime, timezone
from pymongo import ReturnDocument
from pymongo.read_concern import ReadConcern
from pymongo.write_concern import WriteConcern
from .store import database, NoDisponible


def transaccion(callback):
    db = database()
    with db.client.start_session() as session:
        return session.with_transaction(callback, read_concern=ReadConcern('snapshot'),
                                        write_concern=WriteConcern('majority'))


def reservar(order_id, lineas, vence):
    db = database()
    def run(session):
        previo = db.reservas.find_one({'_id': order_id}, session=session)
        if previo:
            return previo
        if vence <= datetime.now(timezone.utc):
            return None
        snapshot = []
        for pid, cantidad in sorted(lineas.items()):
            p = db.productos.find_one_and_update({
                '_id': pid, 'activo': True,
                '$expr': {'$gte': [{'$subtract': ['$stock_fisico', '$stock_reservado']}, cantidad]},
            }, {'$inc': {'stock_reservado': cantidad}}, session=session, return_document=ReturnDocument.AFTER)
            if not p:
                raise NoDisponible(f'No se pudo reservar el producto {pid}. No se reservó ninguna línea.')
            snapshot.append({'producto_id': pid, 'nombre': p['nombre'], 'precio': p['precio'],
                             'moneda': p['moneda'], 'cantidad': cantidad, 'subtotal': p['precio'] * cantidad})
        doc = {'_id': order_id, 'estado': 'RESERVADA', 'snapshot': snapshot, 'vence': vence}
        db.reservas.insert_one(doc, session=session)
        return doc
    return transaccion(run)


def finalizar(order_id, confirmar=True):
    db = database()
    def run(session):
        doc = db.reservas.find_one({'_id': order_id}, session=session)
        if not doc or doc['estado'] != 'RESERVADA':
            return doc
        estado = 'CONFIRMADA' if confirmar and doc['vence'] > datetime.now(timezone.utc) else 'VENCIDA'
        for line in doc['snapshot']:
            qty = line['cantidad']
            cambios = {'stock_reservado': -qty}
            if estado == 'CONFIRMADA':
                cambios['stock_fisico'] = -qty
            result = db.productos.update_one({'_id': line['producto_id'],
                'stock_reservado': {'$gte': qty}, 'stock_fisico': {'$gte': qty}},
                {'$inc': cambios}, session=session)
            if result.modified_count != 1:
                raise NoDisponible('Inventario inconsistente; requiere revisión.')
        db.reservas.update_one({'_id': order_id, 'estado': 'RESERVADA'}, {'$set': {'estado': estado}}, session=session)
        db.movimientos.insert_one({'_id': order_id, 'tipo': estado, 'fecha': datetime.now(timezone.utc),
                                   'lineas': doc['snapshot']}, session=session)
        return {**doc, 'estado': estado}
    return transaccion(run)


def descartar(order_id):
    """Libera una reserva pendiente y borra el rastro de la orden en Mongo."""
    db = database()
    def run(session):
        doc = db.reservas.find_one({'_id': order_id}, session=session)
        if doc and doc.get('estado') == 'RESERVADA':
            for line in doc['snapshot']:
                qty = line['cantidad']
                resultado = db.productos.update_one(
                    {'_id': line['producto_id'], 'stock_reservado': {'$gte': qty}},
                    {'$inc': {'stock_reservado': -qty}},
                    session=session,
                )
                if resultado.modified_count != 1:
                    raise NoDisponible('No se pudo liberar la reserva; la orden no se eliminó.')
        db.reservas.delete_one({'_id': order_id}, session=session)
        db.movimientos.delete_one({'_id': order_id}, session=session)
    return transaccion(run)
