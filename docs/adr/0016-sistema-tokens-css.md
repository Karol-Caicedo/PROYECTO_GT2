# ADR 0016: Sistema de tokens CSS y restricción de colores literales

- **Estado:** Aceptado
- **Fecha:** 2026-11-29
- **Contexto:** Mejora 11 — Rediseño UX/UI del frontend

## Decisión
1. Centralizar toda la identidad visual en `apps/frontend/src/styles/_tokens.scss` mediante variables CSS (`--up-*`): paleta institucional intacta (`#026D9E`, `#0E9861`, `#F7D13E`, `#FFFFFF`, `#000000`), neutros con matiz azulado, escala de espaciado en múltiplos de `4px`, radios, sombras, tipografía `rem`, `z-index` y transiciones (`150ms`–`220ms`).
2. Sistematizar clases primitivas reutilizables en `apps/frontend/src/styles/_primitives.scss` (`.up-btn`, `.up-field`, `.up-table-wrap`, `.up-table`, `.up-alert`, `.up-skip-link`).
3. Dejar los tokens preparados para redefinición en `[data-theme='dark']` sin activar modo oscuro en esta fase.
4. Imponer mediante prueba automatizada (`src/styles/tokens-guard.spec.ts`) que ninguna hoja `.scss` de `src/app/` contenga colores hexadecimales literales.
