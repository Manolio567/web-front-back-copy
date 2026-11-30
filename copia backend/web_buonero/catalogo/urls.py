from django.urls import path
from . import views

urlpatterns = [
    path('productos/', views.listado),
    path('productos/<str:product_id>/', views.detalle),
    path('gestion/productos/', views.gestion_productos),
    path('gestion/productos/<str:product_id>/', views.editar),
    path('gestion/productos/<str:product_id>/stock/', views.ajustar_stock),
]