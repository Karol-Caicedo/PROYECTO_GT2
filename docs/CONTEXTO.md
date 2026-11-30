# Contexto real del proyecto

- **Rama activa:** `main` (con `respaldo-pre-mejoras` en el punto inicial de mejoras y tags `mejora-1-ok` .. `mejora-8-ok`).
- **Última mejora aprobada:** M8 — Documentación operativa de pre-producción y ADR 0009 (Fase 7 completa: M1, M4, M5, M2, M3, M6, M7, M8).
- **Estado de la base de datos:** PostgreSQL local con 10 migraciones aplicadas (`init`, `user_status_careers_audit`, `add_bootstrap_audit_actions`, `domain_v3`, `m1_pagination_indexes`, `m4_event_reason`, `m5_vacancy_close_slots`, `m2_notifications_outbox`, `m3_users_imported_audit`, `m6_export_audit`).
- **Conteo de pruebas verificado:**
  - Backend unitarias (`vitest run`): 17 archivos, 48 pruebas pasando.
  - Frontend unitarias (`ng test --watch=false`): 15 archivos, 29 pruebas pasando.
  - Backend e2e (`vitest run --config ./vitest.config.e2e.ts` contra PostgreSQL): 16 archivos, 31 pruebas pasando.
- **Estado de mejoras:**
  - **M1:** Paginación `{ items, page, pageSize, total }`, búsqueda `q` y `<up-paginated-controls>`.
  - **M4:** Campo `reason` (máx. 500 caracteres) en `ApplicationEvent`, `REQUIRE_REJECTION_REASON`, confirmación con observación en el admin y visualización escapada en el Historial del estudiante.
  - **M5:** Campos `closesAt` y `slots` en `Vacancy`, `APP_TIMEZONE` (`America/Bogota`), bloqueo `FOR UPDATE` en último cupo, liberación al revertir aprobación y UI admin/estudiante actualizada.
  - **M2:** Modelo `Notification` (Outbox), `@nestjs/schedule` worker con `FOR UPDATE SKIP LOCKED`, backoff exponencial, `NOTIFICATIONS_ENABLED` y correos sin datos sensibles.
  - **M3:** Importación CSV en 2 pasos (`preview` y `confirm`) con `csv-parse`, `INVITE_TOKEN_TTL_HOURS=72`, cola Outbox `USER_INVITE`, `AuditLog USERS_IMPORTED` y UI en `USUARIOS`.
  - **M6:** Exportación CSV (BOM UTF-8) y XLSX (`exceljs`) en `GET /api/applications/export` con neutralización de fórmulas, `Cache-Control: no-store`, `AuditLog EXPORT_PERFORMED` y botones en vistas admin.
  - **M7:** Endpoint `GET /api/admin/stats` con agregaciones SQL y dashboard `/admin/inicio` por defecto para `ADMIN` (conservando los 6 ítems del menú).
  - **M8:** `docs/adr/0009-estrategia-almacenamiento-produccion.md` y `docs/operacion/pre-produccion.md`.
