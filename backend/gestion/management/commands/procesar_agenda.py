from django.core.management.base import BaseCommand
from gestion.services import vencimientos
class Command(BaseCommand):
    help='Libera pedidos vencidos y genera recordatorios recurrentes.'
    def handle(self,*args,**kwargs):
        vencimientos();self.stdout.write(self.style.SUCCESS('Agenda procesada'))
