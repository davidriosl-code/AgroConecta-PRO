from rest_framework import status
from decimal import Decimal
from django.contrib.auth.models import User, Group, Permission
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoError
from django.db import transaction, IntegrityError
from django.db.models import F
from django.db.models.deletion import ProtectedError
from rest_framework import serializers, viewsets, routers
from rest_framework.permissions import BasePermission
from rest_framework.exceptions import ValidationError, PermissionDenied
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.authtoken.models import Token
from usuarios.models import Perfil
from usuarios.logistica import completo, habilitado, validar_entrega, asignar_cupo, CAMPOS
from productos.models import Producto
from pedidos.models import Pedido, DetallePedido, Resena

class SuperAdmin(BasePermission):
    message = 'Se requiere una cuenta de superusuario activa.'
    def has_permission(self, request, view):
        u = request.user
        return bool(u.is_authenticated and u.is_active and u.is_staff and u.is_superuser)

class AdminView(viewsets.ModelViewSet):
    permission_classes = [SuperAdmin]
    pagination_class = None
    def audit(self,accion,instance):
        from gestion.models import Auditoria
        Auditoria.objects.create(actor=self.request.user,accion=accion,objetivo=f'{instance._meta.label} #{instance.pk}')
    @transaction.atomic
    def perform_create(self,serializer):
        instance=serializer.save();self.audit('Crear',instance)
    @transaction.atomic
    def perform_update(self,serializer):
        instance=serializer.save();self.audit('Actualizar',instance)
    def perform_destroy(self, instance):
        try:
            with transaction.atomic():
                self.audit("Eliminar",instance)
                instance.delete()
        except (ProtectedError, IntegrityError):
            raise ValidationError({'error':'Registro vinculado a otros datos. No se puede eliminar.'})

class UserAdminSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, trim_whitespace=False)
    rol = serializers.CharField(source='perfil.rol', read_only=True, default='')
    class Meta:
        model = User
        fields = ['id','username','email','first_name','last_name','is_active','is_staff','is_superuser','groups','user_permissions','date_joined','last_login','rol','password']
        read_only_fields = ['date_joined','last_login']
    def validate(self, data):
        current = self.instance
        if not current and not data.get('password'):
            raise ValidationError({'password':'Contraseña obligatoria.'})
        if current and current.pk == self.context['request'].user.pk:
            for k in ['is_active','is_staff','is_superuser']:
                if k in data and data[k] != getattr(current,k):
                    raise ValidationError({'error':'No puedes retirar tus propios permisos.'})
        if data.get('is_superuser', getattr(current,'is_superuser',False)) and not data.get('is_staff',getattr(current,'is_staff',False)):
            raise ValidationError({'is_staff':'Un superusuario debe tener acceso administrativo.'})
        if 'password' in data:
            try: validate_password(data['password'], current or User(username=data.get('username',''),email=data.get('email','')))
            except DjangoError as e: raise ValidationError({'password':e.messages})
        return data
    @transaction.atomic
    def create(self,data):
        password=data.pop('password'); groups=data.pop('groups',[]); perms=data.pop('user_permissions',[])
        user=User.objects.create_user(password=password,**data); user.groups.set(groups);user.user_permissions.set(perms);return user
    @transaction.atomic
    def update(self,instance,data):
        password=data.pop('password',None)
        instance=super().update(instance,data)
        if password:
            instance.set_password(password);instance.save(update_fields=['password']);Token.objects.filter(user=instance).delete()
        if not instance.is_active: Token.objects.filter(user=instance).delete()
        return instance

class Users(AdminView):
    queryset=User.objects.select_related('perfil').prefetch_related('groups','user_permissions').order_by('id')
    serializer_class=UserAdminSerializer
    def perform_destroy(self,instance):
        if instance.pk == self.request.user.pk: raise ValidationError({'error':'No puedes eliminar tu propia cuenta.'})
        perfil=getattr(instance,'perfil',None)
        if perfil and (perfil.productos.exists() or perfil.pedidos_realizados.exists() or perfil.pedidos_recibidos.exists()):
            raise ValidationError({'error':'La cuenta tiene actividad comercial. Desactívala para preservar su historial.'})
        super().perform_destroy(instance)

