# Reporte Mejora M8: Documentación operativa de pre-producción

## Resumen
Se documentó la estrategia de almacenamiento de documentos en producción mediante el ADR 0009 y la lista de verificación operativa de pre-producción (`docs/operacion/pre-produccion.md`), sin introducir cambios de código ni nuevas dependencias.

## Cambios realizados
- `docs/adr/0009-estrategia-almacenamiento-produccion.md`: decisión arquitectónica sobre `StorageService` con volumen persistente en Railway (`/app/storage`) y ruta de evolución hacia Object Storage compatible con S3.
- `docs/operacion/pre-produccion.md`: checklist completo de variables de entorno, migraciones y respaldos PostgreSQL, volumen persistente, verificación DNS/Resend, Outbox y smoke test post-despliegue.
- `docs/CONTEXTO.md`: cierre de las 8 mejoras (M1–M8).

## Puerta de calidad
- `pnpm lint`: verde.
- `pnpm typecheck`: verde.
- `pnpm test`: backend `17 archivos / 48 pruebas`, frontend `15 archivos / 29 pruebas` en verde.
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e`: `16 archivos / 31 pruebas` en verde contra PostgreSQL.
- `pnpm docs:openapi`: sin diff pendiente en `docs/openapi.json`.

## Matriz de trazabilidad

| Requisito M8 | Evidencia / Verificación | Ubicación |
|---|---|---|
| ADR de estrategia de almacenamiento en producción | Documento aceptado con contexto, decisión y consecuencias | `docs/adr/0009-estrategia-almacenamiento-produccion.md` |
| Checklist operativo de pre-producción (variables, PostgreSQL, volumen, Resend, smoke test) | Documento completo y consistente con `configuration.ts` / `validation.ts` | `docs/operacion/pre-produccion.md` |
| Sin regresión en suite completa tras cierre documental | Puerta completa ejecutada en M8 | `pnpm lint && pnpm typecheck && pnpm test && pnpm build` + `test:e2e` |
