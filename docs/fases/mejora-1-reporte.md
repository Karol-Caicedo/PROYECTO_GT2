# Reporte de Mejora M1 — Paginación y Búsqueda en Listados

## Resumen de verificación (Puerta de Calidad)
- `pnpm lint`: verde (0 errores).
- `pnpm typecheck`: verde.
- `pnpm test`: verde (backend: 11 archivos, 33 pruebas; frontend: 14 archivos, 24 pruebas).
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e` (con PostgreSQL): verde (11 archivos, 25 pruebas).
- `pnpm docs:openapi`: sin diff tras regenerar `docs/openapi.json`; pruebas de Swagger pasando.
- Escaneo de secretos: sin secretos reales en archivos rastreados.

## Matriz de trazabilidad

| Requisito | Descripción | Archivo de prueba | Nombre del test |
| --- | --- | --- | --- |
| M1-P1 | Valores por defecto, tope forzado de `pageSize` en 100 y escape de comodines `%` y `_` | `apps/backend/src/common/dto/pagination.dto.spec.ts` | `usa valores por defecto y aplica tope forzado de pageSize`, `escapa comodines % y _ para búsquedas ILIKE` |
| M1-P2 | Límites de página (`page < 1`), tope de `pageSize`, orden determinista, búsqueda literal con `%` y `_` y verificación `EXPLAIN` | `apps/backend/test/pagination.e2e-spec.ts` | `respeta límites de página, tope de pageSize, orden estable y escape de comodines % y _` |
| M1-P3 | Respuestas paginadas `{ items, page, pageSize, total }` en Usuarios, Vacantes, Postulaciones, Historial y Outbox | `apps/backend/test/users.e2e-spec.ts`, `apps/backend/test/vacancies-documents.e2e-spec.ts`, `apps/backend/test/applications.e2e-spec.ts`, `apps/backend/test/admin-mail.e2e-spec.ts` | `crea, lista, edita estudiante y administrador, y valida dominio de correo y unicidad`, `crea, edita y archiva vacantes manteniendo visibilidad controlada por rol`, `ejecuta el flujo completo de postulación...`, `guarda conexión cifrada sin exponer contraseña...` |
| M1-UI1 | Componente `<up-paginated-controls>` con retardo de 300 ms, `aria-live` y navegación | `apps/frontend/src/app/shared/pagination/paginated-controls.spec.ts` | `aplica retardo de 300ms en búsqueda, muestra conteo aria-live y navega páginas` |
