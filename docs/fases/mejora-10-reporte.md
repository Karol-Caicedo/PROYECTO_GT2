# Reporte Mejora 10: Alcance por carrera (`SUPER_ADMIN` y `CAREER_ADMIN`)

- **Rama:** `main`
- **Tag de respaldo previo:** `respaldo-pre-mejora-10`
- **Tag de cierre:** `mejora-10-ok`
- **Fecha:** 2026-11-29

## 1. Resumen de cambios
- **Modelo y migración (`20261130040000_m10_career_scope_roles`):**
  - Roles `Role`: `ADMIN` migrado a `SUPER_ADMIN`, agregado `CAREER_ADMIN`, conservado `STUDENT`.
  - Nueva tabla `AdminCareerScope` (`userId`, `careerId`, `createdAt`, `createdBy`) con clave única `(userId, careerId)` e índices por `userId` y `careerId`.
  - `Vacancy.careerId` obligatorio e indexado (backfill explícito de vacantes heredadas a `Carrera de ejemplo A`).
  - `careerId` y `metadata` agregados en `ApplicationEvent`, `Notification` y `AuditLog`; nuevas acciones `CAREER_SCOPE_CHANGED`, `ROLE_CHANGED`, `STUDENT_CAREER_CHANGED`.
- **Autorización centralizada (`ScopeService`, `RolesGuard`, `@RequireScope`):**
  - Denegar por defecto en `RolesGuard` si una ruta omite `@Public()`, `@RequireScope(...)` y `@Roles(...)`.
  - Aislamiento por carrera centralizado en `ScopeService` para `vacancies`, `applications`, `documents`, `users`, `admin-stats`, `careers` y `catalog`.
  - Política anti-IDOR uniforme (`404 Recurso no encontrado.`) para recursos fuera de alcance.
  - Endpoints `PATCH /api/users/:id/scopes` y `PATCH /api/users/:id/role` exclusivos de `SUPER_ADMIN` con invalidación inmediata de sesiones (`sessionVersion++` + revocación de `RefreshToken`), salvaguarda del último `SUPER_ADMIN` activo y bloqueo de auto-escalamiento/auto-degradación.
- **Frontend Angular:**
  - `AppShell` muestra el resumen del alcance del usuario (`Todas las carreras` / carreras asignadas / `Sin carreras asignadas`) y soporta `isAdminRole(role)`.
  - `VacanciesPage` agrega selector/filtro de carrera, preselección y bloqueo automático para `CAREER_ADMIN` de una sola carrera, bloqueo de cambio de carrera al editar e indicador `"Estás viendo: ..."`.
  - `UsersPage` restringe creación/edición de administradores, asignación de alcances (`AdminCareerScope`), cambio de carrera de estudiantes e importación/mutación del catálogo M9 únicamente a `SUPER_ADMIN` (`CatalogTab` en modo solo lectura para `CAREER_ADMIN`).
- **ADRs creados:** `0011` a `0015` en `docs/adr/`.

## 2. Matriz de trazabilidad

