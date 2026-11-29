# Reporte de Fase 4 — Postulaciones y Flujo Semáforo

## Resumen de verificación (Puerta de Calidad)
- `pnpm lint`: verde (0 errores).
- `pnpm typecheck`: verde.
- `pnpm test`: verde (backend: 8 archivos, 25 pruebas; frontend: 12 archivos, 22 pruebas).
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e` (con PostgreSQL): verde (9 archivos, 22 pruebas).
- `pnpm docs:openapi`: sin diff tras regenerar `docs/openapi.json`; pruebas de Swagger pasando.
- Escaneo de secretos: sin secretos reales en archivos rastreados.

## Matriz de trazabilidad

| Requisito | Descripción | Archivo de prueba | Nombre del test |
| --- | --- | --- | --- |
| 4-A1 | Postulación con 3 PDFs y promedio, evaluación `cumple_criterio` (Sí/No), estados semáforo (`PENDING`/`APPROVED`/`REJECTED`), transiciones, eventos `ApplicationEvent`, orden por promedio descendente y filtro por carrera en servidor, bloqueo por selección vigente y reversión de aprobado | `apps/backend/test/applications.e2e-spec.ts` | `ejecuta el flujo completo de postulación, 3 PDFs, cumple_criterio, semáforo, eventos, orden/filtro y bloqueo por selección vigente` |
| 4-UI1 | Vista `POSTULARSE A VACANTES` con mensaje exacto de bloqueo por selección vigente | `apps/frontend/src/app/features/student/apply/apply-page.spec.ts` | `muestra el mensaje exacto de bloqueo por selección vigente y deshabilita Participar` |
| 4-UI2 | Vista `HISTORIAL ESTADO POSTULACIONES` con mensajes de no cumple/rechazado, documentos y línea de tiempo | `apps/frontend/src/app/features/student/history/history-page.spec.ts` | `renderiza mensajes de no cumple criterio, rechazado, documentos y línea de tiempo` |
| 4-UI3 | Vistas administrativas de postulantes con evaluación de criterio y filtro por carrera en servidor | `apps/frontend/src/app/features/admin/applications/applications-page.spec.ts` | `evalúa cumple_criterio en vista UNREVIEWED y filtra por carrera en servidor` |
