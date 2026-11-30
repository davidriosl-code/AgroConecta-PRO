# AgroConecta PRO 2026

### Tecnologia que conecta el campo con la gastronomia

![Django](https://img.shields.io/badge/Django-5.2-092E20?style=for-the-badge&logo=django)
![DRF](https://img.shields.io/badge/Django_REST_Framework-3.16-A30000?style=for-the-badge)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![AWS](https://img.shields.io/badge/AWS-Despliegue_previsto-FF9900?style=for-the-badge)

## Descripcion

AgroConecta PRO es una plataforma B2B orientada a conectar
agricultores y restaurantes de Arequipa, Peru.

## Arquitectura

- Backend: Django 5.2 y Django REST Framework.
- Frontend: React 19 y Vite.
- Interfaz: Tailwind CSS.
- Base de datos local: SQLite.
- Base de datos de produccion prevista: PostgreSQL.
- Infraestructura prevista: Amazon Web Services.

## Funcionalidades

### Agricultor

- Gestion de productos e inventario.
- Verificacion y configuracion logistica.
- Gestion de pedidos y entregas.
- Calendario comercial.
- Clientes, ventas y cotizaciones.

### Restaurante

- Marketplace agricola.
- Busqueda de productos y proveedores.
- Gestion de compras.
- Proveedores favoritos.
- Seguimiento de pedidos.

### Administrador

- Gestion administrativa personalizada.
- Control de usuarios y permisos.
- Verificacion de agricultores.
- Auditoria y reportes.
- Administrador nativo de Django.

## Equipo de desarrollo

| Integrante | GitHub | Area asignada |
|---|---|---|
| David Nikolas Rios Luque | [davidriosl-code](https://github.com/davidriosl-code) | Arquitectura, backend, integracion y AWS |
| Juan Manuel Ramirez Condori | [Juan-Manuel-coder](https://github.com/Juan-Manuel-coder) | Administracion y seguridad |
| Diego Alonso Luque Quicana | [diegoluque-cyber](https://github.com/diegoluque-cyber) | Agricultor y logistica |
| Boris German Tito Lipa | [boristito-a11y](https://github.com/boristito-a11y) | Restaurante y marketplace |

## Estructura del proyecto

    AgroConecta-PRO/
    |-- backend/
    |   |-- agro_api/
    |   |-- usuarios/
    |   |-- productos/
    |   |-- pedidos/
    |   |-- gestion/
    |   |-- manage.py
    |   |-- requirements.txt
    |-- frontend/
    |   |-- src/
    |   |-- public/
    |   |-- tests/
    |   |-- package.json
    |-- equipo/
    |-- README.md

## Instalacion del backend

    cd backend
    python -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
    .\.venv\Scripts\python.exe manage.py migrate
    .\.venv\Scripts\python.exe manage.py runserver

## Instalacion del frontend

    cd frontend
    npm ci
    npm run dev

## Pruebas

    cd backend
    .\.venv\Scripts\python.exe manage.py test

## Estado del proyecto

- Modulos de los cuatro integrantes integrados.
- Validacion integral del repositorio pendiente.
- Configuracion y despliegue en AWS pendientes.

## Proyecto academico

TECSUP - Diseno y Desarrollo de Software.
Arequipa, Peru - 2026.
