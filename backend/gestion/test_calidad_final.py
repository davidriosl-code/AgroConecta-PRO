from datetime import time
from django.contrib.auth.models import User
from django.core.management import call_command
from django.db import connection
from django.test import override_settings
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APITestCase
from usuarios.models import Perfil
from productos.models import Producto
from pedidos.models import Pedido, DetallePedido, Resena
from gestion.models import Historial, Cotizacion

@override_settings(DEBUG=True, ALLOWED_HOSTS=['testserver'], CORS_ALLOWED_ORIGINS=['http://127.0.0.1:5174','http://localhost:5191'])
class CalidadFinalTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_demo')
        cls.f=Perfil.objects.get(usuario__username='finca_elsol')
        cls.r=Perfil.objects.get(usuario__username='resto_buenamesa')
        cls.admin=User.objects.get(username='admin')

    def test_cors_origen_autorizado_y_no_autorizado(self):
        for origin in ['http://127.0.0.1:5174','http://localhost:5191','http://127.0.0.1:9999','https://externo.invalid','null']:
            allowed=origin in ['http://127.0.0.1:5174','http://localhost:5191']
            for method in ('get','options'):
                response=getattr(self.client,method)('/api/health/',HTTP_ORIGIN=origin,HTTP_ACCESS_CONTROL_REQUEST_METHOD='GET',HTTP_ACCESS_CONTROL_REQUEST_HEADERS='authorization,content-type')
                self.assertEqual(response.status_code,200)
                self.assertEqual(response.get('Access-Control-Allow-Origin'),origin if allowed else None)
                if method=='options' and allowed:
                    self.assertIn('authorization',response['Access-Control-Allow-Headers'].lower())

    def test_crud_producto_y_permisos(self):
        url='/api/productos/'
        self.client.force_authenticate(self.f.usuario)
        data={'nombre':'Tomate QA CRUD','descripcion':'Prueba automatizada','precio':'5.25','stock':10,'unidad':'kg','minimo':1}
        invalid=self.client.post(url,{**data,'precio':'-1'},format='json');self.assertEqual(invalid.status_code,400)
        created=self.client.post(url,data,format='json');self.assertEqual(created.status_code,201,created.data)
        pk=created.data['id']; detail=f'{url}{pk}/'
        self.assertEqual(self.client.get(detail).status_code,200)
        edited=self.client.put(detail,{**data,'precio':'6.50','stock':12},format='json');self.assertEqual(edited.status_code,200,edited.data)
        self.assertEqual(Producto.objects.get(pk=pk).stock,12)
        self.client.force_authenticate(self.r.usuario)
        self.assertEqual(self.client.patch(detail,{'stock':99},format='json').status_code,403)
        self.assertEqual(self.client.delete(detail).status_code,403)
        self.client.force_authenticate(self.f.usuario)
        self.assertEqual(self.client.delete(detail).status_code,204)
        self.assertFalse(Producto.objects.get(pk=pk).disponible)
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(detail).status_code,404)

    def count(self,url):
        with CaptureQueriesContext(connection) as ctx:
            response=self.client.get(url)
            self.assertEqual(response.status_code,200,response.data)
            _=response.content
        return len(ctx.captured_queries),response.data

    def assert_constant(self,url,extra):
        before,_=self.count(url)
        extra()
        after,data=self.count(url)
        print(f'QA ORM {url}: {before} -> {after} consultas al ampliar datos')
        self.assertLessEqual(after,before+1)
        return data

    def test_orm_catalogo_sin_n_mas_1(self):
        self.client.force_authenticate(self.r.usuario)
        def extra():
            for i in range(8):Producto.objects.create(productor=self.f,nombre=f'QA {i}',descripcion='QA',precio=2,stock=10)
        self.assert_constant('/api/productos/',extra)

    def test_orm_pedidos_historial_detalles_resena(self):
        self.client.force_authenticate(self.r.usuario)
        product=Producto.objects.filter(productor=self.f).first()
        def create(i):
            p=Pedido.objects.create(restaurante=self.r,productor=self.f,estado='entregado',total=3)
            DetallePedido.objects.create(pedido=p,producto=product,cantidad=1,precio_unitario=3)
            Historial.objects.create(pedido=p,estado='entregado',detalle=f'QA {i}')
            Resena.objects.create(pedido=p,calificacion=5,comentario='QA')
        create(0)
        data=self.assert_constant('/api/pedidos/',lambda:[create(i) for i in range(1,9)])
        self.assertEqual(len(data),9)
        self.assertEqual(data[0]['historial'][0]['detalle'],'QA 8')
        self.assertEqual(data[0]['resena']['calificacion'],5)
        self.assertEqual(data[0]['detalles'][0]['producto_info']['nombre'],product.nombre)

    def test_orm_cotizaciones(self):
        self.client.force_authenticate(self.r.usuario)
        def create(i):Cotizacion.objects.create(restaurante=self.r,agricultor=self.f,solicitud=f'QA {i}')
        create(0)
        data=self.assert_constant('/api/gestion/cotizaciones/',lambda:[create(i) for i in range(1,9)])
        self.assertEqual(len(data),9)
        self.assertEqual(data[0]['agricultor_nombre'],self.f.nombre_comercial)

    def test_orm_proveedores_agenda_y_estadisticas(self):
        self.client.force_authenticate(self.r.usuario)
        def extra():
            for i in range(5):
                p=Perfil.objects.create(usuario=User.objects.create_user(f'qa_orm_{i}'),rol='productor',nombre_comercial=f'QA {i}',distrito='Sachaca',plazo_dias=1,plazo_extra=0,dias_entrega=list(range(7)),distritos_entrega=[self.r.distrito],hora_inicio=time(8),hora_fin=time(12),verificado=True)
                order=Pedido.objects.create(restaurante=self.r,productor=p,estado='entregado',total=3)
                Resena.objects.create(pedido=order,calificacion=4)
        data=self.assert_constant('/api/logistica/proveedores/',extra)
        qa=[p for p in data if p['nombre'].startswith('QA ')]
        self.assertEqual(len(qa),5)
        self.assertTrue(all(p['rating']==4 and p['entregados']==1 and p['turnos'] for p in qa))
