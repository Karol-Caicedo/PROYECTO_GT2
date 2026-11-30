# ADR 0013: Política anti-IDOR con respuesta `404` uniforme

- **Estado:** Aceptado
- **Fecha:** 2026-11-29
- **Contexto:** Mejora 10 — Alcance por carrera

## Contexto
Cuando un `CAREER_ADMIN` o un `STUDENT` solicita un recurso por ID (`vacancies`, `applications`, `documents`, `users`) que pertenece a otra carrera o a otro estudiante, devolver `403 Forbidden` revelaría la existencia del identificador (enumeración/IDOR).

## Decisión
1. Todo acceso por identificador fuera del alcance del actor en `ScopeService` (`assertCareerInScope`, `assertVacancyInScope`, `assertApplicationInScope`, consultas filtradas con `findFirst`) devuelve `404 NotFoundException` con el mensaje fijo `'Recurso no encontrado.'`.
2. El cuerpo y código HTTP de respuesta son idénticos tanto para recursos inexistentes como para recursos fuera de alcance.
3. Los endpoints de descarga y visualización de PDFs (`GET /api/documents/:id` y `?download=true`) aplican la misma validación de alcance antes de leer del almacenamiento.
4. Las acciones administrativas exclusivas de `SUPER_ADMIN` (como `PATCH /api/users/:id/scopes`, `PATCH /api/users/:id/role`, importación M9 y configuración SMTP) responden `403 Forbidden` a `CAREER_ADMIN` y `STUDENT` porque la restricción es sobre la capacidad del rol, no sobre la existencia de un recurso.

## Consecuencias
- Se elimina la enumeración de IDs entre carreras manteniendo mensajes claros y consistentes para el usuario.
