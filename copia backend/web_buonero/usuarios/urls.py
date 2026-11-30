from django.urls import re_path

from . import views

# Se aceptan las rutas con o sin barra final para facilitar el consumo del frontend.
urlpatterns = [
    re_path(r'^login/?$', views.login, name='login'),
    re_path(r'^register/?$', views.register, name='register'),
    re_path(r'^profile/?$', views.profile, name='profile'),
    re_path(r'^logout/?$', views.logout, name='logout'),
    re_path(r'^usuarios/cantidad/?$', views.cantidad_usuarios, name='cantidad-usuarios'),
    re_path(r'^usuarios/listado/?$', views.listado_usuarios, name='listado-usuarios'),
]
