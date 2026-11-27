from django.urls import path
from . import views
from . import ordenes

urlpatterns = [path('carrito/', views.carrito), path('carrito/combinar/', views.combinar)]
urlpatterns += [path('checkout/', ordenes.checkout), path('ordenes/', ordenes.historial),
    path('ordenes/<uuid:order_id>/', ordenes.detalle),
    path('gestion/ordenes/', ordenes.gestion_ordenes),
    path('gestion/ordenes/<uuid:order_id>/reintentar/', ordenes.reintentar)]
