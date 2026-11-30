from django.urls import path
from . import views

urlpatterns = [
    path('productos/', views.ProductoListCreate.as_view(), name='productos'),
    path('productos/<int:pk>/', views.ProductoDetail.as_view(), name='producto-detail'),
    path('mis-productos/', views.MisProductos.as_view(), name='mis-productos'),
]
