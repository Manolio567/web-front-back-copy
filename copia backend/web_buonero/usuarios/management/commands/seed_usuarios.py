import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from rest_framework.authtoken.models import Token


class Command(BaseCommand):
    help = "Crea los usuarios iniciales de desarrollo de forma idempotente."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset-passwords",
            action="store_true",
            help="Actualiza también la contraseña de usuarios ya existentes.",
        )

    def handle(self, *args, **options):
        User = get_user_model()
        admin_password = os.environ.get("SEED_ADMIN_PASSWORD", "Buonero2026!")
        user_password = os.environ.get("SEED_USER_PASSWORD", "Buonero2026!")
        reset = options["reset_passwords"] or os.environ.get(
            "SEED_RESET_PASSWORDS", "False"
        ) == "True"

        usuarios = (
            ("admin", "admin@buonero.cl", admin_password, True, True),
            ("usuario_prueba", "prueba@buonero.cl", user_password, False, False),
            ("jajajacd", "caca@popo.com", user_password, False, False),
        )

        for username, email, password, is_staff, is_superuser in usuarios:
            user, created = User.objects.get_or_create(username=username)
            valores = {
                "email": email,
                "is_staff": is_staff,
                "is_superuser": is_superuser,
                "is_active": True,
            }
            cambiado = False
            for campo, valor in valores.items():
                if getattr(user, campo) != valor:
                    setattr(user, campo, valor)
                    cambiado = True

            if created or reset:
                user.set_password(password)
                cambiado = True

            if cambiado:
                user.save()

            Token.objects.get_or_create(user=user)
            accion = "Creado" if created else "Verificado"
            self.stdout.write(
                self.style.SUCCESS(f"{accion}: {username} <{email}>")
            )
