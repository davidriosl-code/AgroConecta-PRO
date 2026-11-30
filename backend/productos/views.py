from rest_framework import generics
from rest_framework.pagination import PageNumberPagination
from django.db.models import Q
class CatalogPagination(PageNumberPagination):
    page_size=24
    page_size_query_param="page_size"
    max_page_size=100
    def paginate_queryset(self,queryset,request,view=None):
        if "page" not in request.query_params:return None
        return super().paginate_queryset(queryset,request,view)
from rest_framework.permissions import IsAuthenticatedOrReadOnly, IsAuthenticated
from rest_framework.exceptions import PermissionDenied, ValidationError
from usuarios.permissions import EsProductor, EsDuenoDelProducto
from .models import Producto
from usuarios.logistica import visibles
from .serializers import ProductoSerializer

class ProductoListCreate(generics.ListCreateAPIView):
    pagination_class=CatalogPagination
    queryset = Producto.objects.filter(visibles(), disponible=True).select_related("productor__usuario").order_by("id")
    serializer_class = ProductoSerializer
    permission_classes = [IsAuthenticatedOrReadOnly, EsProductor]

    def perform_create(self, serializer):
        serializer.save(productor=self.request.user.perfil)

    def get_queryset(self):
        qs = super().get_queryset()
        productor = self.request.query_params.get('productor')
        if productor:
            if not productor.isdigit():
                raise ValidationError({"productor": "ID invalido"})
            qs = qs.filter(productor__id=productor)
        search=self.request.query_params.get("q", "").strip()
        if search:qs=qs.filter(Q(nombre__icontains=search)|Q(categoria__icontains=search)|Q(productor__nombre_comercial__icontains=search))
        unidad=self.request.query_params.get("unidad")
        if unidad:qs=qs.filter(unidad=unidad)
        return qs

class ProductoDetail(generics.RetrieveUpdateDestroyAPIView):
    queryset = Producto.objects.select_related("productor__usuario")
    serializer_class = ProductoSerializer
    permission_classes = [IsAuthenticatedOrReadOnly, EsProductor, EsDuenoDelProducto]

    def get_queryset(self):
        qs = super().get_queryset()
        if self.request.method in ('GET','HEAD','OPTIONS'):
            from django.db.models import Q
            return qs.filter((visibles() & Q(disponible=True)) | Q(productor__usuario_id=self.request.user.pk))
        return qs

    def perform_destroy(self, instance):
        # Baja logica: conserva el historial de pedidos.
        instance.disponible = False
        instance.save(update_fields=["disponible"])

class MisProductos(generics.ListAPIView):
    serializer_class = ProductoSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        perfil = getattr(self.request.user, "perfil", None)
        if not perfil or perfil.rol != "productor":
            raise PermissionDenied("Solo productores")
        return Producto.objects.filter(productor=perfil).select_related("productor__usuario").order_by("id")
