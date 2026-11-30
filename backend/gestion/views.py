from rest_framework import status
from decimal import Decimal
from datetime import timedelta
import csv,io
from django.db import transaction
from django.db.models import Q,Avg,F
from django.http import HttpResponse
from django.utils import timezone
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied,ValidationError
from rest_framework.response import Response
from rest_framework.authtoken.models import Token
from usuarios.models import Perfil
from usuarios.logistica import habilitado,validar_entrega,opciones,asignar_cupo
from pedidos.models import Pedido,DetallePedido
from pedidos.serializers import PedidoSerializer
from productos.models import Producto
from .models import Bloqueo,Favorito,Evento,Auditoria,Cotizacion,Mensaje,Recurrente
from .services import aviso,registrar,vencimientos,ACTIVOS

def comercial(request,rol=None):
    p=getattr(request.user,'perfil',None)
    if not p or (rol and p.rol!=rol):raise PermissionDenied('Rol no permitido')
    return p

def admin(request):
    if not request.user.is_superuser:raise PermissionDenied('Solo administrador')
def orden(request,pk,lock=False):
    p=comercial(request)
    qs=Pedido.objects.filter(Q(productor=p)|Q(restaurante=p))
    if lock:qs=qs.select_for_update()
    return get_object_or_404(qs,pk=pk)

class Logout(APIView):
    permission_classes=[IsAuthenticated]
    def post(self,request):
        Token.objects.filter(user=request.user).delete();return Response(status=status.HTTP_204_NO_CONTENT)

class ConfigSerializer(serializers.Serializer):
    descripcion=serializers.CharField(max_length=1500,allow_blank=True)
    costo_envio=serializers.DecimalField(max_digits=8,decimal_places=2,min_value=Decimal('0'))
    confirmacion_horas=serializers.IntegerField(min_value=1,max_value=72)
    duracion_turno=serializers.IntegerField(min_value=1,max_value=4,required=False)
    capacidad_turno=serializers.IntegerField(min_value=1,max_value=5,required=False)
class Config(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):return Response(ConfigSerializer(comercial(request,'productor')).data)
    @transaction.atomic
    def put(self,request):
        p=Perfil.objects.select_for_update().get(pk=comercial(request,'productor').pk);s=ConfigSerializer(data=request.data);s.is_valid(raise_exception=True)
        if any(s.validated_data.get(k,getattr(p,k))!=getattr(p,k) for k in ['duracion_turno','capacidad_turno']):
            if p.pedidos_recibidos.filter(estado__in=ACTIVOS+['entregado'],entrega_estimada__gte=timezone.now()-timedelta(hours=4)).exists():raise ValidationError('No cambies duración o capacidad mientras existan turnos reservados próximos.')
            duracion=s.validated_data.get('duracion_turno',p.duracion_turno)
            if p.hora_inicio and p.hora_fin and p.hora_fin.hour-p.hora_inicio.hour<duracion:raise ValidationError('La duración supera el horario de entregas.')
        for k,v in s.validated_data.items():setattr(p,k,v)
        p.save();return Response(ConfigSerializer(p).data)
class BloqueoSerializer(serializers.ModelSerializer):
    class Meta:model=Bloqueo;fields=['id','fecha','motivo']
class Bloqueos(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):return Response(BloqueoSerializer(comercial(request,'productor').bloqueos.order_by('fecha'),many=True).data)
    @transaction.atomic
    def post(self,request):
        p=Perfil.objects.select_for_update().get(pk=comercial(request,'productor').pk);s=BloqueoSerializer(data=request.data);s.is_valid(raise_exception=True);fecha=s.validated_data['fecha']
        if fecha<timezone.localdate():raise ValidationError('No puedes bloquear fechas pasadas.')
        if p.pedidos_recibidos.filter(estado__in=ACTIVOS,entrega_estimada__date=fecha).exists():raise ValidationError('Hay pedidos activos en esa fecha. Reprograma primero.')
        b,_=Bloqueo.objects.update_or_create(agricultor=p,fecha=fecha,defaults={'motivo':s.validated_data.get('motivo','')});return Response(BloqueoSerializer(b).data,status=status.HTTP_201_CREATED)
    def delete(self,request,pk):get_object_or_404(Bloqueo,pk=pk,agricultor=comercial(request,'productor')).delete();return Response(status=status.HTTP_204_NO_CONTENT)
