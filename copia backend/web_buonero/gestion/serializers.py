from rest_framework import serializers
from .models import Pagina, ConfiguracionSitio


class PaginaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Pagina
        fields = '__all__'
        read_only_fields = ['slug', 'updated']

    def validate(self, attrs):
        def value(key):
            return attrs.get(key, getattr(self.instance, key, ''))
        errors = {}
        if value('imagen') and not value('imagen_alt').strip():
            errors['imagen_alt'] = 'Describe la imagen para lectores de pantalla.'
        if value('enlace') and not value('enlace_texto').strip():
            errors['enlace_texto'] = 'Indica el texto del enlace.'
        for key in ('imagen', 'banner', 'enlace'):
            if value(key) and not value(key).startswith(('https://', 'http://')):
                errors[key] = 'Utiliza una URL HTTP o HTTPS.'
        if errors:
            raise serializers.ValidationError(errors)
        return attrs


class ConfiguracionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConfiguracionSitio
        fields = ['tema']
