# Reporte Mejora M6: Exportación de reportes (CSV y XLSX)

## Resumen
Se implementó la exportación de reportes de postulaciones en formatos CSV (con BOM UTF-8 y escape RFC 4180) y XLSX (`exceljs`), aplicando los filtros activos de la vista de administración (`view`, `careerId`, `q`), neutralizando inyección de fórmulas (`=`, `+`, `-`, `@`, `\t`, `\r`), enviando cabeceras seguras (`Content-Disposition: attachment`, `Cache-Control: no-store`), aplicando rate limiting y registrando `AuditLog` (`EXPORT_PERFORMED`).

## Cambios realizados
- **Base de datos:**
  - `apps/backend/prisma/schema.prisma`: agregado `EXPORT_PERFORMED` al enum `AuditAction`.
  - `apps/backend/prisma/migrations/20261130020000_m6_export_audit/migration.sql`: migración aditiva.
- **Backend:**
  - `apps/backend/package.json`: agregado `exceljs`.
  - `apps/backend/src/applications/applications-export.service.ts`: `sanitizeSpreadsheetCell`, `buildCsvBuffer` (BOM UTF-8), `buildXlsxBuffer` (`exceljs`) y registro en `AuditLog`.
  - `apps/backend/src/applications/dto/application.dto.ts`: `ExportApplicationsQueryDto`.
  - `apps/backend/src/applications/applications.controller.ts` y `applications.module.ts`: endpoint `GET /api/applications/export` con `@Roles(Role.ADMIN)`, `@Throttle`, `@ApiProduces` y Swagger completo.
  - `docs/openapi.json`: regenerado con `pnpm docs:openapi`.
- **Frontend:**
  - `apps/frontend/src/app/core/applications/applications.service.ts`: método `exportApplications(format, options)` con `responseType: 'blob'`.
  - `apps/frontend/src/app/features/admin/applications/applications-page.*`: botones "Exportar CSV" y "Exportar XLSX" en la vista administrativa de postulaciones.

## Puerta de calidad
- `pnpm lint`: verde.
- `pnpm typecheck`: verde.
- `pnpm test`: backend `16 archivos / 46 pruebas`, frontend `14 archivos / 28 pruebas` en verde.
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e`: `15 archivos / 30 pruebas` en verde contra PostgreSQL.
- `pnpm docs:openapi`: actualizado en `docs/openapi.json`.
- Capturas con Chrome headless: no ejecutadas (Chrome/Chromium headless no está instalado en el entorno Linux; verificado mediante pruebas unitarias de `AdminApplicationsPage` y build de producción).

## Matriz de trazabilidad

| Requisito M6 | Archivo de prueba | Nombre del test |
|---|---|---|
| Neutralización de inyección de fórmulas (`=`, `+`, `-`, `@`, tab) | `apps/backend/src/applications/applications-export.service.spec.ts` | `neutraliza inyección de fórmulas (=, +, -, @, tab)` |
| Generación de CSV con BOM UTF-8 y escape RFC 4180 | `apps/backend/src/applications/applications-export.service.spec.ts` | `genera CSV con BOM UTF-8 y escape RFC 4180` |
| Generación de XLSX válido con encabezados en negrita y celdas neutralizadas | `apps/backend/src/applications/applications-export.service.spec.ts` | `genera XLSX válido con encabezados en negrita y celdas neutralizadas` |
| Endpoint `GET /api/applications/export` (CSV/XLSX, `Content-Disposition`, `Cache-Control: no-store`, `AuditLog`, rol ADMIN) | `apps/backend/test/applications-export-m6.e2e-spec.ts` | `exporta CSV con BOM UTF-8, XLSX válido, cabeceras seguras, AuditLog y restringe acceso a ADMIN` |
| Botones "Exportar CSV" y "Exportar XLSX" con filtros activos en frontend | `apps/frontend/src/app/features/admin/applications/applications-page.spec.ts` | `exporta reportes CSV y XLSX aplicando los filtros activos` |
