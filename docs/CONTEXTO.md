# Contexto real del proyecto

- **Rama activa:** `feat/fases-2-a-5` (creada desde `main` tras fusionar el PR #1).
- **Última fase aprobada:** Fase 5 (esperando decisión del usuario para Fase 6 de hardening).
- **Estado de la base de datos:** PostgreSQL local con 4 migraciones aplicadas (`init`, `user_status_careers_audit`, `add_bootstrap_audit_actions`, `domain_v3`). El seed demo solo se ejecuta con `NODE_ENV=development`.
- **Conteo de pruebas verificado:**
  - Backend unitarias (`vitest run`): 10 archivos, 31 pruebas pasando.
  - Frontend unitarias (`ng test --watch=false`): 13 archivos, 23 pruebas pasando.
  - Backend e2e (`vitest run --config ./vitest.config.e2e.ts` contra PostgreSQL): 10 archivos, 24 pruebas pasando.
- **Estado de módulos y puertos:**
  - `MailService` (Resend para recuperación de contraseña): implementado.
  - `BootstrapAdminService`, `CareersModule`, `UsersModule`, `StorageService`, `DocumentsModule`, `VacanciesModule`, `ApplicationsModule`: implementados.
  - `AdminMailModule` (`GET/PUT/DELETE /api/admin-mail/connection`, `POST /api/admin-mail/connection/verify`, `GET /api/admin-mail/outbox`, `POST /api/admin-mail/send`, `DELETE /api/admin-mail/outbox/:id`) con cifrado AES-256-GCM, protección SSRF (IPs privadas, DNS rebinding, puertos 465/587, TLS obligatorio), protección contra inyección de encabezados, rate limiting y auditoría: implementado.
  - Frontend: todas las vistas v3 de Estudiante (2) y Administrador (6) implementadas y protegidas por rol.
  - Fase 6 (hardening): pendiente de decisión del usuario.
