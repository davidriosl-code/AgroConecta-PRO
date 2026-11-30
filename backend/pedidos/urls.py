from django.urls import path
from . import views

urlpatterns = [
    path('pedidos/', views.PedidoListCreate.as_view(), name='pedidos'),
    path('pedidos/<int:pk>/resena/', views.ResenaView.as_view(), name='resena'),
    path('pedidos/<int:pk>/', views.PedidoDetail.as_view(), name='pedido-detail'),
]