class Favoritos(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):return Response(list(comercial(request,'restaurante').proveedores_favoritos.values_list('pk',flat=True)))
    def post(self,request,pk):
        r=comercial(request,'restaurante');p=get_object_or_404(Perfil,pk=pk,rol='productor')
        if not habilitado(p):raise ValidationError('Proveedor no disponible.')
        Favorito.objects.get_or_create(restaurante=r,agricultor=p);return Response(status=status.HTTP_201_CREATED)
    def delete(self,request,pk):Favorito.objects.filter(restaurante=comercial(request,'restaurante'),agricultor_id=pk).delete();return Response(status=status.HTTP_204_NO_CONTENT)
class Eventos(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):
        vencimientos();return Response(list(request.user.eventos_agro.order_by('-creado').values('id','titulo','mensaje','creado','leido')[:100]))
    def post(self,request):request.user.eventos_agro.filter(leido=False).update(leido=True);return Response(status=status.HTTP_204_NO_CONTENT)
class Revision(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):
        admin(request);return Response(list(Perfil.objects.filter(rol='productor').values('id','nombre_comercial','distrito','plazo_dias','plazo_extra','dias_entrega','distritos_entrega','hora_inicio','hora_fin','formulario_completo','verificado','observacion','revisado_en')))
    @transaction.atomic
    def post(self,request,pk):
        admin(request);p=get_object_or_404(Perfil.objects.select_for_update(),pk=pk,rol='productor');aprobar=request.data.get('aprobar');motivo=str(request.data.get('motivo','')).strip()[:1500]
        if type(aprobar)!=bool or (not aprobar and not motivo):raise ValidationError('Indica decisión y motivo si observas el formulario.')
        if aprobar and not p.formulario_completo:raise ValidationError('Formulario incompleto.')
        p.verificado=aprobar;p.observacion='' if aprobar else motivo;p.revisado_en=timezone.now();p.save();Auditoria.objects.create(actor=request.user,accion='Verificación aprobada' if aprobar else 'Formulario observado',objetivo=f'Perfil #{p.pk}',detalle=motivo);aviso(p.usuario,'Perfil aprobado' if aprobar else 'Corrige tu formulario',motivo);return Response({'verificado':p.verificado})
class Auditorias(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):admin(request);return Response(list(Auditoria.objects.order_by('-creado').values('actor__username','accion','objetivo','detalle','creado')[:200]))
class Reprogramar(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request,pk):
        p=orden(request,pk);return Response(opciones(p.productor,p.distrito_entrega or p.restaurante.distrito,p.pk))
    @transaction.atomic
    def post(self,request,pk):
        p=orden(request,pk,True);actor=comercial(request);action=request.data.get('accion');farmer=Perfil.objects.select_for_update().get(pk=p.productor_id)
        if p.estado not in ['pendiente','confirmado','preparando'] or (p.estado=='pendiente' and p.vence_en and p.vence_en<=timezone.now()):raise ValidationError('No puedes reprogramar este pedido.')
        if action=='proponer' and actor.pk==p.productor_id:
            f=serializers.DateTimeField().run_validation(request.data.get('fecha'));validar_entrega(farmer,p.restaurante,f,p.pk);p.propuesta_entrega=f;p.save(update_fields=['propuesta_entrega']);aviso(p.restaurante.usuario,f'Nueva propuesta de entrega #{p.pk}',str(f))
        elif action in ['aceptar','rechazar'] and actor.pk==p.restaurante_id and p.propuesta_entrega:
            if action=='aceptar':
                validar_entrega(farmer,p.restaurante,p.propuesta_entrega,p.pk);p.entrega_estimada=p.propuesta_entrega;p.distrito_entrega=p.restaurante.distrito;p.turno_cupo=asignar_cupo(farmer,p.entrega_estimada,p.pk);p.turno_duracion=farmer.duracion_turno
            p.propuesta_entrega=None;p.save(update_fields=['entrega_estimada','propuesta_entrega','distrito_entrega','turno_cupo','turno_duracion']);registrar(p,request.user,'Reprogramación '+action)
        else:raise PermissionDenied('Acción no permitida.')
        return Response(PedidoSerializer(p).data)
