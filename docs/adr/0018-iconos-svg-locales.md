# ADR 0018: Conjunto único de iconos SVG locales (`up-icon`)

- **Estado:** Aceptado
- **Fecha:** 2026-11-29
- **Contexto:** Mejora 11 — Rediseño UX/UI del frontend

## Decisión
Centralizar los iconos de interfaz en el componente `UpIcon` (`apps/frontend/src/app/shared/ui/icon.ts`) usando SVG en línea locales con `aria-hidden="true"`, sin añadir librerías externas ni fuentes de iconos.

## Consecuencias
- Tamaño mínimo de bundle (sin dependencias nuevas).
- Toda insignia o botón con icono mantiene etiqueta textual visible o `aria-label` explícito.
