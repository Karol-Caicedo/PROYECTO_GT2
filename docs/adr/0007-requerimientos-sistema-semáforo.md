# ADR 0007: Requerimientos del sistema semáforo

- **Estado:** Aceptado (requisitos funcionales v2)
- **Fecha:** 2026-11-29
- **Responsables:** Equipo del Sistema de Gestión de Pasantías

## Contexto

El prototipo define el recorrido de postulación con un semáforo en el que el estudiante
consulta el estado de sus postulaciones y el administrador gestiona el ciclo de vida de una
vacante.

## Decisión

Se formalizan los requisitos v2 del sistema semáforo:

- **Vistas requeridas:** vista de estudiante para consultar el estado de sus postulaciones y
  vista de administrador para gestionar postulaciones, selección y archivado de vacantes.
- **Application con estados:** el modelo `Application` expone estados `PENDING`, `APPROVED`,
  `REJECTED` y `SELECTED`.
- **ApplicationEvent:** los cambios de estado de una postulación se modelan como eventos para
  permitir notificaciones y flujos futuros sin acoplar la vista al caso de uso.
- **Archivar vacantes:** el cierre de una vacante se modela como archivo o suspensión del ciclo
  de postulaciones activas.
- **Módulo de correo:** se mantiene el puerto de correo para notificaciones de postulaciones
  y selección, con Resend como implementación inicial.
- **Plan de fases 2–5:** el desarrollo se ordena por autenticación y gestión operativa, dominio
  de postulaciones, flujos completos, operaciones y finalmente despliegue.

## Consecuencias

### Positivas

- El semáforo queda alineado con el modelo de dominio y los contratos compartidos.
- Los eventos permiten crecer la notificación sin romper el caso de uso principal.

### Negativas y riesgos

- El requisito v2 no se implementó en la fase actual para evitar avanzar de forma prematura.
- El archivado de vacantes puede requerir nuevas reglas de integridad en fases posteriores.

## Referencias

- `docs/adr/0004-user-disable.md`
- `docs/adr/0005-auth-cookies-csrf.md`
- `docs/adr/0006-openapi-swagger.md`
