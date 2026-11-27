from django.urls import path
from . import views

urlpatterns = [path('productos/', views.listado),
               path('productos/<str:product_id>/', views.detalle),
               path('gestion/productos/', views.crear),
               path('gestion/productos/<str:product_id>/', views.editar)]