class ProfileAdminSerializer(serializers.ModelSerializer):
    username=serializers.CharField(source='usuario.username',read_only=True)
    email=serializers.EmailField(source='usuario.email',read_only=True)
    activo=serializers.BooleanField(source='usuario.is_active',read_only=True)
    class Meta:
        model=Perfil
        fields=['id','usuario','username','email','activo','rol','nombre_comercial','direccion','telefono','verificado','formulario_completo',*CAMPOS]
        read_only_fields=['formulario_completo',*CAMPOS]
    def validate(self,data):
        if data.get('verificado') and data.get('rol',getattr(self.instance,'rol',None))=='productor' and not (self.instance and completo(self.instance)):
            raise ValidationError({'verificado':'Primero el agricultor debe completar su formulario.'})
        role=data.get('rol',getattr(self.instance,'rol',None))
        if self.instance and (role != self.instance.rol or data.get('usuario',self.instance.usuario)!=self.instance.usuario):
            if self.instance.productos.exists() or self.instance.pedidos_realizados.exists() or self.instance.pedidos_recibidos.exists():
                raise ValidationError({'error':'No se puede cambiar el rol o titular de un perfil con actividad comercial.'})
        return data
class Profiles(AdminView):
    queryset=Perfil.objects.select_related('usuario').order_by('id')
    serializer_class=ProfileAdminSerializer
    def perform_destroy(self,instance):
        if instance.productos.exists() or instance.pedidos_realizados.exists() or instance.pedidos_recibidos.exists():
            raise ValidationError({'error':'El perfil tiene actividad comercial. Conserva su historial y desactiva el usuario.'})
        super().perform_destroy(instance)

class CommercialSerializer(serializers.ModelSerializer):
    usuario=serializers.IntegerField(source='usuario_id',read_only=True)
    username=serializers.CharField(source='usuario.username',max_length=150)
    email=serializers.EmailField(source='usuario.email',required=False,allow_blank=True)
    first_name=serializers.CharField(source='usuario.first_name',required=False,allow_blank=True,max_length=150)
    last_name=serializers.CharField(source='usuario.last_name',required=False,allow_blank=True,max_length=150)
    activo=serializers.BooleanField(source='usuario.is_active',required=False)
    password=serializers.CharField(write_only=True,required=False,trim_whitespace=False)
    class Meta:
        model=Perfil
        fields=['id','usuario','username','email','first_name','last_name','activo','password','rol','nombre_comercial','direccion','telefono','verificado','formulario_completo',*CAMPOS]
        read_only_fields=['formulario_completo',*CAMPOS]
    def validate(self,data):
        if data.get('verificado') and data.get('rol',getattr(self.instance,'rol',None))=='productor' and not (self.instance and completo(self.instance)):
            raise ValidationError({'verificado':'Primero el agricultor debe completar su formulario.'})
        account=data.get('usuario',{})
        current=self.instance.usuario if self.instance else None
        username=account.get('username',getattr(current,'username',''))
        if not self.instance and not data.get('password'):
            raise ValidationError({'password':'Contraseña obligatoria.'})
        if self.instance and data.get('rol',self.instance.rol)!=self.instance.rol:
            raise ValidationError({'rol':'El tipo de cuenta no puede cambiarse.'})
        try:
            User._meta.get_field('username').run_validators(username)
            if 'password' in data:
                validate_password(data['password'],User(username=username,email=account.get('email',getattr(current,'email','')),first_name=account.get('first_name',getattr(current,'first_name','')),last_name=account.get('last_name',getattr(current,'last_name',''))))
        except DjangoError as e:
            raise ValidationError({'error':e.messages})
        if User.objects.filter(username=username).exclude(pk=getattr(current,'pk',None)).exists():
            raise ValidationError({'username':'Este usuario ya existe.'})
        return data
    @transaction.atomic
    def create(self,data):
        account=data.pop('usuario');password=data.pop('password')
        try:
            user=User.objects.create_user(password=password,is_staff=False,is_superuser=False,**account)
            return Perfil.objects.create(usuario=user,**data)
        except IntegrityError:
            raise ValidationError({'username':'No se pudo crear la cuenta; verifica que el usuario sea único.'})
    @transaction.atomic
    def update(self,instance,data):
        account=data.pop('usuario',{});password=data.pop('password',None)
        user=User.objects.select_for_update().get(pk=instance.usuario_id)
        if user.is_staff or user.is_superuser:
            raise ValidationError({'error':'La cuenta es administrativa.'})
        for key,value in account.items():setattr(user,key,value)
        if password:user.set_password(password)
        try:user.save()
        except IntegrityError:raise ValidationError({'username':'Este usuario ya existe.'})
        if password or not user.is_active:Token.objects.filter(user=user).delete()
        return super().update(instance,data)

