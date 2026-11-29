# Reporte de Fase 3 — Dominio v3, Vacantes y Documentos PDF

## Resumen de verificación (Puerta de Calidad)
- `pnpm lint`: verde (0 errores).
- `pnpm typecheck`: verde.
- `pnpm test`: verde (backend: 8 archivos, 25 pruebas; frontend: 9 archivos, 19 pruebas).
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e` (con PostgreSQL): verde (8 archivos, 21 pruebas).
- `pnpm docs:openapi`: sin diff tras regenerar `docs/openapi.json`; pruebas de Swagger pasando.
- Escaneo de secretos: sin secretos reales en archivos rastreados.

## Matriz de trazabilidad

| Requisito | Descripción | Archivo de prueba | Nombre del test |
| --- | --- | --- | --- |
| 3-S1 | `StorageService`: guardado, lectura, eliminación, validación `%PDF-` y bloqueo de path traversal | `apps/backend/src/storage/storage.service.spec.ts` | `guarda, lee y elimina un PDF válido`, `rechaza archivos vacíos o que no sean PDF`, `bloquea path traversal en claves de almacenamiento` |
| 3-V1 | Vacantes: crear, editar y archivar manteniendo visibilidad controlada por rol | `apps/backend/test/vacancies-documents.e2e-spec.ts` | `crea, edita y archiva vacantes manteniendo visibilidad controlada por rol` |
| 3-D1 | Documentos PDF: ver en pestaña nueva (`inline`), descargar (`attachment`) y permisos por propietario y rol | `apps/backend/test/vacancies-documents.e2e-spec.ts` | `sirve documentos PDF inline y como descarga respetando permisos por propietario y rol` |
| 3-UI1 | Vista `VACANTES` en frontend (listar, crear, editar, archivar) | `apps/frontend/src/app/features/admin/vacancies/vacancies-page.spec.ts` | `lista, crea, edita y archiva vacantes` |
