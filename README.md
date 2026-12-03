# ITE4OAF - Mesa de Servicio TI

Sistema web de gestión de servicios de tecnologías de la información, desarrollado como proyecto de cátedra de la asignatura Normalización de Tecnologías de la Información (NTI104) de la Universidad Don Bosco.

El sistema centraliza la atención de incidentes, problemas y solicitudes de cambio, tomando como referencia las buenas prácticas de ITIL y la norma ISO/IEC 20000-1:2018.

## Tecnologías utilizadas

- Angular 21 y TypeScript.
- Node.js 24 y Express 5.
- SQLite.
- HTML y CSS.
- JWT y bcryptjs para autenticación.

## Requisitos

- Node.js 24 o posterior.
- npm 11 o posterior.
- Navegador web actualizado.

En Windows se puede utilizar npm.cmd si la política de PowerShell restringe la ejecución de npm.ps1.

## Instalación y ejecución

Desde la carpeta principal del proyecto:

```powershell
npm.cmd ci
npm.cmd --prefix client ci
Copy-Item .env.example .env
```

Configurar un JWT_SECRET aleatorio y privado en el archivo .env antes de iniciar la aplicación.

Inicializar la base de datos y ejecutar el sistema:

```powershell
npm.cmd run seed
npm.cmd run dev
```

- Interfaz web: http://localhost:4200
- API: http://localhost:3000/api

La base de datos SQLite se genera en data/service-desk.sqlite.

## Acceso inicial

Credenciales del administrador establecidas en el enunciado del proyecto:

- Correo: administrador@gmail.com
- Contraseña: nti104

Estas credenciales están destinadas a la evaluación académica en un entorno local. Deben cambiarse antes de una implementación pública.

## Roles de usuario

| Rol | Responsabilidades |
| --- | --- |
| Administrador | Administración de usuarios, roles y funciones de gestión. |
| Gestor de servicios | Administración del catálogo, asignación de técnicos, seguimiento de tickets y aprobación de cambios. |
| Técnico de soporte | Atención de tickets asignados, actualización de estados y registro de actividades. |
| Usuario final | Consulta del catálogo, creación y seguimiento de solicitudes y confirmación de soluciones. |

## Funcionalidades

### Gestión de usuarios

- Inicio y cierre de sesión.
- Creación, edición y desactivación de usuarios.
- Asignación de roles y control de acceso.
- Protección de rutas según los permisos del usuario.
- Identificación del rol activo en la interfaz.

### Catálogo de servicios

- Creación y edición de servicios.
- Clasificación por infraestructura, aplicaciones y soporte.
- Activación y archivo de servicios.
- Eliminación de servicios sin tickets asociados.
- Consulta de servicios disponibles.

### Gestión de tickets

- Registro de incidentes, problemas y solicitudes de cambio.
- Cálculo automático de prioridad según impacto y urgencia.
- Asignación de técnicos responsables.
- Seguimiento de estados: abierto, en progreso, resuelto y cerrado.
- Historial de actividades y comentarios.
- Notas internas visibles únicamente para los perfiles autorizados.
- Confirmación de soluciones por el usuario final.
- Registro de causa raíz y vinculación de incidentes relacionados.
- Aprobación de solicitudes de cambio antes de iniciar su ejecución.
- Seguimiento y señalización de vencimientos SLA.

## Matriz de prioridades

| Impacto / Urgencia | Baja | Media | Alta |
| --- | --- | --- | --- |
| Bajo | Baja | Media | Media |
| Medio | Media | Media | Alta |
| Alto | Media | Alta | Alta |

## Acuerdos de nivel de servicio (SLA)

| Prioridad | Tiempo objetivo de resolución |
| --- | --- |
| Alta | 4 horas |
| Media | 24 horas |
| Baja | 72 horas |

## Estructura del proyecto

- api/: lógica del servidor, base de datos y pruebas automatizadas.
- client/: aplicación web desarrollada con Angular.
- img/: prototipos de referencia de la interfaz.
- data/: base de datos local generada durante la inicialización.

## Pruebas y compilación

```powershell
npm.cmd test
npm.cmd run build
```

Para ejecutar la aplicación compilada desde un solo servidor:

```powershell
npm.cmd start
```

Acceso: http://localhost:3000

## Seguridad y mantenimiento

El sistema utiliza contraseñas protegidas mediante bcryptjs, cookies HTTP-only, autenticación JWT y restricciones de acceso en el servidor.

Durante las pruebas realizadas el 3 de diciembre de 2026, la auditoría de npm no reportó vulnerabilidades en las dependencias de producción ni en el backend.

Se corrigió una vulnerabilidad crítica de cross-spawn. Permanecen 11 vulnerabilidades indirectas en las herramientas de desarrollo de Angular CLI: 10 moderadas y una alta. Se conserva Angular 21 para mantener la compatibilidad del proyecto, dejando su actualización como actividad de mantenimiento.

Los archivos de configuración privada y las bases de datos locales están excluidos del repositorio.

## Integrantes

- Marlon Josué Ramos Galo - RG231707
- Adal Isaac Cárcamo Sánchez - CS230279

Universidad Don Bosco, El Salvador.
Normalización de Tecnologías de la Información - NTI104.
