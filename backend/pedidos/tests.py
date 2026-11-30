from django.test import TestCase
from usuarios.logistica import opciones
from django.core.management import call_command
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from productos.models import Producto
from pedidos.models import Pedido
from usuarios.models import Perfil
from django.test import override_settings
@override_settings(DEBUG=True)
class FlujoTest(TestCase):
    def setUp(self):
        call_command('seed_demo')
        self.client=APIClient()
        self.producto=Producto.objects.first()
        self.stock=self.producto.stock
        self.resto=User.objects.get(username='resto_buenamesa')
        self.prod=User.objects.get(username='finca_elsol')
    def auth(self,user): self.client.force_authenticate(user=user)
    def turno(self): return opciones(self.prod.perfil,self.resto.perfil.distrito)[0].isoformat()
    def compra(self, cantidad=2): return self.client.post('/api/pedidos/',{'entrega_estimada':self.turno(),'items':[{'producto':self.producto.pk,'cantidad':cantidad}]},format='json')
    def test_catalogo_login(self):
        self.assertEqual(len(self.client.get('/api/productos/').data),6)
        self.assertEqual(self.client.get('/api/me/').status_code,401)
        r=self.client.post('/api/login/',{'username':'finca_elsol','password':'productor123'},format='json')
        self.assertEqual(r.status_code,200);self.assertIn('token',r.data)
    def test_pedido_entrega_resena(self):
        self.auth(self.resto);r=self.compra();self.assertEqual(r.status_code,201,r.data);pk=r.data['id']
        self.producto.refresh_from_db();self.assertEqual(self.producto.stock,self.stock-2)
        self.auth(self.prod);self.assertEqual(self.client.patch(f'/api/pedidos/{pk}/',{'estado':'confirmado'},format='json').status_code,200)
        self.assertEqual(self.client.patch(f'/api/pedidos/{pk}/',{'estado':'preparando'},format='json').status_code,200)
        self.assertEqual(self.client.patch(f'/api/pedidos/{pk}/',{'estado':'en_camino'},format='json').status_code,200)
        self.auth(self.resto);self.assertEqual(self.client.patch(f'/api/pedidos/{pk}/',{'estado':'entregado'},format='json').status_code,200)
        self.auth(self.resto);self.assertEqual(self.client.post(f'/api/pedidos/{pk}/resena/',{'calificacion':5,'comentario':'Bien'},format='json').status_code,201)
        self.assertEqual(self.client.post(f'/api/pedidos/{pk}/resena/',{'calificacion':5},format='json').status_code,400)
    def test_cantidades_y_cancelacion(self):
        self.auth(self.resto);self.assertEqual(self.compra(-1).status_code,400);self.assertEqual(self.compra(self.stock+1).status_code,400)
        r=self.client.post('/api/pedidos/',{'entrega_estimada':self.turno(),'items':[{'producto':self.producto.pk,'cantidad':self.stock},{'producto':self.producto.pk,'cantidad':1}]},format='json');self.assertEqual(r.status_code,400)
        self.assertEqual(Pedido.objects.count(),0)
        r=self.compra();pk=r.data['id'];self.assertEqual(self.client.patch(f'/api/pedidos/{pk}/',{'estado':'cancelado'},format='json').status_code,200)
        self.producto.refresh_from_db();self.assertEqual(self.producto.stock,self.stock)
    def test_aislamiento(self):
        self.auth(self.resto);pk=self.compra().data['id']
        otro=User.objects.create_user('otro',password='OtroPass123!');Perfil.objects.create(usuario=otro,rol='restaurante',nombre_comercial='Otro',direccion='x',telefono='1')
        self.auth(otro);self.assertEqual(self.client.get(f'/api/pedidos/{pk}/').status_code,404);self.assertEqual(self.client.patch(f'/api/pedidos/{pk}/',{'estado':'cancelado'},format='json').status_code,404)
        self.assertEqual(self.client.get('/api/mis-productos/').status_code,403)
        self.assertEqual(self.client.delete(f'/api/productos/{self.producto.pk}/').status_code,403)
    def test_productor_crea_edita_desactiva(self):
        self.auth(self.prod)
        r=self.client.post('/api/productos/',{'nombre':'Uvas','descripcion':'Frescas','precio':'4.00','stock':3,'imagen':'https://example.com/uvas.jpg'},format='json');self.assertEqual(r.status_code,201,r.data);pk=r.data['id']
        self.assertEqual(self.client.patch(f'/api/productos/{pk}/',{'stock':5},format='json').status_code,200)
        self.assertEqual(self.client.delete(f'/api/productos/{pk}/').status_code,204);self.assertFalse(Producto.objects.get(pk=pk).disponible)
    def test_registro_no_verificado(self):
        r=self.client.post('/api/register/',{'username':'nuevo','email':'nuevo@example.com','password':'Azul!Verde2026','rol':'productor','nombre_comercial':'Nuevo','direccion':'Lima','telefono':'999999999'},format='json');self.assertEqual(r.status_code,201,r.data);self.assertFalse(r.data['user']['perfil']['verificado'])
