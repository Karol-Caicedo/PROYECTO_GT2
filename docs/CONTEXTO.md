# Contexto real del proyecto

- **Rama activa:** `feat/fases-2-a-5` (creada desde `main` tras fusionar el PR #1).
- **Última fase aprobada:** Fase 3 (pendiente de iniciar Fase 4).
- **Estado de la base de datos:** PostgreSQL local con 4 migraciones aplicadas (`init`, `user_status_careers_audit`, `add_bootstrap_audit_actions`, `domain_v3`). El seed demo solo se ejecuta con `NODE_ENV=development`.
- **Conteo de pruebas verificado:**
  - Backend unitarias (`vitest run`): 8 archivos, 25 pruebas pasando.
  - Frontend unitarias (`ng test --watch=false`): 9 archivos, 19 pruebas pasando.
  - Backend e2e (`vitest run --config ./vitest.config.e2e.ts` contra PostgreSQL): 8 archivos, 21 pruebas pasando.
- **Estado de módulos y puertos:**
  - `MailService` (Resend para recuperación de contraseña): implementado.
  - `BootstrapAdminService`, `CareersModule`, `UsersModule`: implementados.
  - `StorageService` (disco privado, validación `%PDF-`, protección contra path traversal) y `DocumentsController` (`GET /api/documents/:id` inline/attachment con control de acceso por propietario y rol): implementados.
  - `VacanciesModule` (`GET/POST /api/vacancies`, `PATCH /api/vacancies/:id`, `PATCH /api/vacancies/:id/archive`) y vista `VACANTES` en frontend: implementados.
  - Postulaciones y flujo semáforo (Fase 4): pendiente.
  - Envío SMTP de hojas de vida por admin (Fase 5): pendiente.
