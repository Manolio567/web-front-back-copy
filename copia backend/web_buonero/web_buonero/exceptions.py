from pymongo.errors import PyMongoError
from rest_framework.response import Response
from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    if isinstance(exc, PyMongoError):
        return Response({'detail': 'El servicio de inventario no está disponible. Reintenta más tarde.'}, status=503)
    return exception_handler(exc, context)
