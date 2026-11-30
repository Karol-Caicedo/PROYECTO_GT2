# Reporte Mejora 9: Importación masiva de carreras y asignaturas desde CSV

## Resumen
Se implementó el catálogo académico de **Carreras** (`Career` extendido con `code`, `status`, `archivedAt`) y **Asignaturas** (`Subject` 1:N con `Career`), junto con su importación masiva en dos pasos (vista previa y confirmación idempotente), plantillas CSV descargables, reporte de errores con neutralización de fórmulas, archivado/restauración con salvaguardas y pestaña **"Carreras y asignaturas"** dentro de `USUARIOS` sin añadir un séptimo ítem al menú del administrador.

## Cambios realizados
- **Base de datos y configuración:**
  - `apps/backend/prisma/schema.prisma`: enum `CatalogStatus` (`ACTIVE`, `ARCHIVED`), acciones `CATALOG_IMPORTED` y `CATALOG_STATUS_CHANGED` en `AuditAction`, campos `code`, `status`, `archivedAt` en `Career` y nuevo modelo `Subject`.
  - `apps/backend/prisma/migrations/20261130030000_m9_catalog_careers_subjects/migration.sql`: migración aditiva.
  - `apps/backend/src/config/configuration.ts`, `validation.ts`, `apps/backend/.env.example`: `CATALOG_CODE_PATTERN`, `CSV_MAX_BYTES`, `CSV_MAX_ROWS`.
  - `apps/backend/prisma/seed.ts`: verificado que los datos demo (incluidas carreras de ejemplo) solo se ejecutan cuando `NODE_ENV === 'development'`.
- **Backend:**
  - `apps/backend/src/common/csv/csv-parser.util.ts`: parser CSV compartido (BOM UTF-8, `,`/`;`, límites, normalización NFC, neutralización de fórmulas) reutilizado por M3 y M9.
  - `apps/backend/src/users/csv-import.service.ts`: actualizado para usar el helper compartido y validar `carrera` contra `Career` `ACTIVE` por código o nombre normalizado.
  - `apps/backend/src/careers/careers.service.ts`: filtrado por `isActive: true` y `status: ACTIVE`.
  - `apps/backend/src/catalog/`: módulo completo (`CatalogController`, `CatalogService`, `dto/catalog.dto.ts`) con listados paginados M1, preview/confirm CSV idempotente y parcial, reporte de errores CSV (`Content-Disposition: attachment`, `Cache-Control: no-store`), archivar/restaurar con salvaguardas, `@Roles(Role.ADMIN)`, rate limiting, `AuditLog` sin datos de filas y Swagger completo.
  - `docs/openapi.json`: regenerado con `pnpm docs:openapi`.
- **Frontend:**
  - `apps/frontend/src/app/core/catalog/catalog.service.ts`: cliente HTTP `CatalogApiService`.
  - `apps/frontend/src/app/features/admin/users/catalog-tab.*` y `users-page.*`: pestaña **"Carreras y asignaturas"** dentro de `USUARIOS` con tablas paginadas, asistente de importación en pasos, plantillas descargables, `aria-live` y descarga de reporte de errores.
- **ADRs:**
  - `docs/adr/0010-catalogo-carreras-asignaturas.md`.

## Puerta de calidad
- `pnpm lint`: verde.
- `pnpm typecheck`: verde.
- `pnpm test`: backend `18 archivos / 52 pruebas`, frontend `16 archivos / 30 pruebas` en verde.
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e`: `17 archivos / 32 pruebas` en verde contra PostgreSQL.
- `pnpm docs:openapi`: sin diff pendiente en `docs/openapi.json`.
- Capturas con Chrome headless: no ejecutadas (Chrome/Chromium headless no está instalado en el entorno Linux; verificado mediante pruebas unitarias de `CatalogTab` y compilación de producción).

## Matriz de trazabilidad

| Requisito M9 | Archivo de prueba | Nombre del test |
|---|---|---|
| Vista previa (crear, actualizar, sin cambios, advertencia archivada, errores de duplicados/formato) y normalización | `apps/backend/src/catalog/catalog.service.spec.ts` | `clasifica crear, actualizar, sin cambios, advertencia (archivada) y error (duplicados, código/nombre inválido)` |
| Validación de asignaturas contra carreras activas (rechazo inexistentes o archivadas) | `apps/backend/src/catalog/catalog.service.spec.ts` | `valida asignaturas contra carreras activas y rechaza inexistentes o archivadas` |
| Neutralización de fórmulas en reporte de errores CSV | `apps/backend/src/catalog/catalog.service.spec.ts` | `neutraliza fórmulas en el reporte de errores CSV` |
| Manejo de concurrencia (`P2002`) con error claro en español | `apps/backend/src/catalog/catalog.service.spec.ts` | `maneja violación P2002 por concurrencia con ConflictException en español` |
| Flujo E2E completo: 401/403, importación parcial e idempotente, BOM y `;`/`,`, reporte de errores, listados paginados, salvaguardas archivar/restaurar, `AuditLog` y validación M3 | `apps/backend/test/catalog-m9.e2e-spec.ts` | `restringe acceso 401/403, ejecuta ciclo completo CSV idempotente, revalidación, salvaguardas, reporte de errores y M3` |
| Límites de tamaño/filas, BOM y delimitadores en parser compartido | `apps/backend/src/users/csv-import.service.spec.ts` | `detecta delimitador coma o punto y coma incluso con BOM UTF-8` y `rechaza archivos que superan 1 MB o 1000 filas` |
| UI pestaña "Carreras y asignaturas", asistente en pasos y confirmación de archivo con asignaturas activas | `apps/frontend/src/app/features/admin/users/catalog-tab.spec.ts` | `lista carreras y asignaturas, ejecuta asistente CSV en pasos y confirma archivo con asignaturas activas` |
