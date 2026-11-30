from datetime import timedelta
from decimal import Decimal
from django.contrib.auth.models import User
from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase
from rest_framework.authtoken.models import Token
from usuarios.models import Perfil
from usuarios.logistica import opciones
from productos.models import Producto
from pedidos.models import Pedido
from gestion.models import Evento,Auditoria
from gestion.services import vencimientos

@override_settings(DEBUG=True)
class GestionTest(APITestCase):
    def setUp(self):
        call_command('seed_demo')
        self.f=User.objects.get(username='finca_elsol');self.r=User.objects.get(username='resto_buenamesa');self.p=Producto.objects.filter(productor=self.f.perfil).first();self.admin=User.objects.create_superuser('adminpro',password='AdminPass!2026')
    def auth(self,user): self.client.force_authenticate(user)
    def post(self,url,data):return self.client.post('/api/'+url,data,format='json')
    def compra(self):
        self.auth(self.r);res=self.post('pedidos/',{'entrega_estimada':opciones(self.f.perfil,self.r.perfil.distrito)[0].isoformat(),'items':[{'producto':self.p.pk,'cantidad':2}]});self.assertEqual(res.status_code,201,res.data);return res.data
    def test_expiration_and_notice(self):
        stock=self.p.stock;p=self.compra();self.assertTrue(Evento.objects.filter(usuario=self.f).exists());Pedido.objects.filter(pk=p['id']).update(vence_en=timezone.now()-timedelta(seconds=1));vencimientos();vencimientos();self.p.refresh_from_db();self.assertEqual(self.p.stock,stock);self.assertEqual(Pedido.objects.get(pk=p['id']).estado,'cancelado')
    def test_block_and_reprogram(self):
        p=self.compra();pk=p['id'];self.auth(self.f);turn=opciones(self.f.perfil,self.r.perfil.distrito,pk);new=next(t for t in turn if t.isoformat()!=p['entrega_estimada']);self.assertEqual(self.post(f'gestion/pedidos/{pk}/reprogramar/',{'accion':'proponer','fecha':new.isoformat()}).status_code,200);self.auth(self.r);self.assertEqual(self.post(f'gestion/pedidos/{pk}/reprogramar/',{'accion':'aceptar'}).status_code,200);self.assertEqual(Pedido.objects.get(pk=pk).entrega_estimada,new);self.auth(self.f);self.assertEqual(self.post('gestion/bloqueos/',{'fecha':timezone.localtime(new).date(),'motivo':'Prueba'}).status_code,400);date=timezone.localdate()+timedelta(days=20);self.assertEqual(self.post('gestion/bloqueos/',{'fecha':date.isoformat(),'motivo':'Descanso'}).status_code,201);self.assertFalse(any(timezone.localtime(t).date()==date for t in opciones(self.f.perfil,self.r.perfil.distrito)))
    def test_quotes_favorites_chat_scope(self):
        self.auth(self.r);self.assertEqual(self.post(f'gestion/favoritos/{self.f.perfil.pk}/',{}).status_code,201);self.assertIn(self.f.perfil.pk,self.client.get('/api/gestion/favoritos/').data);q=self.post('gestion/cotizaciones/',{'agricultor':self.f.perfil.pk,'solicitud':'10 kg de tomate'});self.assertEqual(q.status_code,201,q.data);self.auth(self.f);self.assertEqual(self.client.patch(f'/api/gestion/cotizaciones/{q.data["id"]}/',{'importe':'25.00','respuesta':'Disponible'},format='json').status_code,200);p=self.compra();self.assertEqual(self.post(f'gestion/pedidos/{p["id"]}/chat/',{'texto':'Buenos días'}).status_code,201);self.auth(self.f);self.assertEqual(len(self.client.get(f'/api/gestion/pedidos/{p["id"]}/chat/').data),1);other=User.objects.create_user('otro_pro');Perfil.objects.create(usuario=other,rol='restaurante',nombre_comercial='Otro',direccion='X',telefono='1');self.auth(other);self.assertEqual(self.client.get(f'/api/gestion/pedidos/{p["id"]}/chat/').status_code,404);self.assertEqual(self.client.get('/api/gestion/reporte/').data['pedidos'],0)
    def test_verification_audit_logout(self):
        self.auth(self.r);self.assertEqual(self.post(f'gestion/revision/{self.f.perfil.pk}/',{'aprobar':False,'motivo':'Revisar'}).status_code,403);self.auth(self.admin);self.assertEqual(self.post(f'gestion/revision/{self.f.perfil.pk}/',{'aprobar':False}).status_code,400);self.assertEqual(self.post(f'gestion/revision/{self.f.perfil.pk}/',{'aprobar':False,'motivo':'Revisar cobertura'}).status_code,200);self.assertTrue(Auditoria.objects.filter(actor=self.admin).exists());self.auth(self.f);self.assertEqual(self.client.get('/api/logistica/mia/').data['perfil']['observacion'],'Revisar cobertura');Token.objects.get_or_create(user=self.f);self.assertEqual(self.post('gestion/logout/',{}).status_code,204);self.assertFalse(Token.objects.filter(user=self.f).exists())
    def test_shipping_minimum_and_recurrence(self):
        self.auth(self.f);self.assertEqual(self.client.put('/api/gestion/config/',{'descripcion':'Finca','costo_envio':'7.00','confirmacion_horas':8},format='json').status_code,200);self.p.minimo=2;self.p.save();self.auth(self.r);self.assertEqual(self.post('pedidos/',{'entrega_estimada':opciones(self.f.perfil,self.r.perfil.distrito)[0].isoformat(),'items':[{'producto':self.p.pk,'cantidad':1}]}).status_code,400);p=self.compra();self.assertEqual(Decimal(p['total']),self.p.precio*2+7);self.assertEqual(self.post('gestion/recurrentes/',{'pedido':p['id'],'proxima':timezone.localdate().isoformat(),'cada_dias':7}).status_code,201);vencimientos();self.assertTrue(Evento.objects.filter(usuario=self.r,titulo='Abastecimiento recurrente').exists())
    def test_capacity_and_excel(self):
        self.auth(self.f);r=self.client.put('/api/gestion/config/',{'descripcion':'Finca','costo_envio':'0.00','confirmacion_horas':8,'duracion_turno':2,'capacidad_turno':2},format='json');self.assertEqual(r.status_code,200,r.data)
        self.f.refresh_from_db();self.auth(self.r);t=opciones(self.f.perfil,self.r.perfil.distrito)[0].isoformat();body={'entrega_estimada':t,'items':[{'producto':self.p.pk,'cantidad':1}]}
        a=self.post('pedidos/',body);b=self.post('pedidos/',body);self.assertEqual(a.status_code,201,a.data);self.assertEqual(b.status_code,201,b.data);self.assertEqual({a.data['turno_cupo'],b.data['turno_cupo']},{1,2});self.assertEqual(self.post('pedidos/',body).status_code,400)
        x=self.client.get('/api/gestion/reporte/?formato=xlsx');self.assertEqual(x.status_code,200);self.assertTrue(x.content.startswith(b'PK'))
    def test_lot_and_upload(self):
        from PIL import Image
        from io import BytesIO
        from django.core.files.uploadedfile import SimpleUploadedFile
        self.auth(self.f);img=BytesIO();Image.new('RGB',(20,20),'green').save(img,format='PNG');photo=SimpleUploadedFile('test.png',img.getvalue(),content_type='image/png')
        from tempfile import TemporaryDirectory
        with TemporaryDirectory() as d,override_settings(MEDIA_ROOT=d):
            p=self.client.patch(f'/api/productos/{self.p.pk}/',{'foto':photo,'lote':'LOTE-01','origen':'Sachaca'},format='multipart');self.assertEqual(p.status_code,200,p.data);self.assertTrue(p.data['foto'])
            result=self.compra();self.assertEqual(result['detalles'][0]['lote'],'LOTE-01');self.assertEqual(result['detalles'][0]['origen'],'Sachaca')