class CommercialUsers(AdminView):
    queryset=Perfil.objects.filter(usuario__is_staff=False,usuario__is_superuser=False).select_related('usuario').order_by('nombre_comercial','id')
    serializer_class=CommercialSerializer
    @transaction.atomic
    def perform_destroy(self,instance):
        if instance.productos.exists() or instance.pedidos_realizados.exists() or instance.pedidos_recibidos.exists():
            raise ValidationError({'error':'La cuenta tiene actividad comercial. Desactívala para conservar su historial.'})
        super().perform_destroy(instance.usuario)

class ProductAdminSerializer(serializers.ModelSerializer):
    productor=serializers.PrimaryKeyRelatedField(queryset=Perfil.objects.filter(rol='productor'))
    productor_nombre=serializers.CharField(source='productor.nombre_comercial',read_only=True)
    productor_usuario=serializers.CharField(source='productor.usuario.username',read_only=True)
    class Meta:
        model=Producto
        fields='__all__'
    def validate(self,data):
        if self.instance and data.get('unidad',self.instance.unidad)!=self.instance.unidad and self.instance.detallepedido_set.exists():raise ValidationError({'unidad':'No se puede cambiar la unidad con pedidos.'})
        if self.instance and data.get('productor',self.instance.productor)!=self.instance.productor and DetallePedido.objects.filter(producto=self.instance).exists():
            raise ValidationError({'productor':'No se puede cambiar el agricultor de un producto con pedidos.'})
        return data
class Products(AdminView):
    queryset=Producto.objects.select_related('productor__usuario').order_by('-id')
    serializer_class=ProductAdminSerializer

class LineSerializer(serializers.Serializer):
    producto=serializers.PrimaryKeyRelatedField(queryset=Producto.objects.all())
    cantidad=serializers.IntegerField(min_value=1,max_value=1000000)

