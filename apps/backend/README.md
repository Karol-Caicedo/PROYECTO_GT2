# Backend — Sistema de Gestión de Pasantías

API NestJS del sistema. La documentación general, la puesta en marcha y los scripts raíz
están en el [`README.md`](../../README.md) del repositorio.

## Comandos propios

```bash
pnpm --filter @up/backend dev
pnpm --filter @up/backend build
pnpm --filter @up/backend test
pnpm --filter @up/backend test:e2e
pnpm --filter @up/backend db:migrate
pnpm --filter @up/backend db:seed
```

## Estructura

- `src/config`: configuración tipada y validación de variables de entorno.
- `src/prisma`: `PrismaService` y módulo global de persistencia.
- `src/health`: endpoint `GET /api/health` con verificación de base de datos.
- `src/common`: filtros y utilidades transversales.
- `prisma`: esquema, migraciones y seed de desarrollo.

La API escucha en `http://localhost:3000/api` por defecto.
