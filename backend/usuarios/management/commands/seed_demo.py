from datetime import time
from django.core.management.base import BaseCommand, CommandError
from django.contrib.auth.models import User
from django.db import transaction
from django.conf import settings
from usuarios.models import Perfil
from productos.models import Producto
class Command(BaseCommand):
    help = 'Crea datos locales de demostracion sin duplicados'
    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError('Datos demo solo permitidos con DEBUG=True')
        admin, nuevo = User.objects.get_or_create(username='admin', defaults={'email':'admin@agroconecta.com','is_staff':True,'is_superuser':True})
        if nuevo:
            admin.set_password('admin12345'); admin.save()
        def cuenta(username, password, rol, nombre, direccion, telefono):
            user, created = User.objects.get_or_create(username=username)
            if created:
                user.set_password(password); user.save()
            defaults=dict(rol=rol,nombre_comercial=nombre,direccion=direccion,telefono=telefono,verificado=True,distrito='Sachaca' if rol=='productor' else 'Yanahuara')
            if rol=='productor':defaults.update(plazo_dias=1,plazo_extra=0,dias_entrega=list(range(7)),distritos_entrega=['Sachaca','Yanahuara','Cayma','Arequipa'],hora_inicio=time(8),hora_fin=time(18))
            perfil, _ = Perfil.objects.get_or_create(usuario=user, defaults=defaults)
            return perfil
        productor=cuenta('finca_elsol','productor123','productor','Finca El Sol','Sachaca, Arequipa (demo)','987654321')
        cuenta('resto_buenamesa','resto12345','restaurante','Restaurante La Buena Mesa','Yanahuara, Arequipa (demo)','912345678')
        datos=[('Tomates orgánicos','Tomates frescos cultivados sin pesticidas','3.50',100,'1546470427-e26264be0b0d'),('Lechugas frescas','Lechuga romana hidropónica','2.00',50,'1622206151226-18ca2c9ab4a1'),('Zanahorias','Zanahorias dulces de huerta','2.80',80,'1598170845058-32b9d6a5da37'),('Papas nativas','Papas de variedad nativa','4.20',120,'1518977676601-b53f82aba655'),('Cebollas rojas','Cebollas rojas de buena calidad','3.00',90,'1508747703725-719777637510'),('Manzanas','Manzanas del Valle','5.50',60,'1560806887-1e4cd0b6cbd6')]
        for nombre,descripcion,precio,stock,imagen in datos:
            Producto.objects.get_or_create(productor=productor,nombre=nombre,defaults=dict(descripcion=descripcion,precio=precio,stock=stock,imagen=f'https://images.unsplash.com/photo-{imagen}?w=400'))
        self.stdout.write(self.style.SUCCESS('Datos de demostracion listos'))
