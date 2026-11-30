# ADR 0014: Evaluación de Row-Level Security (RLS) en PostgreSQL

- **Estado:** Aceptado (diferido; aislamiento centralizado en capa de aplicación)
- **Fecha:** 2026-11-29
- **Contexto:** Mejora 10 — Alcance por carrera

## Contexto
Se evaluó si habilitar Row-Level Security (RLS) en PostgreSQL mediante variables de sesión (`SET LOCAL app.career_ids`) o imponer el aislamiento centralizado en la capa de aplicación NestJS/Prisma.

## Decisión
Mantener el aislamiento centralizado en `ScopeService` dentro del backend NestJS/Prisma y **no** activar RLS por sesión en esta etapa, por las siguientes razones:
1. Prisma utiliza un pool de conexiones compartido donde `SET LOCAL` exige envolver cada lectura y escritura en transacciones explícitas, agregando latencia y complejidad operativa para un beneficio marginal mientras toda conexión pase por una única API NestJS.
2. Las consultas SQL nativas (`AdminStatsService`) ya consumen los fragmentos parametrizados de `ScopeService.sqlCareerFilter(...)`, evitando interpolación manual.
3. La arquitectura cuenta con prueba de arquitectura (`scope-architecture.e2e-spec.ts`) que falla si cualquier endpoint omite `@Public()` o `@RequireScope()`/`@Roles()`, y matriz de autorización (`authz-matrix-m10.e2e-spec.ts`) que verifica los 7 estados de actor.

## Consecuencias
- Si en el futuro se conectan clientes SQL directos o herramientas BI externas a PostgreSQL, deberá habilitarse RLS usando el mismo modelo `AdminCareerScope` y `Vacancy.careerId` ya indexados.
