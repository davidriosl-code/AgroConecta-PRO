from datetime import time
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.contrib.auth.models import User
from django.db import transaction
from usuarios.models import Perfil
from productos.models import Producto

class Command(BaseCommand):
    help='Ejemplos ficticios de Arequipa. Solo DEBUG. No modifica pedidos, contraseñas ni stock existentes.'
    @transaction.atomic
    def handle(self,*args,**kwargs):
        if not settings.DEBUG: raise CommandError('Solo desarrollo local.')
        coverage=['Arequipa','Yanahuara','Cayma','Sachaca','Cerro Colorado','Tiabaya','Paucarpata','José Luis Bustamante y Rivero']
        def account(username,name,role,district,lead=None,days=None,start=8,end=14,extra=1,approved=True):
            u,new=User.objects.get_or_create(username=username)
            if new: u.set_password('AgroDemo!2026');u.save()
            p,created=Perfil.objects.get_or_create(usuario=u,defaults={'rol':role,'nombre_comercial':name,'direccion':district+', Arequipa (demo)','telefono':'000000000'})
            if p.rol!=role:raise CommandError('El nombre de usuario ya tiene otro rol: '+username)
            if not p.distrito and not p.formulario_completo:
                p.distrito=district
                if role=='productor' and lead is not None:
                    p.plazo_dias=lead;p.plazo_extra=extra;p.dias_entrega=days;p.distritos_entrega=coverage;p.hora_inicio=time(start);p.hora_fin=time(end);p.verificado=approved
                p.save()
            return p
        account('finca_elsol','Finca El Sol','productor','Sachaca',1,[0,1,2,3,4,5],8,16,0)
        account('resto_buenamesa','Restaurante La Buena Mesa','restaurante','Yanahuara')
        a=account('demo_tiabaya','Huerta Tiabaya (demo)','productor','Tiabaya',2,[0,2,4],9,13,1)
        b=account('demo_yura','Cultivos Yura (demo)','productor','Yura',4,[1,4],10,12,2)
        account('demo_agricultor_pendiente','Huerta en registro (demo)','productor','Cayma',approved=False)
        account('demo_restaurante_cayma','Cocina Cayma (demo)','restaurante','Cayma')
        account('demo_restaurante_cerro','Mesa Cerro Colorado (demo)','restaurante','Cerro Colorado')
        for p,n,pr,stock in [(a,'Lechugas frescas','2.50',60),(a,'Tomates orgánicos','4.20',100),(b,'Papas nativas','4.80',140),(b,'Zanahorias','3.20',80)]:
            Producto.objects.get_or_create(productor=p,nombre=n,defaults={'descripcion':'Producto de demostración académica.','precio':pr,'stock':stock,'imagen':'https://example.com/demo.jpg','disponible':True})
        self.stdout.write(self.style.SUCCESS('Ejemplos logísticos listos. Nuevas cuentas demo: AgroDemo!2026. Las claves existentes no se cambiaron.'))
