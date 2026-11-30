# Reporte Mejora M3: Importación masiva de usuarios vía CSV

## Resumen
Se implementó la importación masiva de usuarios en dos pasos (`preview` y `confirm`) usando `csv-parse`, con detección automática de delimitador (`,` o `;`), soporte de UTF-8 BOM, límites de 1 MB y 1000 filas, generación de tokens de invitación (`INVITE_TOKEN_TTL_HOURS=72`) encolados vía el Outbox de M2 (`USER_INVITE`) y registro en `AuditLog` (`USERS_IMPORTED`).

## Cambios realizados
- **Base de datos y configuración:**
  - `apps/backend/prisma/schema.prisma`: agregado `USERS_IMPORTED` al enum `AuditAction`.
  - `apps/backend/prisma/migrations/20261130013000_m3_users_imported_audit/migration.sql`: migración aditiva.
  - `apps/backend/src/config/configuration.ts`, `validation.ts`, `apps/backend/.env.example`: variable `INVITE_TOKEN_TTL_HOURS` (por defecto `72`).
- **Backend:**
  - `apps/backend/package.json`: agregado `csv-parse`.
  - `packages/shared/src/index.ts`: tipos `CsvImportPreviewRow`, `CsvImportPreviewResponse`, `CsvImportConfirmResponse`.
  - `apps/backend/src/users/csv-import.service.ts` y `dto/csv-import.dto.ts`: validación por fila, detección de `,`/`;`, BOM UTF-8, límites 1 MB / 1000 filas, creación transaccional con `PasswordResetToken`, notificación `USER_INVITE` y `AuditLog`.
  - `apps/backend/src/users/users.controller.ts` y `users.module.ts`: endpoints `POST /api/users/import/preview` y `POST /api/users/import/confirm` con `@Roles(Role.ADMIN)`, `@Throttle`, `@ApiConsumes('multipart/form-data')` y Swagger completo.
  - `docs/openapi.json`: regenerado con `pnpm docs:openapi`.
- **Frontend:**
  - `apps/frontend/src/app/core/users/users.service.ts`: métodos `previewImport` y `confirmImport`.
  - `apps/frontend/src/app/features/admin/users/users-page.*`: panel "Importar CSV" en dos pasos con tabla de validación fila por fila y botón "Confirmar importación".

## Puerta de calidad
- `pnpm lint`: verde.
- `pnpm typecheck`: verde.
- `pnpm test`: backend `15 archivos / 43 pruebas`, frontend `14 archivos / 27 pruebas` en verde.
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e`: `14 archivos / 29 pruebas` en verde contra PostgreSQL.
- `pnpm docs:openapi`: actualizado en `docs/openapi.json` y sin diferencias tras commit.
- Capturas con Chrome headless: no ejecutadas (Chrome/Chromium headless no está instalado en el entorno Linux; verificado mediante pruebas unitarias de `UsersPage` y build de producción).

## Matriz de trazabilidad

| Requisito M3 | Archivo de prueba | Nombre del test |
|---|---|---|
| Detección de delimitador `,` vs `;` con UTF-8 BOM | `apps/backend/src/users/csv-import.service.spec.ts` | `detecta delimitador coma o punto y coma incluso con BOM UTF-8` |
| Límites de 1 MB y 1000 filas | `apps/backend/src/users/csv-import.service.spec.ts` | `rechaza archivos que superan 1 MB o 1000 filas` |
| Validación por fila (dominio, duplicados internos y carrera) | `apps/backend/src/users/csv-import.service.spec.ts` | `valida dominio, duplicados internos y carrera en previewImport` |
| Flujo HTTP `preview` + rechazo `400` con errores + `confirm` transaccional (`PasswordResetToken` 72h, `USER_INVITE`, `AuditLog`) | `apps/backend/test/users-import-m3.e2e-spec.ts` | `previsualiza CSV con BOM y ;, rechaza confirm con errores y confirma importación válida generando invitación y AuditLog` |
| Interfaz Angular `USUARIOS` en 2 pasos (preview -> confirm) | `apps/frontend/src/app/features/admin/users/users-page.spec.ts` | `previsualiza y confirma importación CSV en dos pasos` |
