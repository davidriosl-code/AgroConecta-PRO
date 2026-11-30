from datetime import timedelta
from decimal import Decimal
from django.conf import settings
from django.contrib.auth.models import User, Group, Permission
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from gestion.models import Auditoria, Evento, Cotizacion, Recurrente
from pedidos.models import Pedido
from usuarios.models import Perfil
from usuarios.logistica import habilitado

TAG = '[DEMO] '

class Command(BaseCommand):
    help = 'Carga ejemplos locales de los modulos comerciales sin modificar pedidos, stock ni credenciales.'

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG or settings.DATABASES['default']['ENGINE'] != 'django.db.backends.sqlite3':
            raise CommandError('Solo se permite en desarrollo local con SQLite.')
        admin = User.objects.filter(username='admin', is_superuser=True, is_active=True).first()
        if not admin:
            raise CommandError('No existe el administrador demo esperado. No se realizaron cambios.')
        perfiles = {p.usuario.username:p for p in Perfil.objects.select_related('usuario').filter(usuario__is_active=True, usuario__username__in=['finca_elsol','resto_buenamesa','demo_tiabaya','demo_yura','demo_agricultor_pendiente','demo_restaurante_cayma','demo_restaurante_cerro'])}
        if not all(k in perfiles for k in ('finca_elsol','resto_buenamesa')):
            raise CommandError('Faltan las cuentas comerciales de demostracion originales.')
        counts = dict(grupos=0,cotizaciones=0,recordatorios=0,notificaciones=0,auditoria=0)
        def notify(user, title, text):
            _, created = Evento.objects.get_or_create(usuario=user,titulo=TAG+title,mensaje=text)
            counts['notificaciones'] += int(created)
        def audit(action, target, detail):
            _, created = Auditoria.objects.get_or_create(actor=admin,accion=TAG+action,objetivo=target,detalle=detail)
            counts['auditoria'] += int(created)
        groups = [ ('Consulta comercial', [('usuarios','view_perfil'),('productos','view_producto'),('pedidos','view_pedido'),('pedidos','view_resena')]), ('Inventario', [('productos','view_producto'),('productos','change_producto')]), ('Auditoria de operaciones', [('gestion','view_auditoria'),('gestion','view_historial'),('gestion','view_cotizacion')]) ]
        for name, perms in groups:
            group, created = Group.objects.get_or_create(name=TAG+name)
            if created:
                for app, code in perms:
                    group.permissions.add(Permission.objects.get(content_type__app_label=app,codename=code))
                counts['grupos']+=1
            audit('Grupo de ejemplo preparado',group.name,'Permisos nativos de Django; no se asignaron usuarios ni se concedio acceso al panel.')
        farmers = [p for p in perfiles.values() if p.rol=='productor' and habilitado(p)]
        restaurants = [p for p in perfiles.values() if p.rol=='restaurante']
        scenarios = [('Tomates y verduras: 20 kg para abastecimiento semanal.','pendiente',None,''),('Papa y zanahoria: 15 kg para el siguiente servicio.','respondida','62.50','Precio referencial; entrega a coordinar.'),('Canasta de hortalizas: 10 kg para el menu del fin de semana.','aceptada','48.00','Acuerdo ilustrativo; no genera pedido ni reserva de stock.')]
        for r in restaurants:
            for f in farmers:
                if r.distrito not in f.distritos_entrega: continue
                for text,state,amount,reply in scenarios:
                    q, created = Cotizacion.objects.get_or_create(restaurante=r,agricultor=f,solicitud=TAG+text,defaults={'estado':state,'importe':Decimal(amount) if amount else None,'respuesta':TAG+reply if reply else ''})
                    counts['cotizaciones']+=int(created)
                    if created:
                        notify(f.usuario,'Solicitud comercial de ejemplo',f'{r.nombre_comercial} · cotizacion #{q.pk}. Estado inicial: {state}.')
                        notify(r.usuario,'Cotizacion de ejemplo',f'{f.nombre_comercial} · cotizacion #{q.pk}. Estado inicial: {state}.')
            orders = Pedido.objects.filter(restaurante=r,estado='entregado').order_by('pk')[:2]
            for i,p in enumerate(orders):
                if not Recurrente.objects.filter(restaurante=r,pedido=p).exists():
                    Recurrente.objects.create(restaurante=r,pedido=p,proxima=timezone.localdate()+timedelta(days=7*(i+1)),cada_dias=7*(i+1),activo=True)
                    counts['recordatorios']+=1
                    notify(r.usuario,'Recordatorio de ejemplo programado',f'Pedido existente #{p.pk}. Repetir cada {7*(i+1)} dias; no se compra automaticamente.')
            if not orders:
                self.stdout.write(f'{r.usuario.username}: sin pedidos entregados; no se inventaron compras recurrentes.')
            notify(r.usuario,'Bienvenido a tu espacio comercial','Compara proveedores por distrito y solicita cotizaciones. Mensaje de demostracion.')
        for p in perfiles.values():
            if p.rol=='productor':
                notify(p.usuario,'Estado del perfil de ejemplo','Perfil habilitado para vender.' if habilitado(p) else 'Completa el formulario y espera la verificacion para aparecer en ventas.')
        audit('Carga de datos de demostracion','Modulos comerciales','Ejemplos identificados como DEMO; sin cambios de inventario, pedidos ni contrasenas.')
        notify(admin,'Datos de demostracion disponibles','Revisa Auditoria, Grupos y permisos, y los modulos comerciales de las cuentas demo.')
        notify(admin,'Grupos de ejemplo preparados','Los grupos tienen permisos nativos configurados y no se asignaron a usuarios.')
        notify(admin,'Control de verificaciones','Consulta la ficha de cada agricultor en Verificaciones; la carga demo no altera su estado.')
        self.stdout.write(self.style.SUCCESS('Registros nuevos: '+', '.join(f'{k}={v}' for k,v in counts.items())))