class CotizacionSerializer(serializers.ModelSerializer):
    agricultor_nombre=serializers.CharField(source='agricultor.nombre_comercial',read_only=True)
    restaurante_nombre=serializers.CharField(source='restaurante.nombre_comercial',read_only=True)
    class Meta:model=Cotizacion;fields=['id','agricultor','agricultor_nombre','restaurante_nombre','solicitud','respuesta','importe','estado','creado']
class Cotizaciones(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):
        p=comercial(request);return Response(CotizacionSerializer(Cotizacion.objects.filter(Q(restaurante=p)|Q(agricultor=p)).select_related('restaurante','agricultor').order_by('-creado'),many=True).data)
    def post(self,request):
        r=comercial(request,'restaurante');p=get_object_or_404(Perfil,pk=request.data.get('agricultor'),rol='productor');text=serializers.CharField(max_length=2000).run_validation(request.data.get('solicitud'))
        if not habilitado(p) or r.distrito not in p.distritos_entrega:raise ValidationError('Proveedor sin cobertura o sin verificar.')
        c=Cotizacion.objects.create(restaurante=r,agricultor=p,solicitud=text);aviso(p.usuario,'Nueva cotización',r.nombre_comercial);return Response(CotizacionSerializer(c).data,status=status.HTTP_201_CREATED)
    @transaction.atomic
    def patch(self,request,pk):
        p=comercial(request);c=get_object_or_404(Cotizacion.objects.select_for_update().filter(Q(restaurante=p)|Q(agricultor=p)),pk=pk)
        if p.pk==c.agricultor_id and c.estado=='pendiente':
            c.importe=serializers.DecimalField(max_digits=10,decimal_places=2,min_value=Decimal('0.01')).run_validation(request.data.get('importe'));c.respuesta=serializers.CharField(max_length=2000,allow_blank=True).run_validation(request.data.get('respuesta',''));c.estado='respondida';aviso(c.restaurante.usuario,'Cotización respondida',c.agricultor.nombre_comercial)
        elif p.pk==c.restaurante_id and c.estado=='respondida' and request.data.get('estado') in ['aceptada','rechazada']:
            c.estado=request.data['estado'];aviso(c.agricultor.usuario,'Cotización '+c.estado,c.restaurante.nombre_comercial)
        else:raise ValidationError('Transición no permitida.')
        c.save();return Response(CotizacionSerializer(c).data)
class Chat(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request,pk):return Response(list(orden(request,pk).mensajes.order_by('creado').values('autor__username','texto','creado')[:200]))
    def post(self,request,pk):
        p=orden(request,pk);t=serializers.CharField(max_length=1000).run_validation(request.data.get('texto'));Mensaje.objects.create(pedido=p,autor=request.user,texto=t);return Response(status=status.HTTP_201_CREATED)
