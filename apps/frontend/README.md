# Frontend — Sistema de Gestión de Pasantías

Interfaz Angular standalone del sistema. La documentación general, la puesta en marcha y los
scripts raíz están en el [`README.md`](../../README.md) del repositorio.

## Comandos propios

```bash
pnpm --filter @up/frontend dev
pnpm --filter @up/frontend build
pnpm --filter @up/frontend test
pnpm --filter @up/frontend lint
pnpm --filter @up/frontend typecheck
```

## Configuración

`scripts/generate-env.mjs` genera `src/environments/environment.ts` a partir de `API_URL`.
El valor por defecto es `http://localhost:3000/api`. Copia `.env.example` como `.env` para
sobrescribirlo en desarrollo.

## Estructura

- `src/app/core`: autenticación, interceptores y guards (fase 1).
- `src/app/shared`: componentes y utilidades de UI.
- `src/app/features`: features con carga diferida (`home` en fase 0; `auth`, `student` y
  `admin` en fases posteriores).
- `public/images`: assets institucionales copiados desde el prototipo de referencia.

La paleta y los tokens de diseño están definidos como variables CSS en `src/styles.scss`.
