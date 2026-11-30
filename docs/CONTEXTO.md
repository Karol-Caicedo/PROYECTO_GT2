# Contexto real del proyecto

- **Rama activa:** `main` (con `respaldo-pre-mejoras` en el punto inicial de mejoras).
- **Última mejora aprobada:** M5 — Fecha de cierre y cupos en vacantes (pendiente M2, M3, M6, M7, M8).
- **Estado de la base de datos:** PostgreSQL local con 7 migraciones aplicadas (`init`, `user_status_careers_audit`, `add_bootstrap_audit_actions`, `domain_v3`, `m1_pagination_indexes`, `m4_event_reason`, `m5_vacancy_close_slots`).
- **Conteo de pruebas verificado:**
  - Backend unitarias (`vitest run`): 13 archivos, 37 pruebas pasando.
  - Frontend unitarias (`ng test --watch=false`): 14 archivos, 26 pruebas pasando.
  - Backend e2e (`vitest run --config ./vitest.config.e2e.ts` contra PostgreSQL): 12 archivos, 27 pruebas pasando.
- **Estado de mejoras:**
  - **M1:** Paginación `{ items, page, pageSize, total }`, búsqueda `q` y `<up-paginated-controls>`.
  - **M4:** Campo `reason` (máx. 500 caracteres) en `ApplicationEvent`, `REQUIRE_REJECTION_REASON`, confirmación con observación en el admin y visualización escapada en el Historial del estudiante.
  - **M5:** Campos `closesAt` y `slots` en `Vacancy`, `APP_TIMEZONE` (`America/Bogota`), bloqueo `FOR UPDATE` en último cupo, liberación al revertir aprobación y UI admin/estudiante actualizada.
