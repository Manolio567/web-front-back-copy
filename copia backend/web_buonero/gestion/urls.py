from rest_framework.routers import DefaultRouter
from django.urls import path
from .views import PaginaViewSet, ConfiguracionView

router = DefaultRouter()
router.register('paginas', PaginaViewSet)
urlpatterns = [path('configuracion/', ConfiguracionView.as_view())] + router.urls
