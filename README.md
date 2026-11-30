# ITE4OAF · Mesa de Servicio TI

Sistema web de gestión de servicios de TI implementado con Angular 21, Node.js 24+ y SQLite. La interfaz toma como referencia los mockups de `img/`.

## Requisitos

- Node.js 24 o posterior.
- npm 11 o posterior (en Windows se puede ejecutar como `npm.cmd` si la política de PowerShell bloquea `npm.ps1`).

## Inicio rápido en Windows

```powershell
npm.cmd install
npm.cmd --prefix client install
npm.cmd run seed
npm.cmd run dev
```

La interfaz Angular queda en `http://localhost:4200` y la API Node.js en `http://localhost:3000/api`. El proxy de desarrollo conecta ambas aplicaciones. Para un solo servidor: `npm.cmd run build` y después `npm.cmd start` (abre `http://localhost:3000`).

La primera inicialización crea SQLite en `data/service-desk.sqlite` con `npm.cmd run seed`. El administrador inicial, requerido por el enunciado, es `administrador@gmail.com` con contraseña `nti104`. El seed no sobrescribe contraseñas de cuentas ya existentes. Cambia las credenciales antes de exponer la aplicación fuera del equipo local.

## Funcionalidad

- Autenticación con contraseña hasheada, cookie HTTP-only y controles de acceso por rol: administrador, gestor de servicios, técnico de soporte y usuario final.
- Panel con resumen de tickets y SLA.
- Catálogo de servicios por infraestructura, aplicaciones y soporte; alta, edición y activación/archivo por el equipo gestor.
- Gestión de usuarios y roles reservada al administrador.
- Creación, búsqueda, detalle y seguimiento de incidentes, problemas y solicitudes de cambio.
- Priorización automática a partir del impacto y la urgencia; SLA inicial de 4 horas (alta), 24 horas (media) y 72 horas (baja).
- Asignación a técnicos, cambios de estado, confirmación de solución por el usuario final, comentarios públicos y notas internas con historial.
- Solicitudes de cambio bloqueadas para pasar a progreso hasta que un gestor las apruebe.
- Análisis de problemas con causa raíz e incidentes relacionados.

La regla inicial de prioridad considera alta la suma de impacto y urgencia igual o superior a 5, baja cuando ambos valores son bajos y media para las combinaciones restantes. La matriz y los tiempos SLA deben validarse contra los criterios definitivos del curso.

## Comandos

```powershell
npm.cmd test
npm.cmd run build
```

El backend usa el módulo `node:sqlite` incluido con Node 24, sin dependencias nativas de base de datos. Node puede mostrar una advertencia indicando que este módulo aún es experimental. Para configuración local, copia `.env.example` a `.env` y establece un `JWT_SECRET` aleatorio y privado. En producción, configura además `NODE_ENV=production` y `DATABASE_PATH`; sirve el frontend y la API bajo el mismo origen y usa HTTPS.
