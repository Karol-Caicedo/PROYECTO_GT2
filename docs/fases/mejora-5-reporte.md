# Reporte Mejora M5: Fecha de cierre y cupos en vacantes

## Resumen
Se implementó el soporte de fecha de cierre (`closesAt`) y límite de cupos (`slots`) en las vacantes de pasantías, con interpretación horaria en `APP_TIMEZONE` (`America/Bogota` por defecto), bloqueo transaccional en PostgreSQL (`FOR UPDATE`) contra carreras de concurrencia en el último cupo, liberación automática al revertir una aprobación y actualización de la interfaz de administración y postulación.

## Cambios realizados
- **Base de datos y configuración:**
  - `apps/backend/prisma/schema.prisma`: campos opcionales `closesAt DateTime?` y `slots Int?` en `Vacancy`.
  - `apps/backend/prisma/migrations/20261130003500_m5_vacancy_close_slots/migration.sql`: migración aditiva.
  - `apps/backend/src/config/configuration.ts`, `validation.ts`, `apps/backend/.env.example`: variable `APP_TIMEZONE` (por defecto `America/Bogota`).
- **Backend:**
  - `packages/shared/src/index.ts`: campos `closesAt`, `slots`, `approvedCount`, `isClosed`, `slotsFull` en `VacancySummary`, `CreateVacancyRequest` y `UpdateVacancyRequest`.
  - `apps/backend/src/vacancies/timezone.util.ts`: `parseClosesAtInTimezone(raw, timeZone)` convierte `YYYY-MM-DD` a `23:59:59.999` en la zona configurada (UTC).
  - `apps/backend/src/vacancies/dto/vacancy.dto.ts` y `vacancies.service.ts`: validación, persistencia y cálculo de `approvedCount`, `isClosed` y `slotsFull`.
  - `apps/backend/src/applications/applications.service.ts`: filtrado de vacantes cerradas en `getAvailableVacancies`, validación y bloqueo `FOR UPDATE` sobre `Vacancy` en `create` y `updateStatus` (`APPROVED`).
  - `docs/openapi.json`: regenerado con `pnpm docs:openapi`.
- **Frontend:**
  - `apps/frontend/src/app/features/admin/vacancies/vacancies-page.*`: campos opcionales de fecha de cierre y cupos en el formulario, conteo `Cupos: X / Y` y estado `Cerrada`.
  - `apps/frontend/src/app/features/student/apply/apply-page.*`: visualización de fecha de cierre, cupos y etiqueta `Cupos completos` deshabilitando `Participar`.

## Puerta de calidad
- `pnpm lint`: verde.
- `pnpm typecheck`: verde.
- `pnpm test`: backend `13 archivos / 37 pruebas`, frontend `14 archivos / 26 pruebas` en verde.
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e`: `12 archivos / 27 pruebas` en verde contra PostgreSQL.
- `pnpm docs:openapi`: sin diff pendiente en `docs/openapi.json`.
- Capturas con Chrome headless: no ejecutadas (Chrome/Chromium headless no está instalado en el entorno Linux; verificado mediante pruebas unitarias de componentes Angular y build de producción).

## Matriz de trazabilidad

| Requisito M5 | Archivo de prueba | Nombre del test |
|---|---|---|
| Interpretación de `closesAt` (`YYYY-MM-DD`) como `23:59:59.999` en `APP_TIMEZONE` (incl. cambio de horario) | `apps/backend/src/vacancies/timezone.util.spec.ts` | `interpreta YYYY-MM-DD como 23:59:59.999 en America/Bogota` y `soporta zonas con DST como America/New_York` |
| Ocultamiento de vacantes cerradas y rechazo `409` al postular tras el cierre | `apps/backend/test/vacancies-m5.e2e-spec.ts` | `interpreta closesAt YYYY-MM-DD en APP_TIMEZONE, oculta vacantes cerradas y rechaza postulaciones tras cierre` |
| Control de concurrencia en el último cupo (`slots=1` -> `[200, 409]`), liberación al revertir `APPROVED -> PENDING` y legibilidad tras cierre | `apps/backend/test/vacancies-m5.e2e-spec.ts` | `controla concurrencia en el último cupo (slots=1 -> [200, 409]), libera cupo al revertir y conserva postulaciones existentes tras cierre` |
| Formulario admin con fecha de cierre/cupos, visualización de cupos ocupados y etiqueta `Cerrada` | `apps/frontend/src/app/features/admin/vacancies/vacancies-page.spec.ts` | `lista, crea, edita y archiva vacantes` y `muestra cupos ocupados y estado Cerrada cuando la fecha de cierre venció` |
| Vista estudiante con `Cupos completos` y botón `Participar` deshabilitado | `apps/frontend/src/app/features/student/apply/apply-page.spec.ts` | `muestra Cupos completos y deshabilita Participar cuando slotsFull es true` |
