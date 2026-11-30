from rest_framework import mixins, viewsets
from rest_framework.permissions import AllowAny
from .models import Pagina
from .permissions import AdministradorActivo
from .serializers import PaginaSerializer
from rest_framework.generics import RetrieveUpdateAPIView
from .models import ConfiguracionSitio, MensajeContacto
from .serializers import ConfiguracionSerializer, MensajeContactoSerializer

class PaginaViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin,
                    mixins.UpdateModelMixin, viewsets.GenericViewSet):
    queryset = Pagina.objects.all()
    serializer_class = PaginaSerializer
    lookup_field = 'slug'

    def get_permissions(self):
        return [AllowAny() if self.action in ('list', 'retrieve') else AdministradorActivo()]


class ConfiguracionView(RetrieveUpdateAPIView):
    serializer_class = ConfiguracionSerializer

    def get_permissions(self):
        return [AllowAny() if self.request.method in ('GET', 'HEAD', 'OPTIONS') else AdministradorActivo()]

    def get_object(self):
        return ConfiguracionSitio.objects.get(pk=1)

#nuevo
class MensajeContactoViewSet(mixins.CreateModelMixin, mixins.ListModelMixin,
                             mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    queryset = MensajeContacto.objects.all()
    serializer_class = MensajeContactoSerializer

    def get_permissions(self):
        return [AllowAny() if self.action == 'create' else AdministradorActivo()]