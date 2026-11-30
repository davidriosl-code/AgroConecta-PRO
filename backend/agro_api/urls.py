from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.http import JsonResponse
import os


def health(request):
    data = {"version": "agroconecta-pro-fix1", "status": "ok"}
    if settings.DEBUG:
        data["instance"] = os.environ.get("AGRO_LOCAL_INSTANCE", "")
    response = JsonResponse(data)
    response["Cache-Control"] = "no-store"
    return response


admin.site.site_header = 'AgroConecta | ADMINISTRADOR'
admin.site.site_title = 'ADMINISTRADOR | AgroConecta'
admin.site.index_title = 'Gestión de agricultores, restaurantes y pedidos'

urlpatterns = [
    path('api/health/', health),
    path('admin/', admin.site.urls),
    path('api/', include('usuarios.urls')),
    path('api/', include('productos.urls')),
    path('api/', include('pedidos.urls')),
    path('api/gestion/', include('gestion.urls')),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

if not settings.DEBUG:
    from django.views.static import serve
    from django.http import Http404
    def media_producto(request, path):
        if not path.lower().endswith(('.png','.jpg','.jpeg','.webp')):raise Http404()
        response=serve(request,'productos/'+path,document_root=settings.MEDIA_ROOT)
        response['X-Content-Type-Options']='nosniff'
        return response
    urlpatterns += [path('media/productos/<path:path>',media_producto)]
