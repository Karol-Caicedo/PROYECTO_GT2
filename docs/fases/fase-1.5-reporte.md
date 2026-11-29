# Reporte de Fase 1.5 — Bootstrap de Administrador y Correcciones de Auditoría

## Resumen de verificación (Puerta de Calidad)
- `pnpm lint`: verde (0 errores).
- `pnpm typecheck`: verde.
- `pnpm test`: verde (backend: 21 pruebas; frontend: 5 archivos, 14 pruebas).
- `pnpm build`: verde (sin warnings CommonJS de `@up/shared` en Angular).
- `pnpm --filter @up/backend test:e2e` (con PostgreSQL): verde (6 archivos, 17 pruebas).
- `pnpm docs:openapi`: sin diff en `docs/openapi.json`; pruebas de Swagger pasando.
- Escaneo de secretos (`git grep -F` con valores de `.env` local): 0 coincidencias de secretos sensibles (solo `DATABASE_URL` local de desarrollo coincide con `.env.example` / CI).
- Capturas con Chrome headless: no disponible (`google-chrome` / `chromium` no instalados en el entorno Linux; no bloqueante).

## Matriz de trazabilidad

| Requisito | Descripción | Archivo de prueba | Nombre del test |
| --- | --- | --- | --- |
| 1.5-A1 | Validación Joi obligatoria fuera de `test` y rechazo de contraseña débil sin filtrar el valor | `apps/backend/src/config/validation.spec.ts` | `acepta variables válidas de administrador inicial`, `exige las cuatro variables de bootstrap fuera de NODE_ENV=test`, `permite omitir las variables de bootstrap cuando NODE_ENV=test`, `rechaza ADMIN_BOOTSTRAP_PASSWORD débil sin filtrar el valor en el mensaje` |
| 1.5-A2 | Creación única del admin inicial, idempotencia, login y no sobrescritura | `apps/backend/test/bootstrap.e2e-spec.ts` | `crea el administrador inicial una sola vez, permite login y es idempotente sin sobrescribir`, `no modifica un usuario deshabilitado si ADMIN_BOOTSTRAP_RESET es false` |
| 1.5-A3 | Reset de emergencia (`ADMIN_BOOTSTRAP_RESET=true`) con revocación de sesiones y auditoría | `apps/backend/test/bootstrap.e2e-spec.ts` | `aplica ADMIN_BOOTSTRAP_RESET=true: restablece contraseña, reactiva, invalida sesiones y audita` |
| 1.5-A4 | Interacción del admin bootstrap con salvaguarda de último administrador activo | `apps/backend/test/bootstrap.e2e-spec.ts` | `respeta la salvaguarda de último administrador activo` |
| 1.5-B1 | Login con validadores reales, mensajes visibles y etiquetas de referencia | `apps/frontend/src/app/features/auth/login/login.spec.ts` | `muestra errores de validación cuando el formulario está vacío o el correo es inválido`, `inicia sesión y redirige a la vista principal` |
| 1.5-B2 | Validación de dominios permitidos (`ALLOWED_EMAIL_DOMAINS`) | `apps/backend/src/users/email-domain.spec.ts` | `acepta dominios permitidos sin distinguir mayúsculas`, `rechaza dominios no permitidos y subdominios` |
| 1.5-B3 | Carrera del último administrador activo protegida con `SELECT ... FOR UPDATE` | `apps/backend/src/users/users.service.spec.ts`, `apps/backend/test/users-concurrency.e2e-spec.ts` | `bloquea deshabilitar al último administrador activo`, `serializa con SELECT FOR UPDATE dos deshabilitaciones simultáneas en UsersService`, `impide dejar cero administradores activos ante dos peticiones HTTP simultáneas` |
| 1.5-B6 | `restoreSession()` consulta `/api/auth/me` sin inferir por cookie CSRF | `apps/frontend/src/app/core/auth/auth.service.spec.ts` | `restoreSession consulta /auth/me y limpia el estado si falla` |
