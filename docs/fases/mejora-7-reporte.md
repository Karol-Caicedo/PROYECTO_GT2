# Reporte Mejora M7: Dashboard de estadísticas administrativas

## Resumen
Se implementó el endpoint de agregaciones SQL `GET /api/admin/stats` y el panel administrativo `/admin/inicio` como página de inicio por defecto para el rol `ADMIN` (conservando intactos los 6 elementos del menú lateral), con filtros por fecha (`from`, `to`), vacante (`vacancyId`) y carrera (`careerId`), tarjetas KPI y gráficos de barras SVG accesibles.

## Cambios realizados
- **Shared:**
  - `packages/shared/src/index.ts`: interfaces `AdminStatsSummary`, `AdminStatsByStatus`, `AdminStatsByCareer`, `AdminStatsByVacancy`, `AdminStatsResponse`.
- **Backend:**
  - `apps/backend/src/admin-stats/dto/admin-stats.dto.ts`: `AdminStatsQueryDto` y DTOs de respuesta Swagger.
  - `apps/backend/src/admin-stats/admin-stats.service.ts`: consultas SQL parametrizadas con `$queryRaw` y `Prisma.sql` (`COUNT`, `FILTER`, `GROUP BY`).
  - `apps/backend/src/admin-stats/admin-stats.controller.ts` y `admin-stats.module.ts`: `GET /api/admin/stats` con `@Roles(Role.ADMIN)`, `@Throttle` y Swagger completo.
  - `apps/backend/src/app.module.ts`: registro de `AdminStatsModule`.
  - `docs/openapi.json`: regenerado con `pnpm docs:openapi`.
- **Frontend:**
  - `apps/frontend/src/app/core/admin-stats/admin-stats.service.ts`: cliente HTTP `AdminStatsApiService`.
  - `apps/frontend/src/app/features/admin/dashboard/dashboard-page.*`: vista `/admin/inicio` con filtros, tarjetas KPI y gráficos de barras SVG accesibles (`role="img"`, `aria-label`).
  - `apps/frontend/src/app/app.routes.ts` y `apps/frontend/src/app/core/auth/role.guard.ts`: ruta `/admin/inicio` y redirección por defecto para `ADMIN` sin agregar un séptimo ítem al menú.

## Puerta de calidad
- `pnpm lint`: verde.
- `pnpm typecheck`: verde.
- `pnpm test`: backend `17 archivos / 48 pruebas`, frontend `15 archivos / 29 pruebas` en verde.
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e`: `16 archivos / 31 pruebas` en verde contra PostgreSQL.
- `pnpm docs:openapi`: actualizado en `docs/openapi.json`.
- Capturas con Chrome headless: no ejecutadas (Chrome/Chromium headless no está instalado en el entorno Linux; verificado mediante pruebas unitarias de `AdminDashboardPage` y build de producción).

## Matriz de trazabilidad

| Requisito M7 | Archivo de prueba | Nombre del test |
|---|---|---|
| Validación de rango de fechas (`from > to`) y mapeo de agregaciones SQL | `apps/backend/src/admin-stats/admin-stats.service.spec.ts` | `rechaza un rango de fechas invertido (from > to)` y `mapea agregaciones SQL a resumen y desgloses` |
| Endpoint `GET /api/admin/stats` con filtros, restricción `403` para `STUDENT` y plan `EXPLAIN` | `apps/backend/test/admin-stats-m7.e2e-spec.ts` | `devuelve estadísticas SQL agregadas para ADMIN, filtra por fecha/carrera y restringe acceso a STUDENT` |
| Dashboard `/admin/inicio` con KPIs, gráficos SVG accesibles y filtros | `apps/frontend/src/app/features/admin/dashboard/dashboard-page.spec.ts` | `carga estadísticas, renderiza KPIs/gráficos SVG accesibles y aplica filtros` |
