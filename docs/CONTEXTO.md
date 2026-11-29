# Contexto real del proyecto

- **Rama activa:** `feat/fases-2-a-5` (creada desde `main` tras fusionar el PR #1).
- **Última fase aprobada:** Fase 2 (pendiente de iniciar Fase 3).
- **Estado de la base de datos:** PostgreSQL local con 3 migraciones aplicadas (`init`, `user_status_careers_audit`, `add_bootstrap_audit_actions`). El seed demo solo se ejecuta con `NODE_ENV=development`.
- **Conteo de pruebas verificado:**
  - Backend unitarias (`vitest run`): 7 archivos, 22 pruebas pasando.
  - Frontend unitarias (`ng test --watch=false`): 8 archivos, 18 pruebas pasando.
  - Backend e2e (`vitest run --config ./vitest.config.e2e.ts` contra PostgreSQL): 7 archivos, 19 pruebas pasando.
- **Estado de módulos y puertos:**
  - `MailService` (Resend para recuperación de contraseña): implementado.
  - `BootstrapAdminService`: implementado con bloqueo asesor `pg_advisory_xact_lock`, validación Joi y soporte de emergencia `ADMIN_BOOTSTRAP_RESET=true`.
  - `CareersModule` (`GET /api/careers`) y `UsersModule` (`GET/POST /api/users`, `PATCH /api/users/:id`, `PATCH /api/users/:id/status`): implementados.
  - Frontend: shell con menú hamburguesa y panel lateral por rol (`ESTUDIANTE` con 2 vistas y `ADMINISTRADOR` con 6 vistas), `roleGuard`, rutas protegidas y vista `USUARIOS` completa (crear, editar con lápiz, habilitar/deshabilitar).
  - `StorageService`: aún inexistente (planificado para la Fase 3).
  - Dominio v3 (vacantes, postulaciones, flujo semáforo): pendiente (Fases 3–4).
  - Envío SMTP de hojas de vida por admin: pendiente (Fase 5).