| Requisito M10 | Archivo de prueba | Nombre del test |
|---|---|---|
| Denegar por defecto si una ruta carece de `@Public()` o `@RequireScope()`/`@Roles()` | `apps/backend/test/scope-architecture.e2e-spec.ts` | `todo endpoint HTTP declara @Public() o @RequireScope() + @Roles() (denegar por defecto)` |
| Acceso anónimo bloqueado (`401`) en endpoints protegidos | `apps/backend/test/authz-matrix-m10.e2e-spec.ts` | `bloquea acceso anónimo (401) en rutas protegidas` |
| Estudiante solo ve vacantes de su carrera y recibe `409` al postular a otra carrera (`403` en rutas admin) | `apps/backend/test/authz-matrix-m10.e2e-spec.ts` | `aisla al estudiante por carrera (vacantes filtradas, 409 postular otra carrera, 403 admin)` |
| Aislamiento `CAREER_ADMIN` A, paridad `404` anti-IDOR, rechazo de mutaciones `SUPER_ADMIN_ONLY` (`403`) y catálogo M9 solo lectura | `apps/backend/test/authz-matrix-m10.e2e-spec.ts` | `impone aislamiento estricto para CAREER_ADMIN A y paridad 404 anti-IDOR` |
| Aislamiento de PDFs (`view`/`download`) y postulaciones entre carreras + manejo de parámetro `careerId` hostil | `apps/backend/test/authz-matrix-m10.e2e-spec.ts` | `aisla a CAREER_ADMIN B en documentos PDF y postulaciones de carrera A (404)` |
| `CAREER_ADMIN` multi-carrera (`A+B`) y `CAREER_ADMIN` sin carreras asignadas (listados vacíos) | `apps/backend/test/authz-matrix-m10.e2e-spec.ts` | `soporta CAREER_ADMIN multi-carrera (A+B) y CAREER_ADMIN sin carreras (vacío)` |
| Invalidación inmediata de sesiones (`sessionVersion++`) al cambiar scopes/rol, auditoría `CAREER_SCOPE_CHANGED` y bloqueo de auto-cambio | `apps/backend/test/authz-matrix-m10.e2e-spec.ts` | `invalida sesiones inmediatamente al cambiar scopes/rol y protege último SUPER_ADMIN` |
| Uso de índices en `Vacancy(careerId)` y `AdminCareerScope(careerId)` | `apps/backend/test/authz-matrix-m10.e2e-spec.ts` | `verifica con EXPLAIN uso de índice en Vacancy(careerId) y AdminCareerScope(careerId)` |
| `CAREER_ADMIN` rechazado en importación CSV M3 para rol no estudiante o carrera ajena | `apps/backend/test/authz-matrix-m10.e2e-spec.ts` | `CAREER_ADMIN no puede importar CSV con rol distinto a STUDENT o carrera ajena (M3)` |
| Bootstrap inicial crea `SUPER_ADMIN` y salvaguarda último `SUPER_ADMIN` activo (concurrencia `SELECT FOR UPDATE`) | `apps/backend/test/bootstrap.e2e-spec.ts`, `apps/backend/test/users-concurrency.e2e-spec.ts` | `crea el administrador inicial una sola vez...`, `impide dejar cero administradores activos ante dos peticiones HTTP simultáneas` |
| Guards de rutas frontend para `SUPER_ADMIN` y `CAREER_ADMIN` | `apps/frontend/src/app/core/auth/role.guard.spec.ts` | `permite el acceso cuando el rol coincide y redirige cuando no coincide` |
| UI `VacanciesPage` preselecciona y bloquea carrera para `CAREER_ADMIN` de una carrera y muestra alcance | `apps/frontend/src/app/features/admin/vacancies/vacancies-page.spec.ts` | `preselecciona y bloquea carrera cuando es CAREER_ADMIN de una sola carrera` |
| OpenAPI válido y sincronizado con roles y nuevos endpoints (`/scopes`, `/role`) | `apps/backend/test/swagger.e2e-spec.ts` | `publica un OpenAPI válido y documentado` |

## 3. Verificaciones ejecutadas
- `pnpm lint`: 0 errores.
- `pnpm typecheck`: 0 errores (`@up/shared`, `@up/backend`, `@up/frontend`).
- `pnpm test`:
  - Backend unitarias (`vitest run`): 18 archivos, 52 pruebas pasando.
  - Frontend unitarias (`ng test --watch=false`): 16 archivos, 31 pruebas pasando.
- `pnpm build`: exitoso en todos los paquetes.
- `pnpm --filter @up/backend test:e2e`: 19 archivos, 41 pruebas pasando contra PostgreSQL.
- `pnpm docs:openapi`: `docs/openapi.json` actualizado y validado.
- Escaneo de secretos contra `.env`: `SECRET_SCAN_OK`.
