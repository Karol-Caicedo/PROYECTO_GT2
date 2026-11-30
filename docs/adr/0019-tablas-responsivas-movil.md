# ADR 0019: Estrategia de tablas responsivas en móvil

- **Estado:** Aceptado
- **Fecha:** 2026-11-29
- **Contexto:** Mejora 11 — Rediseño UX/UI del frontend

## Decisión
- **Vistas de estudiante (`apply-page`, `history-page`):** diseño móvil-primero en cuadrícula/tarjetas apilables (`390px`).
- **Tablas densas de administrador (`applications-page`, `users-page`):** contenedor `.up-table-wrap` con desplazamiento horizontal contenido (`overflow-x: auto`, `-webkit-overflow-scrolling: touch`), encabezados fijos (`position: sticky`), columnas numéricas alineadas a la derecha (`font-variant-numeric: tabular-nums`) y objetivos táctiles ≥ 44 px en botones primarios.
