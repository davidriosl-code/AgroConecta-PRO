from django.urls import include, path
from . import views
from .logistica_views import MiLogistica, Proveedores

urlpatterns = [
    path('register/', views.RegisterView.as_view(), name='register'),
    path('login/', views.LoginView.as_view(), name='login'),
    path('administracion/', views.AdministracionView.as_view(), name='administracion'),
    path('administracion/agricultores/<int:pk>/', views.VerificarAgricultorView.as_view(), name='verificar-agricultor'),
    path('me/', views.MeView.as_view(), name='me'),
    path('control-admin/', include('usuarios.control_admin')),
    path('logistica/mia/', MiLogistica.as_view()),
    path('logistica/proveedores/', Proveedores.as_view()),
]
