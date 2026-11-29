# Reporte de Fase 2 — Gestión de Usuarios y Menús por Rol

## Resumen de verificación (Puerta de Calidad)
- `pnpm lint`: verde (0 errores).
- `pnpm typecheck`: verde.
- `pnpm test`: verde (backend: 7 archivos, 22 pruebas; frontend: 8 archivos, 18 pruebas).
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e` (con PostgreSQL): verde (7 archivos, 19 pruebas).
- `pnpm docs:openapi`: sin diff tras regenerar `docs/openapi.json`; pruebas de Swagger pasando.
- Escaneo de secretos: sin secretos reales en archivos rastreados.

## Matriz de trazabilidad

| Requisito | Descripción | Archivo de prueba | Nombre del test |
| --- | --- | --- | --- |
| 2-U1 | Listar carreras activas (`GET /api/careers`) y proteger `/api/users` por rol `ADMIN` | `apps/backend/test/users.e2e-spec.ts` | `lista carreras activas para usuarios autenticados y protege /api/users por rol ADMIN` |
| 2-U2 | Crear, listar y editar estudiante (`id_estudiante`, nombre, carrera, correo, contraseña) y administrador (`id_administrador`, nombre, correo, contraseña), validando dominio y unicidad | `apps/backend/test/users.e2e-spec.ts`, `apps/backend/src/users/users.service.spec.ts` | `crea, lista, edita estudiante y administrador, y valida dominio de correo y unicidad`, `rechaza crear o editar usuario con dominio de correo no permitido` |
| 2-U3 | UI de `USUARIOS` con crear, editar (lápiz) y botón de estado | `apps/frontend/src/app/features/admin/users/users-page.spec.ts` | `lista usuarios, crea un estudiante, edita con lápiz y cambia estado` |
| 2-M1 | Menú desplegable de `ESTUDIANTE` con 2 vistas (`POSTULARSE A VACANTES`, `HISTORIAL ESTADO POSTULACIONES`) | `apps/frontend/src/app/shared/shell/app-shell.spec.ts` | `muestra las 2 vistas requeridas para ESTUDIANTE` |
| 2-M2 | Menú desplegable de `ADMINISTRADOR` con 6 vistas (`VACANTES`, `LISTADO POSTULANTES`, `LISTADO POSTULANTES QUE CUMPLEN CON CRITERIOS DEL PERFIL`, `ENVIAR HOJAS DE VIDA`, `POSTULANTES APROBADOS`, `USUARIOS`) y botón hamburguesa | `apps/frontend/src/app/shared/shell/app-shell.spec.ts` | `muestra las 6 vistas requeridas para ADMINISTRADOR y alterna el menú hamburguesa` |
| 2-R1 | Rutas protegidas por rol (`roleGuard`) | `apps/frontend/src/app/core/auth/role.guard.spec.ts` | `permite el acceso cuando el rol coincide y redirige cuando no coincide` |
