# ADR 0017: Tipografía self-hosted (`@fontsource/open-sans`)

- **Estado:** Aceptado
- **Fecha:** 2026-11-29
- **Contexto:** Mejora 11 — Rediseño UX/UI del frontend

## Decisión
Mantener `Open Sans` mediante `@fontsource/open-sans` (pesos `400`, `600`, `700`, licencia **SIL Open Font License 1.1**) empaquetada localmente por Vite/Angular dentro de `dist/frontend`.

## Justificación
- Cumple estrictamente la política CSP de `helmet()` sin permitir `font-src` ni `style-src` externos.
- Evita fugas de privacidad hacia CDNs de terceros y garantiza disponibilidad offline/intranet.
