from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import serializers
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from .models import Perfil
from .logistica import DISTRITOS,CAMPOS,completo,habilitado,opciones

class LogisticaSerializer(serializers.ModelSerializer):
    distrito=serializers.ChoiceField(choices=DISTRITOS)
    plazo_dias=serializers.IntegerField(min_value=0,max_value=14,required=False)
    plazo_extra=serializers.IntegerField(min_value=0,max_value=14,required=False)
    dias_entrega=serializers.ListField(child=serializers.IntegerField(min_value=0,max_value=6),allow_empty=False,required=False)
    distritos_entrega=serializers.ListField(child=serializers.ChoiceField(choices=DISTRITOS),allow_empty=False,required=False)
    class Meta:
        model=Perfil
        fields=['id','rol','nombre_comercial',*CAMPOS,'formulario_completo','verificado','observacion','duracion_turno','capacidad_turno']
        read_only_fields=['id','rol','nombre_comercial','formulario_completo','verificado','observacion','duracion_turno','capacidad_turno']
    def validate(self,data):
        p=self.instance
        if p.rol=='restaurante': return {'distrito':data['distrito']}
        for k in CAMPOS:
            if k not in data: raise ValidationError({k:'Campo obligatorio.'})
        for k in ['dias_entrega','distritos_entrega']: data[k]=list(dict.fromkeys(data[k]))
        test=Perfil(rol='productor',**data)
        if not completo(test) or test.hora_fin.hour-test.hora_inicio.hour<p.duracion_turno: raise ValidationError({'error':'Completa horarios de al menos una hora, distritos y plazos válidos.'})
        return data
    def update(self,p,data):
        if p.rol=='productor' and any(getattr(p,k)!=v for k,v in data.items()):
            p.verificado=False;p.observacion=''
            from gestion.services import aviso
            from django.contrib.auth.models import User
            for u in User.objects.filter(is_superuser=True,is_active=True):aviso(u,'Formulario para revisión',p.nombre_comercial)
        return super().update(p,data)

def perfil(request):
    p=Perfil.objects.filter(usuario=request.user).first()
    if not p: raise PermissionDenied('Solo cuentas comerciales.')
    return p

class MiLogistica(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request): return Response({'perfil':LogisticaSerializer(perfil(request)).data,'distritos':DISTRITOS})
    @transaction.atomic
    def put(self,request):
        p=Perfil.objects.select_for_update().get(pk=perfil(request).pk)
        s=LogisticaSerializer(p,data=request.data);s.is_valid(raise_exception=True);s.save();return Response(s.data)

class Proveedores(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):
        r=perfil(request)
        if r.rol!='restaurante':raise PermissionDenied()
        if r.distrito not in DISTRITOS:return Response([])
        from gestion.services import vencimientos
        from django.db.models import Avg, Count, Q, Prefetch
        from datetime import timedelta
        from django.utils import timezone
        from pedidos.models import Pedido
        from gestion.models import Bloqueo
        vencimientos()
        result=[]
        ahora=timezone.now()
        entregados=Q(pedidos_recibidos__estado='entregado')
        proveedores=Perfil.objects.filter(rol='productor',verificado=True,formulario_completo=True,usuario__is_active=True).select_related('usuario').annotate(
            rating_catalogo=Avg('pedidos_recibidos__resena__calificacion',filter=entregados),
            entregados_catalogo=Count('pedidos_recibidos',filter=entregados),
        ).prefetch_related(
            Prefetch('pedidos_recibidos',queryset=Pedido.objects.filter(entrega_estimada__gte=ahora-timedelta(hours=4),estado__in=['pendiente','confirmado','preparando','en_camino','entregado']).only('productor','entrega_estimada','turno_duracion','turno_cupo'),to_attr='reservas_catalogo'),
            Prefetch('bloqueos',queryset=Bloqueo.objects.filter(fecha__range=(timezone.localdate(),timezone.localdate()+timedelta(days=45))),to_attr='bloqueos_catalogo'),
            Prefetch('pedidos_recibidos',queryset=Pedido.objects.filter(estado='entregado',entregado_en__isnull=False,entrega_estimada__isnull=False).only('productor','entrega_estimada','entregado_en','turno_duracion'),to_attr='puntualidad_catalogo'),
        )
        for p in proveedores:
            if not habilitado(p) or r.distrito not in p.distritos_entrega:continue
            turns=opciones(p,r.distrito)
            result.append({'id':p.pk,'nombre':p.nombre_comercial,'distrito':p.distrito,'distrito_destino':r.distrito,'cobertura':p.distritos_entrega,'plazo':p.plazo_dias+(0 if p.distrito==r.distrito else p.plazo_extra),'dias':p.dias_entrega,'hora_inicio':p.hora_inicio,'hora_fin':p.hora_fin,'proximo':turns[0] if turns else None,'turnos':turns,'descripcion':p.descripcion,'duracion_turno':p.duracion_turno,'capacidad_turno':p.capacidad_turno,'costo_envio':p.costo_envio,'rating':p.rating_catalogo,'entregados':p.entregados_catalogo,'puntualidad':puntualidad(p)})
        return Response(sorted(result,key=lambda x:(x['proximo'] is None,x['proximo'] or timezone_max(),x['nombre'])))
def timezone_max():
    from datetime import datetime, timezone
    return datetime.max.replace(tzinfo=timezone.utc)

def puntualidad(p):
    from datetime import timedelta
    from django.db.models import F
    if hasattr(p,'puntualidad_catalogo'):
        rows=p.puntualidad_catalogo
        return round(100*sum(o.entregado_en<=o.entrega_estimada+timedelta(hours=o.turno_duracion) for o in rows)/len(rows),1) if rows else None
    q=p.pedidos_recibidos.filter(estado='entregado',entregado_en__isnull=False,entrega_estimada__isnull=False)
    n=q.count()
    return round(100*sum(real<=prev+timedelta(hours=h) for prev,real,h in q.values_list('entrega_estimada','entregado_en','turno_duracion'))/n,1) if n else None
