from django.db import models


class Pagina(models.Model):
    slug = models.SlugField(primary_key=True, choices=[
        ('inicio', 'Inicio'), ('contacto', 'Contacto'), ('nosotros', 'Quiénes somos')])
    titulo = models.CharField(max_length=160)
    texto = models.TextField(max_length=10000)
    imagen = models.URLField(blank=True, max_length=1000)
    imagen_alt = models.CharField(blank=True, max_length=240)
    banner = models.URLField(blank=True, max_length=1000)
    enlace = models.URLField(blank=True, max_length=1000)
    enlace_texto = models.CharField(blank=True, max_length=100)
    correo = models.EmailField(blank=True)
    telefono = models.CharField(blank=True, max_length=40)
    direccion = models.CharField(blank=True, max_length=240)
    horario = models.CharField(blank=True, max_length=240)
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['slug']


class ConfiguracionSitio(models.Model):
    TEMAS = [('violeta', 'Violeta'), ('bosque', 'Bosque'), ('oceano', 'Océano'), ('claro', 'Claro')]
    id = models.PositiveSmallIntegerField(primary_key=True, default=1, editable=False)
    tema = models.CharField(max_length=12, choices=TEMAS, default='violeta')

class Usuario(models.Model):
    # Opciones predefinidas para el rol
    ROLES = [
        ('VISITANTE', 'Visitante'),
        ('CLIENTE', 'Cliente'),
        ('ADMINISTRADOR', 'Administrador'),
    ]

    nombre = models.CharField(max_length=100, null=True, blank=True)
    apellido = models.CharField(max_length=100, null=True, blank=True)
    correo = models.EmailField(max_length=240, unique=True, null=True, blank=True)
    rol = models.CharField(max_length=50, choices=ROLES, default='VISITANTE', null=True, blank=True)

    # Atributos de llenado automático para fechas
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Usuario'
        verbose_name_plural = 'Usuarios'
        ordering = ['nombre']

    def __str__(self):
        return f"{self.nombre} {self.apellido} - {self.rol}"


class MensajeContacto(models.Model):
    nombre = models.CharField(max_length=100)
    correo = models.EmailField()
    asunto = models.CharField(max_length=150, blank=True, default='')
    mensaje = models.TextField()
    creado_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-creado_en']