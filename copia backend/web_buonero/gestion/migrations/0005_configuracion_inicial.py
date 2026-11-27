from django.db import migrations


def seed(apps, schema_editor):
    apps.get_model('gestion', 'ConfiguracionSitio').objects.using(
        schema_editor.connection.alias).get_or_create(pk=1)


class Migration(migrations.Migration):
    dependencies = [('gestion', '0004_configuracionsitio')]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
