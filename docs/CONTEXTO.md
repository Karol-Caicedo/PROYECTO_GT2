# Contexto real del proyecto

- **Rama activa:** `main` (tags: `respaldo-pre-mejoras`, `mejora-1-ok` .. `mejora-9-ok`, `respaldo-pre-mejora-10`, `mejora-10-ok`).
- **Última mejora aprobada:** M10 — Alcance por carrera (`SUPER_ADMIN` y `CAREER_ADMIN`).
- **Estado de la base de datos:** PostgreSQL local con 12 migraciones aplicadas (`init`, `user_status_careers_audit`, `add_bootstrap_audit_actions`, `domain_v3`, `m1_pagination_indexes`, `m4_event_reason`, `m5_vacancy_close_slots`, `m2_notifications_outbox`, `m3_users_imported_audit`, `m6_export_audit`, `m9_catalog_careers_subjects`, `m10_career_scope_roles`).
- **Conteo de pruebas verificado:**
  - Backend unitarias (`vitest run`): 18 archivos, 52 pruebas pasando.
  - Frontend unitarias (`ng test --watch=false`): 16 archivos, 31 pruebas pasando.
  - Backend e2e (`vitest run --config ./vitest.config.e2e.ts` contra PostgreSQL): 19 archivos, 41 pruebas pasando.
- **Estado de mejoras:**
  - **M1–M8:** Completadas (paginación, motivo en decisiones, fecha de cierre y cupos, cola Outbox de correos, importación CSV de usuarios, exportación CSV/XLSX, dashboard `/admin/inicio`, documentación pre-producción).
  - **M9:** Modelo `Subject`, extensión `Career` (`code`, `status`, `archivedAt`), importación CSV 2 pasos idempotente y parcial, reporte de errores seguro, archivar/restaurar con salvaguardas, pestaña `Carreras y asignaturas` en `USUARIOS` y ADR 0010.
  - **M10:** Roles `SUPER_ADMIN` y `CAREER_ADMIN`, tabla `AdminCareerScope`, `Vacancy.careerId`, aislamiento centralizado en `ScopeService`, política anti-IDOR `404`, gestión de alcances/roles con invalidación inmediata de sesiones, UI adaptada por alcance y ADRs `0011`–`0015`.
- **Pendientes:**
  - Punto 5 ("Lista real de carreras"): infraestructura lista en `USUARIOS → Carreras y asignaturas` para cargar el catálogo real vía CSV y archivar las carreras temporales de ejemplo.
