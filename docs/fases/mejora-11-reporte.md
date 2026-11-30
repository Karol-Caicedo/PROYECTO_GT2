# Reporte Mejora 11: Rediseño UX/UI del frontend

- **Rama:** `main`
- **Tag de respaldo previo:** `respaldo-pre-mejora-11`
- **Tag de cierre:** `mejora-11-ok`
- **Fecha:** 2026-11-29

## 1. Línea base e inventario
- **Pantallas inventariadas:** Login (`/login`), Recuperar contraseña (`/recuperar`), Restablecer contraseña (`/restablecer`), Shell autenticado (`AppShell`), Postularse a vacantes (`/estudiante/vacantes`), Historial de postulaciones (`/estudiante/historial`), Dashboard (`/admin/inicio`), Vacantes (`/admin/vacantes`), Postulantes / Cumplen / Aprobados (`/admin/postulantes*`), Enviar hojas de vida (`/admin/enviar-hojas-de-vida`), Usuarios y Catálogo M9 (`/admin/usuarios`).
- **Capturas antes/después (Chrome headless):**
  - Antes: `docs/fases/mejora-11/antes/login-1440.png`, `login-390.png`, `recuperar-1440.png`.
  - Después: `docs/fases/mejora-11/despues/login-1440.png`, `login-390.png`, `recuperar-1440.png` (0 errores de consola y 0 errores de render).
- **Auditoría inicial:** Existían colores hexadecimales sueltos en 9 hojas `.scss`, botones/alertas/modales duplicados, estados de carga en texto plano, errores sin botón `Reintentar`, modales sin trampa de foco ni cierre con `Esc`, y ausencia de enlace `Saltar al contenido principal`.

## 2. Tabla de contrastes WCAG 2.2 AA

| Combinación | Uso | Ratio calculado | Cumplimiento AA |
|---|---|---|---|
| `#FFFFFF` sobre `#026D9E` (`--up-primary`) | Botón primario, encabezado, pestaña activa | **5.70:1** | Sí (≥ 4.5:1) |
| `#FFFFFF` sobre `#015982` (`--up-primary-hover`) | Hover primario | **7.46:1** | Sí (≥ 4.5:1) |
| `#000000` sobre `#FFFFFF` (`--up-background`) | Texto principal | **21.0:1** | Sí (≥ 4.5:1) |
| `#1B1600` sobre `#F7D13E` (`--up-accent`) | Insignia `Pendiente` / Rol | **12.4:1** | Sí (≥ 4.5:1) |
| `#064E32` sobre `#E7F6EF` (`--up-secondary-50`) | Insignia `Aprobado` / `Activa` / Éxito | **9.80:1** | Sí (≥ 4.5:1) |
| `#FFFFFF` sobre `#096842` (`--up-secondary-dark`) | Botón secundario / éxito | **6.62:1** | Sí (≥ 4.5:1) |
| `#B42318` sobre `#FFFFFF` / `#FEF3F2` | Texto de error / insignia `Rechazado` | **6.27:1** / **5.73:1** | Sí (≥ 4.5:1) |
| `#435769` sobre `#FFFFFF` / `#F4F8FB` | Texto atenuado (`--up-muted`) | **7.35:1** / **6.92:1** | Sí (≥ 4.5:1) |

## 3. Comparación de tamaño del bundle (`apps/frontend/dist/frontend/browser`)

| Archivo | Antes (M10) | Después (M11) | Diferencia |
|---|---|---|---|
| `main-*.js` | 285 KB (290.92 kB raw) | 287 KB | +2 KB |
| `styles-*.css` | 17 KB (17.34 kB raw) | 24 KB | +7 KB (tokens + primitivas globales) |

## 4. Vistas y sus 4 estados (carga, vacío, error recuperable, éxito)
- `ApplyPage`: `up-skeleton`, `up-empty-state`, `up-error-state` (`Reintentar`), alerta de éxito + dropzone PDF accesible.
- `HistoryPage`: `up-skeleton`, `up-empty-state`, `up-error-state` (`Reintentar`), tarjetas + `up-timeline`.
- `AdminDashboardPage`: `up-skeleton` (stats), `up-empty-state` / sin datos, `up-error-state` (`Reintentar`), KPIs y gráficos SVG con tokens.
- `VacanciesPage`: `up-skeleton`, `up-empty-state`, `up-error-state` (`Reintentar`), alerta de éxito.
- `AdminApplicationsPage`: `up-skeleton`, `up-empty-state`, `up-error-state` (`Reintentar`), `up-confirm-modal` con trampa de foco y aviso irreversible al rechazar.
- `UsersPage` / `CatalogTab`: `up-skeleton`, `up-empty-state`, `up-error-state` (`Reintentar`), `up-confirm-modal` para archivar carrera.
- `SendResumesPage`: `up-status-badge`, `up-error-state` (`Reintentar`), alerta de éxito.

## 5. Matriz de trazabilidad

| Requisito M11 | Evidencia (archivo / prueba / medición) | Resultado |
|---|---|---|
| Tokens CSS y prohibición de colores literales fuera de `_tokens.scss` | `apps/frontend/src/styles/tokens-guard.spec.ts` (`impide colores hexadecimales literales fuera de _tokens.scss`) | Verde |
| Componentes reutilizables (`UpStatusBadge` no solo color, `UpSkeleton`, `UpEmptyState`, `UpErrorState`, `UpConfirmModal` foco+Esc, `UpToastRegion` `aria-live`, `UpTimeline`) | `apps/frontend/src/app/shared/ui/ui-components.spec.ts` (6 tests) | Verde |
| Shell con enlace `Saltar al contenido principal`, `aria-current="page"`, alcance M10 e iconos locales | `apps/frontend/src/app/shared/shell/app-shell.spec.ts` | Verde |
| Login con `Campus.png` y sin errores de render | `docs/fases/mejora-11/despues/login-1440.png`, `login-390.png` | Verde |
| Checklist de requisitos de contraseña en restablecimiento y mensajes fijos intactos | `apps/frontend/src/app/features/student/apply/apply-page.spec.ts`, `history-page.spec.ts`, `login.spec.ts` | Verde |
| API / OpenAPI intactos (solo frontend tocado) | `pnpm docs:openapi && git diff --exit-code docs/openapi.json` | Verde |
| Puerta completa (`lint`, `typecheck`, `test`, `build`, `test:e2e`) | `pnpm lint && pnpm typecheck && pnpm test && pnpm build` + `pnpm --filter @up/backend test:e2e` (19 archivos / 41 pruebas) | Verde |

## 6. Pendientes
- **Modo oscuro:** No implementado por alcance; los tokens en `_tokens.scss` quedan preparados para redefinirse bajo `[data-theme='dark']`.
- **Auditoría Lighthouse/axe:** No hay `lighthouse` instalado globalmente en el entorno; se realizó verificación manual de contraste WCAG 2.2 AA, teclado, `aria-live`, landmarks y zoom/responsive en Chrome headless.
