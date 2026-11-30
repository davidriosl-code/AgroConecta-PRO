from datetime import time
from django.contrib.auth.models import User
from rest_framework.test import APITestCase
from usuarios.models import Perfil
from usuarios.logistica import opciones
from productos.models import Producto
from pedidos.models import Pedido

class LogisticaTests(APITestCase):
    def setUp(self):
        self.f=Perfil.objects.create(usuario=User.objects.create_user('agri'),rol='productor',nombre_comercial='Finca',direccion='Sachaca',telefono='1')
        self.r=Perfil.objects.create(usuario=User.objects.create_user('resto'),rol='restaurante',nombre_comercial='Mesa',direccion='Cayma',telefono='2',distrito='Cayma')
        self.admin=User.objects.create_superuser('rootlog',password='complex-password')
        self.p=Producto.objects.create(productor=self.f,nombre='Tomates',descripcion='Demo',precio=4,stock=10,imagen='https://example.com/test.jpg')
        self.form={'distrito':'Sachaca','plazo_dias':1,'plazo_extra':1,'dias_entrega':list(range(7)),'distritos_entrega':['Cayma'],'hora_inicio':'08:00','hora_fin':'10:00'}
    def approve(self):
        self.client.force_authenticate(self.f.usuario)
        self.assertEqual(self.client.put('/api/logistica/mia/',self.form,format='json').status_code,200)
        self.client.force_authenticate(self.admin)
        res=self.client.patch(f'/api/control-admin/comerciales/{self.f.pk}/',{'verificado':True},format='json')
        self.assertEqual(res.status_code,200,res.data);self.f.refresh_from_db()
    def test_verification_and_visibility(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(f'/api/control-admin/comerciales/{self.f.pk}/',{'verificado':True},format='json').status_code,400)
        self.assertEqual(len(self.client.get('/api/productos/').data),0)
        self.approve();self.assertEqual(len(self.client.get('/api/productos/').data),1)
        self.client.force_authenticate(self.f.usuario)
        self.client.put('/api/logistica/mia/',{**self.form,'plazo_dias':3},format='json')
        self.f.refresh_from_db();self.assertFalse(self.f.verificado)
        self.assertEqual(len(self.client.get('/api/productos/').data),0)
    def test_turnos_stock_y_cancelacion(self):
        self.approve();self.client.force_authenticate(self.r.usuario)
        turns=self.client.get('/api/logistica/proveedores/').data
        self.assertEqual(len(turns),1); t=opciones(self.f,'Cayma')[0].isoformat()
        body={'entrega_estimada':t,'items':[{'producto':self.p.pk,'cantidad':2}]}
        res=self.client.post('/api/pedidos/',body,format='json');self.assertEqual(res.status_code,201,res.data);pk=res.data['id'];self.assertEqual(res.data['estado'],'pendiente')
        self.assertEqual(self.client.post('/api/pedidos/',body,format='json').status_code,400)
        self.p.refresh_from_db();self.assertEqual(self.p.stock,8)
        self.assertEqual(self.client.patch(f'/api/pedidos/{pk}/',{'estado':'confirmado'},format='json').status_code,400)
        self.assertEqual(self.client.patch(f'/api/pedidos/{pk}/',{'estado':'cancelado'},format='json').status_code,200)
        self.p.refresh_from_db();self.assertEqual(self.p.stock,10)
        self.assertEqual(self.client.post('/api/pedidos/',body,format='json').status_code,201)
    def test_distrito_no_cubierto(self):
        self.approve();self.r.distrito='La Joya';self.r.save();self.client.force_authenticate(self.r.usuario)
        self.assertEqual(self.client.get('/api/logistica/proveedores/').data,[])
        self.assertEqual(self.client.post('/api/pedidos/',{'entrega_estimada':opciones(self.f,'Cayma')[0].isoformat(),'items':[{'producto':self.p.pk,'cantidad':1}]},format='json').status_code,400)
