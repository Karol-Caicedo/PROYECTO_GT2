# ADR 0004: Deshabilitación en lugar de borrado físico de usuarios

- **Estado:** Aceptado
- **Fecha:** 2026-11-29
- **Responsables:** Equipo del Sistema de Gestión de Pasantías

## Contexto

El negocio requiere conservar el historial de estudiantes, postulaciones, documentos y
actuaciones. Eliminar físicamente una cuenta privaría la información institucional y rompería la
trazabilidad operativa.

## Decisión

Se reemplaza el borrado físico de usuarios por un ciclo de estado:

- `User.status` con valores `ACTIVE` y `DISABLED`.
- `User.disabledAt` y `User.disabledById` registran el motivo y el actor autoritativo.
- `User.sessionVersion` invalida tokens activos cuando cambia.
- Se revocan refresh tokens y tokens de recuperación activos.
- Se registra un `AuditLog` con actor, objetivo, acción y fecha.

## Alternativas consideradas

- **Borrado lógico:** insuficiente para control de acceso y auditoría.
- **Borrado físico con retención:** viable solo con política dura de retención, fuera de esta fase.

## Consecuencias

### Positivas

- La historia permanece accesible para autoridades autorizadas.
- Los accesos se cierran inmediatamente.
- La auditoría queda centralizada en `AuditLog`.

### Negativas y riesgos

- La tabla crece con cuentas deshabilitadas; se necesita política de retención futura.
- El endpoint operativo es `PATCH /api/users/:id/status`; el CRUD completo queda en fase 2.

### Referencias

- `docs/adr/0005-auth-cookies-csrf.md`
- `docs/adr/0006-openapi-swagger.md`
