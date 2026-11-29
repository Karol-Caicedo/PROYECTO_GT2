# ADR 0006: OpenAPI/Swagger para la API

- **Estado:** Aceptado
- **Fecha:** 2026-11-29
- **Responsables:** Equipo del Sistema de Gestión de Pasantías

## Contexto

La API necesita documentación viva para frontend, clientes internos y revisiones de contrato.
El equipo quiere describir errores, autenticación, DTOs y endpoints sin depender de la base de
datos durante la generación del artefacto.

## Decisión

- `@nestjs/swagger` 12.1.3 con decoradores explícitos en controladores y DTOs.
- Documentación en `/api/docs` y documento JSON en `/api/docs-json`.
- OpenAPI generado con script `pnpm docs:openapi` a partir de controladores, sin requerir base de
  datos.
- CI ejecuta la generación y falla si `docs/openapi.json` diverge.
- Los errores usan un `ErrorResponseDto` único y mensajes en español.
- Los endpoints protegidos documentan cookie `up_access`, refresh `up_refresh` y cabecera CSRF.

## Alternativas consideradas

- **Plugin CLI de Nest para Swagger:** requiere integración adicional con ESM y los tests actuales,
  por lo que no se adoptó en esta fase.
- **OpenAPI manual:** más control, pero propensa a desalineación con el código.

## Consecuencias

### Positivas

- Contrato explícito y revisable.
- Swagger UI disponible en desarrollo y pruebas.

### Negativas y riesgos

- Los decorators explícitos son más verbosos y deben mantenerse al evolucionar endpoints.
- La generación sin base de datos sigue siendo posible mediante un módulo de pruebas con los
  controladores requeridos.

### Referencias

- `docs/adr/0002-prisma-postgresql.md`
- `docs/adr/0003-mail-and-storage-ports.md`
