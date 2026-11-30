# Contexto real del proyecto

- **Rama activa:** `main` (con `respaldo-pre-mejoras` en el punto inicial de mejoras).
- **Última mejora aprobada:** M1 — Paginación y búsqueda en los listados (pendiente M4, M5, M2, M3, M6, M7, M8).
- **Estado de la base de datos:** PostgreSQL local con 5 migraciones aplicadas (`init`, `user_status_careers_audit`, `add_bootstrap_audit_actions`, `domain_v3`, `m1_pagination_indexes`).
- **Conteo de pruebas verificado:**
  - Backend unitarias (`vitest run`): 11 archivos, 33 pruebas pasando.
  - Frontend unitarias (`ng test --watch=false`): 14 archivos, 24 pruebas pasando.
  - Backend e2e (`vitest run --config ./vitest.config.e2e.ts` contra PostgreSQL): 11 archivos, 25 pruebas pasando.
- **Estado de módulos:**
  - Todos los listados (`GET /api/users`, `GET /api/vacancies`, `GET /api/applications`, `GET /api/applications/mine`, `GET /api/admin-mail/outbox`) devuelven `{ items, page, pageSize, total }` con búsqueda `q`, orden determinista (desempate por `id`) y tope forzado de `pageSize` en 100.
  - Frontend: componente reutilizable `<up-paginated-controls>` con retardo de 300 ms, sincronización en query params de URL y `aria-live="polite"`.
