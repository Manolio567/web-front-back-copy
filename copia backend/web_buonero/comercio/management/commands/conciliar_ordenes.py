from django.core.management.base import BaseCommand
from comercio.models import Orden
from comercio.services import conciliar, notificar


class Command(BaseCommand):
    help = 'Recupera compras interrumpidas, libera vencidas y reintenta notificaciones pendientes.'

    def handle(self, *args, **options):
        for orden in Orden.objects.exclude(estado__in=['RECHAZADA', 'VENCIDA', 'CANCELADA']).iterator():
            orden = conciliar(orden)
            if orden.estado == 'CONFIRMADA' and orden.notificacion == 'PENDIENTE':
                orden = notificar(orden.pk)
            self.stdout.write(f'{orden.pk} {orden.estado} {orden.notificacion}')
