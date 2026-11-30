from rest_framework.routers import DefaultRouter
from django.urls import path
from .views import PaginaViewSet, ConfiguracionView, MensajeContactoViewSet

router = DefaultRouter()
router.register('paginas', PaginaViewSet)
router.register('contacto', MensajeContactoViewSet)
urlpatterns = [path('configuracion/', ConfiguracionView.as_view())] + router.urls
