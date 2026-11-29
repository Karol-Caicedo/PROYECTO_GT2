# ADR 0005: Cookies httpOnly, rotación de refresco y CSRF

- **Estado:** Aceptado
- **Fecha:** 2026-11-29
- **Responsables:** Equipo del Sistema de Gestión de Pasantías

## Contexto

La autenticación debe funcionar en el navegador sin exponer tokens en `localStorage`, soportar
rotación de refresco y proteger contra CSRF para endpoints que mutan estado.

## Decisión

- Cookies de sesión: `up_access` (`httpOnly`, path `/api`) y `up_refresh` (`httpOnly`, path
  `/api/auth`).
- Refresh token rotativo almacenado con hash SHA-256 y TTL de 7 días.
- Token CSRF firmado con `CSRF_SECRET`, enviado en cabecera `X-CSRF-Token`.
- La cookie CSRF es legible por el frontend y el token firmado viaja en valor y cabecera.
- Las respuestas de autenticación usan `Cache-Control: no-store`.

## Alternativas consideradas

- **Bearer token en memoria:** evita CSRF, pero no es portable entre pestañas y complicado de
  proteger contra XSS.
- **Sesión server-side:** simplifica revocación, pero añade infraestructura de sesión externa.

## Consecuencias

### Positivas

- Mitiga robo de token por XSS y refresco de sesiones.
- Revocación inmediata por `sessionVersion` y tokens rotados.

### Negativas y riesgos

- La cookie CSRF requiere doble envío y flujo de refresco de token.
- El frontend debe enviar la cabecera CSRF en mutaciones; el guard global la valida.

### Referencias

- `docs/adr/0004-user-disable.md`
- `docs/adr/0006-openapi-swagger.md`
