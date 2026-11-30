from datetime import time
from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APITestCase, APIClient
from usuarios.models import Perfil
from productos.models import Producto
from pedidos.models import Pedido
from usuarios.logistica import opciones

@override_settings(DEBUG=True)
class PresentacionTest(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_demo')
        cls.f=Perfil.objects.get(usuario__username='finca_elsol')
        cls.r=Perfil.objects.get(usuario__username='resto_buenamesa')
        cls.other=Perfil.objects.create(usuario=User.objects.create_user('qa_tiabaya',password='QaTiabaya!2026'),rol='productor',nombre_comercial='Huerta Tiabaya QA',direccion='Tiabaya',telefono='123',distrito='Tiabaya',plazo_dias=3,plazo_extra=1,dias_entrega=list(range(7)),distritos_entrega=['Yanahuara'],hora_inicio=time(9),hora_fin=time(12),verificado=True,costo_envio=5)
        cls.product=Producto.objects.filter(productor=cls.f).first()
        cls.second=Producto.objects.create(productor=cls.other,nombre='Palta QA',descripcion='Prueba',precio=5,stock=20)

    def login(self,user,password):
        c=APIClient(); result=c.post('/api/login/',{'username':user,'password':password},format='json');self.assertEqual(result.status_code,200,result.data)
        self.assertNotIn('password',result.data['user']); c.credentials(HTTP_AUTHORIZATION='Token '+result.data['token']);return c

    def test_comparador_distrito_sin_mapas(self):
        c=self.login('resto_buenamesa','resto12345');data=c.get('/api/logistica/proveedores/').data; d={p['id']:p for p in data}
        self.assertEqual(set(d),{self.f.pk,self.other.pk});self.assertEqual(d[self.other.pk]['plazo'],4);self.assertEqual(d[self.other.pk]['distrito_destino'],'Yanahuara');self.assertEqual(d[self.other.pk]['cobertura'],['Yanahuara']);self.assertTrue(d[self.other.pk]['turnos']);self.assertLess(d[self.f.pk]['proximo'],d[self.other.pk]['proximo']);self.assertFalse(any('latitud' in x or 'longitud' in x for x in data))
        c.put('/api/logistica/mia/',{'distrito':'La Joya'},format='json');self.assertEqual(c.get('/api/logistica/proveedores/').data,[])

    def test_no_mostrar_verificacion_inconsistente(self):
        Perfil.objects.filter(pk=self.other.pk).update(dias_entrega=[])
        c=self.login('resto_buenamesa','resto12345');self.assertEqual([p['id'] for p in c.get('/api/logistica/proveedores/').data],[self.f.pk])

    def test_carrito_dos_proveedores_y_tokens_reales(self):
        c=self.login('resto_buenamesa','resto12345');f=self.login('finca_elsol','productor123');a=self.login('admin','admin12345')
        orders=[]
        for p,product in [(self.f,self.product),(self.other,self.second)]:
            res=c.post('/api/pedidos/',{'entrega_estimada':opciones(p,self.r.distrito)[0].isoformat(),'items':[{'producto':product.pk,'cantidad':1}]},format='json');self.assertEqual(res.status_code,201,res.data);self.assertEqual(res.data['estado'],'pendiente');orders.append(res.data['id'])
        self.assertEqual(Pedido.objects.filter(pk__in=orders).count(),2);self.assertEqual(f.get(f'/api/pedidos/{orders[1]}/').status_code,404);self.assertEqual(f.patch(f'/api/pedidos/{orders[0]}/',{'estado':'confirmado'},format='json').status_code,200);self.assertEqual(c.get(f'/api/pedidos/{orders[1]}/').data['estado'],'pendiente');self.assertEqual(a.get('/api/control-admin/pedidos/').status_code,200)
        self.assertEqual(c.post('/api/gestion/logout/',{},format='json').status_code,204);self.assertEqual(c.get('/api/me/').status_code,401)

    def test_cotizacion_completa_y_alerta(self):
        r=self.login('resto_buenamesa','resto12345');f=self.login('finca_elsol','productor123')
        q=r.post('/api/gestion/cotizaciones/',{'agricultor':self.f.pk,'solicitud':'10 kg para Yanahuara'},format='json');self.assertEqual(q.status_code,201,q.data);url=f"/api/gestion/cotizaciones/{q.data['id']}/"
        self.assertEqual(f.patch(url,{'importe':'35','respuesta':'Entrega coordinada'},format='json').status_code,200);self.assertEqual(r.patch(url,{'estado':'aceptada'},format='json').status_code,200);self.assertEqual(r.get('/api/gestion/cotizaciones/').data[0]['estado'],'aceptada');self.assertEqual(Pedido.objects.count(),0);self.assertTrue(any('Cotización' in x['titulo'] for x in r.get('/api/gestion/eventos/').data))
