"""Configuración del SDK de Transbank para Webpay Plus.

Todas las credenciales salen de settings/Django, nunca del código fuente.
Se construye una transacción por llamada (barato) para que los tests puedan
parchear ``transaccion`` sin depender de caches.
"""
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from transbank.common.integration_api_keys import IntegrationApiKeys
from transbank.common.integration_type import IntegrationType
from transbank.common.options import WebpayOptions
from transbank.webpay.webpay_plus.transaction import Transaction

# Credenciales públicas del ambiente de integración (API v1.2). La api key
# corta de la versión anterior devuelve 401; se toma del propio SDK para que
# nunca se desincronice con la versión instalada.
INTEGRATION_COMMERCE_CODE = '597055555532'
INTEGRATION_API_KEY = IntegrationApiKeys.WEBPAY


def transaccion():
    """Devuelve un ``Transaction`` de Webpay Plus según los settings activos."""
    ambiente = settings.TRANSBANK_INTEGRATION_TYPE.upper()
    if ambiente not in ('TEST', 'LIVE'):
        raise ImproperlyConfigured(
            'TRANSBANK_INTEGRATION_TYPE debe ser TEST o LIVE.'
        )

    commerce_code = settings.TRANSBANK_COMMERCE_CODE
    api_key = settings.TRANSBANK_API_KEY
    if ambiente == 'LIVE' and (
        commerce_code == INTEGRATION_COMMERCE_CODE or api_key == INTEGRATION_API_KEY
    ):
        raise ImproperlyConfigured(
            'No se pueden usar las credenciales de integración en producción.'
        )

    tipo = IntegrationType.LIVE if ambiente == 'LIVE' else IntegrationType.TEST
    return Transaction(WebpayOptions(commerce_code, api_key, tipo))


def buy_order(orden):
    """Transbank acepta como máximo 26 caracteres para buy_order."""
    return str(orden.id).replace('-', '')[:26]


def session_id(orden):
    """Identificador de sesión (máximo 61 caracteres)."""
    return str(orden.usuario_id)[:61]
