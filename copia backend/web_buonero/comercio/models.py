import uuid
from django.conf import settings
from django.db import models


class Carrito(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    usuario = models.OneToOneField(settings.AUTH_USER_MODEL, null=True, blank=True,
                                  on_delete=models.CASCADE)
    lineas = models.JSONField(default=dict)


class Orden(models.Model):
    METODOS_PAGO = [('DIRECTO', 'Directo'), ('TRANSBANK', 'Transbank')]
    PAGO_ESTADOS = [
        ('PENDIENTE', 'Pendiente'),
        ('AUTORIZADA', 'Autorizada'),
        ('RECHAZADA', 'Rechazada'),
        ('ANULADA', 'Anulada'),
        ('VENCIDA', 'Vencida'),
        ('REVISION_REQUERIDA', 'Revisión requerida'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    clave = models.UUIDField()
    solicitud = models.JSONField()
    snapshot = models.JSONField(default=list)
    total = models.PositiveBigIntegerField(default=0)
    estado = models.CharField(max_length=32, default='CONFIRMACION_PENDIENTE')
    nombre = models.CharField(max_length=160)
    correo = models.EmailField()
    creada = models.DateTimeField(auto_now_add=True)
    vence = models.DateTimeField()
    notificacion = models.CharField(max_length=20, default='PENDIENTE')
    intentos_notificacion = models.PositiveIntegerField(default=0)
    carrito_consumido = models.BooleanField(default=False)

    # Pago: DIRECTO conserva el flujo original; TRANSBANK deja la orden en
    # PAGO_PENDIENTE hasta que Webpay responde AUTHORIZED.
    metodo_pago = models.CharField(max_length=16, choices=METODOS_PAGO, default='DIRECTO')
    pago_token = models.CharField(max_length=64, null=True, blank=True, unique=True)
    pago_buy_order = models.CharField(max_length=26, null=True, blank=True, unique=True)
    pago_url = models.URLField(max_length=255, null=True, blank=True)
    pago_estado = models.CharField(max_length=20, choices=PAGO_ESTADOS, blank=True, default='')
    pago_detalle = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ['-creada']
        constraints = [models.UniqueConstraint(fields=['usuario', 'clave'], name='orden_clave_por_usuario')]
