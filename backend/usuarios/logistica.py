from datetime import datetime, timedelta
from django.utils import timezone
from django.db.models import Q
from rest_framework.exceptions import ValidationError

DISTRITOS = ['Arequipa','Alto Selva Alegre','Cayma','Cerro Colorado','Characato','Chiguata','Jacobo Hunter','José Luis Bustamante y Rivero','La Joya','Mariano Melgar','Miraflores','Mollebaya','Paucarpata','Pocsi','Polobaya','Quequeña','Sabandía','Sachaca','San Juan de Siguas','San Juan de Tarucani','Santa Isabel de Siguas','Santa Rita de Siguas','Socabaya','Tiabaya','Uchumayo','Vítor','Yanahuara','Yarabamba','Yura']
CAMPOS = ['distrito','plazo_dias','dias_entrega','hora_inicio','hora_fin','distritos_entrega','plazo_extra']

def completo(p):
    return bool(p.distrito in DISTRITOS and p.plazo_dias is not None and 0 <= p.plazo_dias <= 14 and p.plazo_extra is not None and 0 <= p.plazo_extra <= 14 and isinstance(p.dias_entrega,list) and p.dias_entrega and all(type(d) is int and 0 <= d <= 6 for d in p.dias_entrega) and p.hora_inicio and p.hora_fin and p.hora_fin > p.hora_inicio and p.hora_fin.hour-p.hora_inicio.hour>=p.duracion_turno and p.hora_inicio.minute==0 and p.hora_fin.minute==0 and p.hora_inicio.second==0 and p.hora_fin.second==0 and (p.hora_fin.hour*60+p.hora_fin.minute-p.hora_inicio.hour*60-p.hora_inicio.minute)>=60 and isinstance(p.distritos_entrega,list) and p.distritos_entrega and all(d in DISTRITOS for d in p.distritos_entrega))

def habilitado(p):
    return p.rol=='productor' and p.verificado and completo(p) and p.usuario.is_active

def visibles():
    return Q(productor__verificado=True, productor__usuario__is_active=True, productor__formulario_completo=True)

def opciones(p, distrito, excluir=None):
    from pedidos.models import Pedido
    if not habilitado(p) or distrito not in p.distritos_entrega: return []
    ahora=timezone.localtime(); plazo=p.plazo_dias+(0 if distrito==p.distrito else p.plazo_extra)
    inicio=ahora.date()+timedelta(days=plazo)
    fin=ahora.date()+timedelta(days=45)
    if excluir is None and hasattr(p, 'reservas_catalogo'):
        reservas=[(o.entrega_estimada,o.turno_duracion,o.turno_cupo) for o in p.reservas_catalogo if o.entrega_estimada>=ahora-timedelta(hours=4)]
        bloqueados={b.fecha for b in p.bloqueos_catalogo if inicio<=b.fecha<=fin}
    else:
        reservas=list(Pedido.objects.filter(productor=p, entrega_estimada__gte=ahora-timedelta(hours=4), estado__in=['pendiente','confirmado','preparando','en_camino','entregado']).exclude(pk=excluir).values_list('entrega_estimada','turno_duracion','turno_cupo'))
        bloqueados=set(p.bloqueos.filter(fecha__gte=inicio,fecha__lte=fin).values_list('fecha',flat=True))
    result=[]; dia=inicio;duracion=timedelta(hours=p.duracion_turno)
    while dia<=fin:
        if dia.weekday() in p.dias_entrega and dia not in bloqueados:
            t=timezone.make_aware(datetime.combine(dia,p.hora_inicio)); hasta=timezone.make_aware(datetime.combine(dia,p.hora_fin))
            while t+duracion<=hasta:
                ocupados={c for f,h,c in reservas if f<t+duracion and t<f+timedelta(hours=h)}
                if t>ahora and any(c not in ocupados for c in range(1,p.capacidad_turno+1)):result.append(t)
                t+=duracion
        dia+=timedelta(days=1)
    return result

def validar_entrega(p, restaurante, fecha, excluir=None):
    if not habilitado(p): raise ValidationError({'error':'El agricultor debe completar su formulario y ser verificado.'})
    if restaurante.rol!='restaurante' or not restaurante.usuario.is_active or restaurante.distrito not in DISTRITOS: raise ValidationError({'error':'El restaurante debe registrar su distrito.'})
    if not fecha or fecha not in opciones(p,restaurante.distrito,excluir): raise ValidationError({'error':'Selecciona un horario disponible para este agricultor y distrito.'})

def asignar_cupo(p,fecha,excluir=None):
    from pedidos.models import Pedido
    reservas=Pedido.objects.filter(productor=p,entrega_estimada__lt=fecha+timedelta(hours=p.duracion_turno),entrega_estimada__gte=fecha-timedelta(hours=4),estado__in=['pendiente','confirmado','preparando','en_camino','entregado']).exclude(pk=excluir).values_list('entrega_estimada','turno_duracion','turno_cupo')
    ocupados={c for f,h,c in reservas if fecha<f+timedelta(hours=h)}
    for c in range(1,p.capacidad_turno+1):
        if c not in ocupados:return c
    raise ValidationError({'error':'Ese turno ya está completo.'})
