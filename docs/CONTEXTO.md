# Contexto real del proyecto

- **Rama activa:** `feat/fases-2-a-5` (creada desde `main` tras fusionar el PR #1).
- **Última fase aprobada:** Fase 4 (pendiente de iniciar Fase 5).
- **Estado de la base de datos:** PostgreSQL local con 4 migraciones aplicadas (`init`, `user_status_careers_audit`, `add_bootstrap_audit_actions`, `domain_v3`). El seed demo solo se ejecuta con `NODE_ENV=development`.
- **Conteo de pruebas verificado:**
  - Backend unitarias (`vitest run`): 8 archivos, 25 pruebas pasando.
  - Frontend unitarias (`ng test --watch=false`): 12 archivos, 22 pruebas pasando.
  - Backend e2e (`vitest run --config ./vitest.config.e2e.ts` contra PostgreSQL): 9 archivos, 22 pruebas pasando.
- **Estado de módulos y puertos:**
  - `MailService` (Resend para recuperación de contraseña): implementado.
  - `BootstrapAdminService`, `CareersModule`, `UsersModule`, `StorageService`, `DocumentsModule`, `VacanciesModule`: implementados.
  - `ApplicationsModule` (`GET /api/applications/available`, `GET /api/applications/mine`, `POST /api/applications` con 3 PDFs, `GET /api/applications`, `PATCH /api/applications/:id/criteria`, `PATCH /api/applications/:id/status`) con eventos `ApplicationEvent`, bloqueo por selección vigente, orden por promedio descendente y filtro por carrera en servidor: implementado.
  - Frontend: vistas `POSTULARSE A VACANTES`, `HISTORIAL ESTADO POSTULACIONES`, `LISTADO POSTULANTES`, `LISTADO POSTULANTES QUE CUMPLEN CON CRITERIOS DEL PERFIL` y `POSTULANTES APROBADOS` implementadas.
  - Envío SMTP de hojas de vida por admin (Fase 5): pendiente.
