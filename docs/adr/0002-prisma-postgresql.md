# ADR 0002: Prisma con PostgreSQL y migraciones versionadas

- **Estado:** Aceptado
- **Fecha:** 2026-11-28
- **Responsables:** Equipo del Sistema de Gestión de Pasantías

## Contexto

El dominio es relacional: usuarios, estudiantes, empresas, vacantes, postulaciones y
documentos tienen integridad referencial y restricciones que deben cumplirse en la base de
datos. Se necesita tipado fuerte en TypeScript, migraciones reproducibles y una herramienta
que el equipo pueda operar sin infraestructura adicional.

El registro público de Prisma marcaba `8.0.0-rc.36` como `latest` al momento de crear el
proyecto. Para no adoptar una versión candidata se fijó la última estable disponible:
**Prisma 7.10.1**.

## Decisión

- **PostgreSQL 17.6** como motor, con imagen oficial fijada en Docker Compose.
- **Prisma ORM 7.10.1** con el generador `prisma-client`, salida ESM en
  `apps/backend/src/generated/prisma` y `moduleFormat = "esm"`.
- **Driver adapter `@prisma/adapter-pg`** sobre `pg`, requerido por el cliente sin motor
  Rust de Prisma 7.
- **Migraciones versionadas** en `apps/backend/prisma/migrations`; el esquema vive en
  `apps/backend/prisma/schema.prisma` y la configuración del CLI en
  `apps/backend/prisma7.config.ts`.
- **Seed de desarrollo** con `tsx prisma/seed.ts`; crea un administrador, dos estudiantes,
  tres empresas y tres vacantes ficticias.
- El cliente generado **no se versiona** (`.gitignore`). Se regenera con `prisma generate`
  antes de build, typecheck, test y arranque en desarrollo.

## Alternativas consideradas

- **TypeORM:** integración tradicional con NestJS, pero el tipado de consultas y la gestión
  de migraciones ofrecen menos garantías para este dominio.
- **Drizzle:** ligero y cercano a SQL, pero el equipo prioriza el flujo de migraciones y el
  tipado generado de Prisma para esta fase.
- **SQL crudo con un query builder:** máximo control, pero más código repetitivo y mayor
  riesgo de divergencia entre tipos y esquema.
- **Prisma 6:** estable y probado, pero mantiene el cliente con motor Rust y no es la línea
  actual de la herramienta.

## Consecuencias

### Positivas

- Esquema único y tipado generado a partir de la base de datos.
- Migraciones reproducibles y revisables en código.
- Integración directa con NestJS mediante un `PrismaService`.
- El seed permite probar el recorrido completo sin datos reales.

### Negativas y riesgos

- Prisma 7 es ESM-first; el backend se configura como ESM (`"type": "module"`) y usa
  extensiones `.js` en imports relativos.
- El cliente generado debe regenerarse tras cada cambio de esquema. Los scripts raíz lo
  hacen automáticamente en las tareas habituales.
- La conexión se configura en `prisma7.config.ts`, no en `schema.prisma`.
- La regla "un solo seleccionado por vacante" requiere un índice único parcial que Prisma no
  expresa en el esquema; se añadirá en una migración SQL en la fase de dominio.

## Verificación

- `docker compose up -d db` levanta PostgreSQL 17.6 con healthcheck.
- `prisma migrate dev --name init` aplicó la migración inicial.
- `prisma generate` genera el cliente en `src/generated/prisma`.
- `tsx prisma/seed.ts` sembró 1 ADMIN, 2 STUDENT, 3 empresas y 3 vacantes.
