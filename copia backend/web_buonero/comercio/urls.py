from django.urls import path
from . import views
from . import ordenes
from . import pagos

urlpatterns = [path('carrito/', views.carrito), path('carrito/combinar/', views.combinar)]
urlpatterns += [path('checkout/', ordenes.checkout), path('ordenes/', ordenes.historial),
    path('ordenes/cantidad/', ordenes.cantidad_ordenes),
    path('ordenes/<uuid:order_id>/', ordenes.detalle),
    path('gestion/ordenes/', ordenes.gestion_ordenes),
    path('gestion/ordenes/<uuid:order_id>/', ordenes.eliminar),
    path('gestion/ordenes/<uuid:order_id>/reintentar/', ordenes.reintentar)]
urlpatterns += [
    path('pagos/transbank/iniciar/<uuid:order_id>/', pagos.iniciar),
    path('pagos/transbank/confirmar/', pagos.confirmar),
    path('pagos/transbank/<uuid:order_id>/estado/', pagos.estado),
]
