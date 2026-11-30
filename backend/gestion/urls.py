from django.urls import path
from . import views as v
urlpatterns = [
    path('logout/', v.Logout.as_view()),
    path('config/', v.Config.as_view()),
    path('bloqueos/', v.Bloqueos.as_view()),
    path('bloqueos/<int:pk>/', v.Bloqueos.as_view()),
    path('favoritos/', v.Favoritos.as_view()),
    path('favoritos/<int:pk>/', v.Favoritos.as_view()),
    path('eventos/', v.Eventos.as_view()),
    path('revision/', v.Revision.as_view()),
    path('revision/<int:pk>/', v.Revision.as_view()),
    path('auditoria/', v.Auditorias.as_view()),
    path('pedidos/<int:pk>/reprogramar/', v.Reprogramar.as_view()),
    path('pedidos/<int:pk>/chat/', v.Chat.as_view()),
    path('cotizaciones/', v.Cotizaciones.as_view()),
    path('cotizaciones/<int:pk>/', v.Cotizaciones.as_view()),
    path('recurrentes/', v.Recurrencias.as_view()),
    path('recurrentes/<int:pk>/', v.Recurrencias.as_view()),
    path('reporte/', v.Reporte.as_view()),
]
