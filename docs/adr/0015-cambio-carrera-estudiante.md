# ADR 0015: Cambio de carrera de un estudiante

- **Estado:** Aceptado
- **Fecha:** 2026-11-29
- **Contexto:** Mejora 10 — Alcance por carrera

## Contexto
Un estudiante puede haber sido registrado inicialmente en una carrera equivocada o solicitar traslado académico, lo que afecta qué vacantes puede ver y qué administradores de carrera tienen visibilidad sobre su perfil.

## Decisión
1. Solo `SUPER_ADMIN` puede modificar el `careerId` de un estudiante mediante `PATCH /api/users/:id`. Un `CAREER_ADMIN` no puede cambiar la carrera de un estudiante (ni moverlo fuera ni dentro de su alcance).
2. Al cambiar la carrera de un estudiante:
   - Se actualiza `Student.careerId` dentro de una transacción.
   - Se incrementa `sessionVersion` y se revocan sus `RefreshToken` activos para que su próxima sesión refleje la nueva carrera.
   - Se registra en `AuditLog` la acción `STUDENT_CAREER_CHANGED` con `careerId` nuevo y `metadata` (`{ previousCareerId, newCareerId }`) sin PII.
3. Las postulaciones históricas del estudiante permanecen asociadas a su vacante original (y por tanto visibles al administrador de la carrera de esa vacante), garantizando integridad histórica y auditoría.

## Consecuencias
- Evita que un `CAREER_ADMIN` capture o expulse estudiantes entre carreras sin autorización general, y preserva el historial de postulaciones ya emitidas.
