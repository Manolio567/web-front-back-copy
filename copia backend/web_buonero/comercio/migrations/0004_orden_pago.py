from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('comercio', '0003_orden_carrito_consumido'),
    ]

    operations = [
        migrations.AddField(
            model_name='orden',
            name='metodo_pago',
            field=models.CharField(
                choices=[('DIRECTO', 'Directo'), ('TRANSBANK', 'Transbank')],
                default='DIRECTO',
                max_length=16,
            ),
        ),
        migrations.AddField(
            model_name='orden',
            name='pago_token',
            field=models.CharField(blank=True, max_length=64, null=True, unique=True),
        ),
        migrations.AddField(
            model_name='orden',
            name='pago_buy_order',
            field=models.CharField(blank=True, max_length=26, null=True, unique=True),
        ),
        migrations.AddField(
            model_name='orden',
            name='pago_url',
            field=models.URLField(blank=True, max_length=255, null=True),
        ),
        migrations.AddField(
            model_name='orden',
            name='pago_estado',
            field=models.CharField(
                blank=True,
                choices=[
                    ('PENDIENTE', 'Pendiente'),
                    ('AUTORIZADA', 'Autorizada'),
                    ('RECHAZADA', 'Rechazada'),
                    ('ANULADA', 'Anulada'),
                    ('VENCIDA', 'Vencida'),
                    ('REVISION_REQUERIDA', 'Revisión requerida'),
                ],
                default='',
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name='orden',
            name='pago_detalle',
            field=models.JSONField(blank=True, default=dict),
        ),
    ]
