# Decisiones de arquitectura (ADR)

Registro de decisiones significativas del Sistema de Gestión de Pasantías. Cada ADR incluye
contexto, decisión, alternativas y consecuencias.

| ADR | Título | Estado |
| --- | --- | --- |
| [0001](0001-monorepo-architecture.md) | Arquitectura del monorepo | Aceptado |
| [0002](0002-prisma-postgresql.md) | Prisma con PostgreSQL y migraciones versionadas | Aceptado |
| [0003](0003-mail-and-storage-ports.md) | Puertos para correo y almacenamiento de documentos | Aceptado |
| [0004](0004-user-disable.md) | Deshabilitación en lugar de borrado físico de usuarios | Aceptado |
| [0005](0005-auth-cookies-csrf.md) | Cookies httpOnly, rotación de refresco y CSRF | Aceptado |
| [0006](0006-openapi-swagger.md) | OpenAPI/Swagger para la API | Aceptado |
| [0007](0007-requerimientos-sistema-semáforo.md) | Requerimientos del sistema semáforo | Aceptado (requisitos funcionales v2) |

## Convención

- Un archivo por decisión, numerado secuencialmente.
- Estado posible: propuesto, aceptado, reemplazado, obsoleto.
- Si una decisión cambia, se crea un nuevo ADR y se enlaza el anterior.
