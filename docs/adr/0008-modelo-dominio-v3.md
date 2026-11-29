# ADR 0008: Modelo de dominio v3 (Sistema Semáforo y Envío SMTP)

- **Estado:** Aceptado (requisitos funcionales v3; reemplaza al ADR 0007 en lo que contradiga)
- **Fecha:** 2026-11-29
- **Responsables:** Equipo del Sistema de Gestión de Pasantías

## Contexto

Los requisitos v3 ("requerimientos del sistema semáforo") simplifican la gestión de vacantes, unifican las vistas del estudiante en dos pantallas (`POSTULARSE A VACANTES` e `HISTORIAL ESTADO POSTULACIONES`), eliminan la vista administrativa de rechazados y el campo `tutorName`, y reemplazan el envío de hojas de vida por una conexión SMTP propia del administrador.

## Decisión

1. **Vacancy:**
   - Campos principales: `companyName` (nombre de la empresa) y `description` (descripción del perfil).
   - Archivado lógico mediante `isArchived` y `archivedAt` (equivale a "eliminar" en la interfaz); el historial de postulaciones conserva el nombre de la empresa.

2. **Application y ApplicationEvent:**
   - Una sola entidad `Application` vinculada a `Student` y `Vacancy` (`@@unique([studentId, vacancyId])`), con `average` por postulación.
   - Evaluación inicial de criterio (`CriteriaStatus`: `UNREVIEWED`, `MET`, `NOT_MET`).
   - Estado semáforo (`ApplicationStatus`: `PENDING`, `APPROVED`, `REJECTED`). Se elimina `tutorName` del modelo v2.
   - Transiciones permitidas: `PENDING -> APPROVED | REJECTED`, `APPROVED -> PENDING | REJECTED`; `REJECTED` es terminal.
   - Una vacante con `NOT_MET` o `REJECTED` no se vuelve a ofrecer al mismo estudiante.
   - Cada cambio genera un `ApplicationEvent` con marca de tiempo (`createdAt`).

3. **Documentos por postulación (`Document`):**
   - Cada postulación adjunta 3 PDFs (`DocumentType`: `EXTENDED_TRANSCRIPT`, `CURRENT_SCHEDULE`, `RESUME`), almacenados en disco privado mediante `StorageService`.

4. **Supuesto pendiente de confirmar:**
   - Se mantiene la acción de revertir una postulación aprobada (`APPROVED -> PENDING` o `APPROVED -> REJECTED`) porque permite levantar el bloqueo de selección vigente cuando una empresa o estudiante desiste antes de iniciar la pasantía.

5. **Envío SMTP por administrador (`SmtpConnection` y `OutgoingEmail`):**
   - Cada administrador configura su propia conexión SMTP (preajustes Gmail, Outlook/Microsoft 365 o SMTP personalizado) con contraseña cifrada en reposo mediante AES-256-GCM.
   - OAuth2 de Google y Microsoft queda como mejora futura.
   - Excepción al principio de no borrado físico: la acción "eliminar registro" en `OutgoingEmail` elimina la fila y los adjuntos temporales del almacenamiento sin afectar el correo ya entregado.

## Referencias

- `docs/adr/0003-mail-and-storage-ports.md`
- `docs/adr/0004-user-disable.md`
- `docs/adr/0007-requerimientos-sistema-semáforo.md`
