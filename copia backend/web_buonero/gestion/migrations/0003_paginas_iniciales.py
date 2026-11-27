from django.db import migrations


def seed(apps, schema_editor):
    Pagina = apps.get_model('gestion', 'Pagina')
    for slug, titulo, texto in [
        ('inicio', 'Armería El Buhonero', 'Equipamiento, seguridad y atención cercana en un solo lugar.'),
        ('contacto', 'Contacto', 'Estamos para ayudarte. Envíanos tu consulta.'),
        ('nosotros', 'Quiénes somos', 'En Armería El Buhonero nos dedicamos al equipamiento deportivo y de seguridad, con atención responsable y personalizada.'),
    ]:
        Pagina.objects.using(schema_editor.connection.alias).get_or_create(
            slug=slug, defaults={'titulo': titulo, 'texto': texto})


class Migration(migrations.Migration):
    dependencies = [('gestion', '0002_pagina')]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
