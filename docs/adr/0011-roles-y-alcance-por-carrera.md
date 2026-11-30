# ADR 0011: Roles y alcance por carrera (`SUPER_ADMIN`, `CAREER_ADMIN`, `STUDENT`)

- **Estado:** Aceptado
- **Fecha:** 2026-11-29
- **Contexto:** Mejora 10 — Alcance por carrera

## Contexto
El MVP operaba con un único rol administrativo global (`ADMIN`), lo que permitía a cualquier administrador ver, crear, modificar y publicar sobre todas las carreras del sistema. Para escalar a múltiples facultades o programas académicos se requiere aislar la operación por carrera manteniendo administradores generales.

## Decisión
1. Reemplazar el rol `ADMIN` por dos roles administrativos explícitos: `SUPER_ADMIN` (acceso global) y `CAREER_ADMIN` (acceso restringido a sus carreras asignadas), manteniendo `STUDENT`.
2. Migrar los registros existentes con rol `ADMIN` a `SUPER_ADMIN` de forma aditiva sin pérdida de acceso.
3. Introducir la tabla `AdminCareerScope` (`userId`, `careerId`, `createdAt`, `createdBy`) con clave única `(userId, careerId)` e índices por `userId` y `careerId`.
4. Centralizar toda evaluación de autorización y alcance en `ScopeService` (`apps/backend/src/common/auth/scope.service.ts`), imponiendo denegación por defecto mediante `RolesGuard` + `@RequireScope(...)`.
5. Invalidar sesiones (`sessionVersion++` y revocación de `RefreshToken`) inmediatamente cuando un `SUPER_ADMIN` modifica el rol o el alcance de carreras de un usuario, protegiendo al último `SUPER_ADMIN` activo y bloqueando auto-escalamiento o auto-degradación.

## Consecuencias
- Un `CAREER_ADMIN` sin carreras asignadas no ve ningún recurso operativo (aislamiento seguro por defecto).
- La UI solo refleja lo permitido por el servidor; toda frontera de seguridad se valida en el backend.
