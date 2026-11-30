# ADR 0012: Postulación restringida por carrera del estudiante

- **Estado:** Aceptado (reemplaza la regla v2 de visibilidad global de vacantes)
- **Fecha:** 2026-11-29
- **Contexto:** Mejora 10 — Alcance por carrera

## Contexto
En versiones previas, toda vacante carecía de `careerId` y cualquier estudiante activo podía ver y postular a cualquier vacante publicada. Al introducir alcance por carrera, cada vacante pertenece a una carrera específica.

## Decisión
1. Agregar `careerId` (FK obligatoria a `Career`, indexada) en `Vacancy`.
2. Backfill explícito de vacantes heredadas sin carrera hacia `Carrera de ejemplo A` durante la migración M10.
3. Restringir `GET /api/applications/available` y `GET /api/vacancies` para que un `STUDENT` únicamente liste vacantes de su propia carrera.
4. Validar en el servidor al crear una postulación (`POST /api/applications`) que `vacancy.careerId === student.careerId`; en caso contrario responder `409 Conflict` sin crear registro.
5. Prohibir mover una vacante de carrera en `PATCH /api/vacancies/:id` una vez creada.

## Consecuencias
- Evita postulaciones cruzadas entre carreras y garantiza coherencia entre vacantes, postulaciones, estadísticas y cupos por carrera.