class OrderAdminSerializer(serializers.ModelSerializer):
    restaurante=serializers.PrimaryKeyRelatedField(queryset=Perfil.objects.filter(rol='restaurante'))
    productor=serializers.PrimaryKeyRelatedField(read_only=True)
    restaurante_nombre=serializers.CharField(source='restaurante.nombre_comercial',read_only=True)
    productor_nombre=serializers.CharField(source='productor.nombre_comercial',read_only=True)
    items=LineSerializer(many=True,write_only=True,required=False,allow_empty=False,max_length=100)
    detalles=serializers.SerializerMethodField()
    class Meta:
        model=Pedido
        fields=['id','restaurante','productor','restaurante_nombre','productor_nombre','fecha','estado','total','detalles','items','entrega_estimada','distrito_entrega']
        read_only_fields=['fecha','total','distrito_entrega']
    def get_detalles(self,obj):
        return [{'id':d.pk,'producto':d.producto_id,'nombre':d.producto.nombre,'imagen':d.producto.imagen,'productor_usuario':d.producto.productor.usuario.username,'cantidad':d.cantidad,'precio_unitario':d.precio_unitario} for d in obj.detalles.all()]
    def validate(self,data):
        if not self.instance and ('items' not in data or not data.get('entrega_estimada') or data.get('estado','pendiente')!='pendiente'):
            raise ValidationError({'error':'Un pedido nuevo requiere productos, fecha de entrega y estado pendiente.'})
        return data
    def replace_lines(self,order,items):
        counts={}
        for x in items: counts[x['producto'].pk]=counts.get(x['producto'].pk,0)+x['cantidad']
        old={}
        for d in order.detalles.all(): old[d.producto_id]=old.get(d.producto_id,0)+d.cantidad
        products={p.pk:p for p in Producto.objects.select_for_update().filter(pk__in=set(counts)|set(old)).order_by('pk')}
        if len({products[k].productor_id for k in counts})!=1: raise ValidationError({'error':'El pedido debe incluir productos de un solo agricultor.'})
        total=order.costo_envio; prices={d.producto_id:d.precio_unitario for d in order.detalles.all()}; snapshots={d.producto_id:(d.unidad,d.lote,d.origen,d.fecha_cosecha) for d in order.detalles.all()}
        for k,p in products.items():
            needed=counts.get(k,0); delta=needed-old.get(k,0)
            if needed and (needed<p.minimo or not p.disponible or not habilitado(p.productor) or delta>p.stock): raise ValidationError({'error':f'Stock insuficiente o producto no disponible: {p.nombre}'})
            total+=prices.get(k,p.precio)*needed
        if total>Decimal('99999999.99'): raise ValidationError({'error':'Total fuera del límite.'})
        for k,p in products.items():
            delta=counts.get(k,0)-old.get(k,0)
            if delta and not Producto.objects.filter(pk=k,stock__gte=max(delta,0)).update(stock=F('stock')-delta): raise ValidationError({'error':'Stock insuficiente.'})
        order.detalles.all().delete()
        for k,qty in counts.items():
            unit,lot,origin,harvest=snapshots.get(k,(products[k].unidad,products[k].lote,products[k].origen,products[k].cosecha))
            DetallePedido.objects.create(pedido=order,producto_id=k,cantidad=qty,precio_unitario=prices.get(k,products[k].precio),unidad=unit,lote=lot,origen=origin,fecha_cosecha=harvest)
        order.productor_id=products[next(iter(counts))].productor_id;order.total=total;order.save(update_fields=['productor','total'])
    @transaction.atomic
    def create(self,data):
        items=data.pop('items'); data.pop('estado',None)
        farmer=Perfil.objects.select_for_update().get(pk=items[0]['producto'].productor_id)
        validar_entrega(farmer,data['restaurante'],data['entrega_estimada'])
        try:
            with transaction.atomic():
                from datetime import timedelta
                from django.utils import timezone
                order=Pedido.objects.create(productor=farmer,distrito_entrega=data['restaurante'].distrito,costo_envio=farmer.costo_envio,turno_cupo=asignar_cupo(farmer,data['entrega_estimada']),turno_duracion=farmer.duracion_turno,vence_en=min(data['entrega_estimada'],timezone.now()+timedelta(hours=farmer.confirmacion_horas)),**data)
                self.replace_lines(order,items)
        except IntegrityError:raise ValidationError({'error':'Turno ocupado.'})
        from gestion.services import registrar
        registrar(order,self.context['request'].user)
        return order
    @transaction.atomic
    def update(self,instance,data):
        order=Pedido.objects.select_for_update().get(pk=instance.pk)
        state=data.get('estado',order.estado);items=data.get('items');customer=data.get('restaurante',order.restaurante)
        if (items is not None or customer!=order.restaurante) and (order.estado!='pendiente' or state!='pendiente'):
            raise ValidationError({'error':'Los productos y restaurante solo se editan mientras el pedido permanece pendiente.'})
        from django.utils import timezone
        if order.estado=='pendiente' and order.vence_en and order.vence_en<=timezone.now() and state not in ['pendiente','cancelado']:raise ValidationError({'error':'La solicitud venció.'})
        if state!=order.estado and state not in __import__('gestion.services',fromlist=['TRANSICIONES']).TRANSICIONES['admin'].get(order.estado,[]):
            raise ValidationError({'error':'Transición de estado no permitida.'})
        fecha=data.get('entrega_estimada',order.entrega_estimada)
        if fecha!=order.entrega_estimada and (order.estado!='pendiente' or state!='pendiente'):
            raise ValidationError({'error':'Solo se modifica la fecha de pedidos pendientes.'})
        if items is not None or customer!=order.restaurante or fecha!=order.entrega_estimada:
            farmer=Perfil.objects.select_for_update().get(pk=items[0]['producto'].productor_id if items else order.productor_id)
            if farmer.pk!=order.productor_id:raise ValidationError({'error':'Para cambiar de agricultor, cancela el pedido y crea uno nuevo.'})
            validar_entrega(farmer,customer,fecha,order.pk)
            order.entrega_estimada=fecha;order.distrito_entrega=customer.distrito;order.turno_cupo=asignar_cupo(farmer,fecha,order.pk);order.turno_duracion=farmer.duracion_turno
            order.save(update_fields=['entrega_estimada','distrito_entrega','turno_cupo','turno_duracion'])
        if items is not None: self.replace_lines(order,items)
        if state=='cancelado' and order.estado!='cancelado':
            for d in order.detalles.order_by('producto_id'): Producto.objects.filter(pk=d.producto_id).update(stock=F('stock')+d.cantidad)
        from django.utils import timezone
        from gestion.services import registrar
        changed=order.estado!=state
        if state=='entregado' and changed:order.entregado_en=timezone.now()
        order.estado=state;order.restaurante=customer;order.save(update_fields=['estado','restaurante','entregado_en'])
        if changed:registrar(order,self.context['request'].user)
        return order
