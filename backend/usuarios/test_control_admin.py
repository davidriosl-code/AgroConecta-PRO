from datetime import time
from usuarios.logistica import opciones
from django.contrib.auth.models import User
from rest_framework.test import APITestCase
from rest_framework.authtoken.models import Token
from usuarios.models import Perfil
from productos.models import Producto
from pedidos.models import Pedido, Resena

class ControlAdminTests(APITestCase):
    def setUp(self):
        self.root=User.objects.create_superuser('root_control','root@example.com','Complex-Root-0123')
        farmer=User.objects.create_user('agro_control',password='Complex-Farmer-0123')
        customer=User.objects.create_user('resto_control',password='Complex-Customer-0123')
        self.farm=Perfil.objects.create(usuario=farmer,rol='productor',nombre_comercial='Finca',direccion='Peru',telefono='123',verificado=True,distrito='Sachaca',plazo_dias=1,plazo_extra=0,dias_entrega=list(range(7)),distritos_entrega=['Yanahuara'],hora_inicio=time(8),hora_fin=time(16))
        self.resto=Perfil.objects.create(usuario=customer,rol='restaurante',nombre_comercial='Mesa',direccion='Peru',telefono='123',distrito='Yanahuara')
        self.product=Producto.objects.create(productor=self.farm,nombre='Tomates',descripcion='Test',precio='4.00',imagen='https://example.com/tomate.jpg',stock=10)
        self.client.force_authenticate(self.root)
        self.base='/api/control-admin/'
    def test_permissions(self):
        self.client.force_authenticate(self.farm.usuario)
        for resource in ['usuarios','perfiles','productos','pedidos','resenas','grupos','permisos','tokens']:
            self.assertEqual(self.client.get(self.base+resource+'/').status_code,403)
        staff=User.objects.create_user('staff_only',is_staff=True)
        self.client.force_authenticate(staff)
        self.assertEqual(self.client.get(self.base+'usuarios/').status_code,403)
    def test_create_edit_cancel_order(self):
        r=self.client.post(self.base+'pedidos/',{'entrega_estimada':opciones(self.farm,self.resto.distrito)[0].isoformat(),'restaurante':self.resto.pk,'items':[{'producto':self.product.pk,'cantidad':2}]},format='json')
        self.assertEqual(r.status_code,201,r.data); pk=r.data['id']; self.product.refresh_from_db();self.assertEqual(self.product.stock,8)
        r=self.client.patch(self.base+f'pedidos/{pk}/',{'items':[{'producto':self.product.pk,'cantidad':3}]},format='json')
        self.assertEqual(r.status_code,200,r.data);self.product.refresh_from_db();self.assertEqual(self.product.stock,7)
        r=self.client.patch(self.base+f'pedidos/{pk}/',{'estado':'cancelado'},format='json')
        self.assertEqual(r.status_code,200,r.data);self.product.refresh_from_db();self.assertEqual(self.product.stock,10)
        r=self.client.patch(self.base+f'pedidos/{pk}/',{'estado':'cancelado'},format='json');self.assertEqual(r.status_code,200);self.product.refresh_from_db();self.assertEqual(self.product.stock,10)
        self.assertEqual(self.client.delete(self.base+f'pedidos/{pk}/').status_code,204)
    def test_stock_rejected(self):
        r=self.client.post(self.base+'pedidos/',{'entrega_estimada':opciones(self.farm,self.resto.distrito)[0].isoformat(),'restaurante':self.resto.pk,'items':[{'producto':self.product.pk,'cantidad':11}]},format='json')
        self.assertEqual(r.status_code,400);self.assertEqual(Pedido.objects.count(),0)
    def test_user_and_protection(self):
        r=self.client.post(self.base+'usuarios/',{'username':'nuevo_control','password':'Secure-Demo-987xyz'},format='json')
        self.assertEqual(r.status_code,201,r.data);self.assertNotIn('password',r.data);self.assertTrue(User.objects.get(username='nuevo_control').check_password('Secure-Demo-987xyz'))
        self.assertEqual(self.client.patch(self.base+f'usuarios/{self.root.pk}/',{'is_active':False},format='json').status_code,400)
        self.assertEqual(self.client.delete(self.base+f'usuarios/{self.farm.usuario_id}/').status_code,400)
    def test_revoke_without_secret(self):
        t=Token.objects.create(user=self.farm.usuario)
        r=self.client.get(self.base+'tokens/');self.assertEqual(r.status_code,200);self.assertNotIn(t.key,str(r.data))
        self.assertEqual(self.client.post(self.base+f'tokens/{self.farm.usuario_id}/revocar/').status_code,204)
        self.assertFalse(Token.objects.filter(user=self.farm.usuario).exists())

    def test_commercial_account_atomic_and_roles(self):
        endpoint=self.base+'comerciales/'
        r=self.client.get(endpoint)
        self.assertEqual(r.status_code,200)
        self.assertNotIn(self.root.pk,[row['usuario'] for row in r.data])
        body={'username':'new_commercial','password':'Secure-Commercial-890xyz','rol':'restaurante','nombre_comercial':'Nueva mesa','direccion':'Arequipa','telefono':'987654321','activo':True}
        self.assertEqual(self.client.post(endpoint,{**body,'rol':'admin'},format='json').status_code,400)
        self.assertFalse(User.objects.filter(username=body['username']).exists())
        r=self.client.post(endpoint,body,format='json')
        self.assertEqual(r.status_code,201,r.data)
        self.assertNotIn('password',r.data)
        u=User.objects.get(username=body['username'])
        self.assertTrue(u.check_password(body['password']));self.assertFalse(u.is_staff)
        self.assertEqual(u.perfil.rol,'restaurante')
        self.assertEqual(self.client.post(endpoint,body,format='json').status_code,400)
        self.assertEqual(self.client.patch(endpoint+str(u.perfil.pk)+'/',{'rol':'productor'},format='json').status_code,400)
        self.assertEqual(self.client.patch(endpoint+str(u.perfil.pk)+'/',{'nombre_comercial':'Mesa editada','activo':False},format='json').status_code,200)
        u.refresh_from_db();self.assertFalse(u.is_active)
        self.assertEqual(self.client.delete(endpoint+str(u.perfil.pk)+'/').status_code,204)
        self.assertFalse(User.objects.filter(pk=u.pk).exists())
    def test_commercial_permissions_and_review_direction(self):
        order=Pedido.objects.create(productor=self.farm,restaurante=self.resto,estado='entregado')
        Resena.objects.create(pedido=order,calificacion=5,comentario='Excelente')
        r=self.client.get(self.base+'resenas/')
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.data[0]['restaurante_id'],self.resto.pk)
        self.assertEqual(r.data[0]['productor_id'],self.farm.pk)
        self.assertEqual(r.data[0]['restaurante_nombre'],'Mesa')
        self.assertEqual(r.data[0]['productor_nombre'],'Finca')
        self.assertEqual(self.client.delete(self.base+f'comerciales/{self.resto.pk}/').status_code,400)
        self.client.force_authenticate(self.farm.usuario)
        self.assertEqual(self.client.get(self.base+'comerciales/').status_code,403)