class Recurrencias(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):return Response(list(Recurrente.objects.filter(restaurante=comercial(request,'restaurante')).values('id','pedido_id','proxima','cada_dias','activo')))
    def post(self,request):
        r=comercial(request,'restaurante');p=get_object_or_404(Pedido,pk=request.data.get('pedido'),restaurante=r);dias=serializers.IntegerField(min_value=1,max_value=90).run_validation(request.data.get('cada_dias',7));fecha=serializers.DateField().run_validation(request.data.get('proxima'))
        if fecha<timezone.localdate():raise ValidationError('Fecha pasada.')
        x=Recurrente.objects.create(restaurante=r,pedido=p,cada_dias=dias,proxima=fecha);return Response({'id':x.pk},status=status.HTTP_201_CREATED)
    def delete(self,request,pk):get_object_or_404(Recurrente,pk=pk,restaurante=comercial(request,'restaurante')).delete();return Response(status=status.HTTP_204_NO_CONTENT)
class Reporte(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):
        vencimientos();qs=Pedido.objects.select_related('productor','restaurante')
        if not request.user.is_superuser:
            p=comercial(request);qs=qs.filter(Q(productor=p)|Q(restaurante=p))
        for key,lookup in [('desde','fecha__date__gte'),('hasta','fecha__date__lte')]:
            if request.query_params.get(key):qs=qs.filter(**{lookup:serializers.DateField().run_validation(request.query_params[key])})
        filas=list(qs.order_by('-fecha').values('id','fecha','estado','productor__nombre_comercial','restaurante__nombre_comercial','distrito_entrega','total','entrega_estimada','entregado_en','turno_duracion'))
        if request.query_params.get('formato')=='xlsx':
            from openpyxl import Workbook
            from openpyxl.styles import Font,PatternFill
            wb=Workbook();ws=wb.active;ws.title='Pedidos';ws.append(['Pedido','Fecha','Estado','Agricultor','Restaurante','Distrito','Total','Entrega prevista','Entrega real','Duración (h)'])
            for cell in ws[1]:cell.font=Font(bold=True,color='FFFFFF');cell.fill=PatternFill('solid',fgColor='28533B')
            from datetime import datetime
            for r in filas:
                ws.append([v.isoformat() if isinstance(v,datetime) else ("'"+v if isinstance(v,str) and v.startswith(('=','+','-','@','\t','\r')) else v) for v in r.values()])
            ws.freeze_panes='A2';ws.auto_filter.ref=ws.dimensions
            for col in 'ABCDEFGHIJ':ws.column_dimensions[col].width=22
            b=io.BytesIO();wb.save(b);res=HttpResponse(b.getvalue(),content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res['Content-Disposition']='attachment; filename="agroconecta.xlsx"';return res
        if request.query_params.get('formato')=='csv':
            res=HttpResponse(content_type='text/csv; charset=utf-8');res['Content-Disposition']='attachment; filename="agroconecta.csv"';res.write('\ufeff');w=csv.writer(res,delimiter=';');w.writerow(['Pedido','Fecha','Estado','Agricultor','Restaurante','Distrito','Total','Entrega prevista','Entrega real','Duración (h)'])
            for r in filas:w.writerow([("'"+v if isinstance(v,str) and v.startswith(('=','+','-','@','\t','\r')) else v) for v in r.values()])
            return res
        from django.db.models import Sum
        from datetime import timedelta
        recent=DetallePedido.objects.filter(pedido__in=qs.filter(estado='entregado',fecha__gte=timezone.now()-timedelta(days=28))).values('producto__nombre','unidad').annotate(cantidad=Sum('cantidad')).order_by('-cantidad')[:20]
        pronostico=[{'producto':r['producto__nombre'],'unidad':r['unidad'],'promedio_semanal':round(r['cantidad']/4,2)} for r in recent]
        entregados=[r for r in filas if r['estado']=='entregado'];medibles=[r for r in entregados if r['entrega_estimada'] and r['entregado_en']];return Response({'pedidos':len(filas),'entregados':len(entregados),'total':sum((r['total'] for r in entregados),Decimal(0)),'puntualidad':round(100*sum(r['entregado_en']<=r['entrega_estimada']+timedelta(hours=r['turno_duracion']) for r in medibles)/len(medibles),1) if medibles else None,'filas':filas,'pronostico':pronostico})