class Orders(AdminView):
    queryset=Pedido.objects.select_related('restaurante','productor').prefetch_related('detalles__producto__productor__usuario').order_by('-id')
    serializer_class=OrderAdminSerializer
    @transaction.atomic
    def perform_destroy(self,instance):
        order=Pedido.objects.select_for_update().get(pk=instance.pk)
        if order.estado!='cancelado': raise ValidationError({'error':'Solo se eliminan pedidos cancelados; conserva el historial de entregas.'})
        super().perform_destroy(order)

class ReviewAdminSerializer(serializers.ModelSerializer):
    restaurante_id=serializers.IntegerField(source='pedido.restaurante_id',read_only=True)
    restaurante_nombre=serializers.CharField(source='pedido.restaurante.nombre_comercial',read_only=True)
    productor_id=serializers.IntegerField(source='pedido.productor_id',read_only=True)
    productor_nombre=serializers.CharField(source='pedido.productor.nombre_comercial',read_only=True)
    class Meta:
        model=Resena
        fields='__all__'
    def validate(self,data):
        order=data.get('pedido',getattr(self.instance,'pedido',None))
        if order and order.estado!='entregado': raise ValidationError({'pedido':'Solo pedidos entregados.'})
        return data
class Reviews(AdminView):
    queryset=Resena.objects.select_related('pedido__restaurante','pedido__productor').order_by('-id');serializer_class=ReviewAdminSerializer
class GroupSerializer(serializers.ModelSerializer):
    class Meta:
        model=Group;fields=['id','name','permissions']
class Groups(AdminView):
    queryset=Group.objects.prefetch_related('permissions').order_by('name');serializer_class=GroupSerializer
class PermissionSerializer(serializers.ModelSerializer):
    label=serializers.SerializerMethodField()
    class Meta:
        model=Permission;fields=['id','label']
    def get_label(self,p):return f'{p.content_type.app_label} · {p.name}'
class Permissions(viewsets.ReadOnlyModelViewSet):
    permission_classes=[SuperAdmin];pagination_class=None;queryset=Permission.objects.select_related('content_type').order_by('content_type__app_label','codename');serializer_class=PermissionSerializer
class TokenSerializer(serializers.ModelSerializer):
    username=serializers.CharField(source='user.username',read_only=True)
    id=serializers.IntegerField(source='user_id',read_only=True)
    class Meta:
        model=Token;fields=['id','username','created']
class Tokens(viewsets.ReadOnlyModelViewSet):
    permission_classes=[SuperAdmin];pagination_class=None;queryset=Token.objects.select_related('user').order_by('-created');serializer_class=TokenSerializer;lookup_field='user_id'
    @action(detail=True,methods=['post'])
    def revocar(self,request,*args,**kwargs):
        if self.get_object().user_id==request.user.pk: raise ValidationError({'error':'Para cerrar tu propia sesión utiliza Salir.'})
        self.get_object().delete();return Response(status=status.HTTP_204_NO_CONTENT)

router=routers.DefaultRouter()
for path,view in [('comerciales',CommercialUsers),('usuarios',Users),('perfiles',Profiles),('productos',Products),('pedidos',Orders),('resenas',Reviews),('grupos',Groups),('permisos',Permissions),('tokens',Tokens)]:router.register(path,view,basename='control-'+path)
urlpatterns=router.urls
