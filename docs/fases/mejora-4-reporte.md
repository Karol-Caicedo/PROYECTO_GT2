# Reporte de Mejora M4 — Motivo (Observación) en las Decisiones

## Resumen de verificación (Puerta de Calidad)
- `pnpm lint`: verde (0 errores).
- `pnpm typecheck`: verde.
- `pnpm test`: verde (backend: 12 archivos, 35 pruebas; frontend: 14 archivos, 24 pruebas).
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e` (con PostgreSQL): verde (11 archivos, 25 pruebas).
- `pnpm docs:openapi`: sin diff tras regenerar `docs/openapi.json`; pruebas de Swagger pasando.
- Escaneo de secretos: sin secretos reales en archivos rastreados.

## Matriz de trazabilidad

| Requisito | Descripción | Archivo de prueba | Nombre del test |
| --- | --- | --- | --- |
| M4-1 | Motivo opcional vs. obligatorio según `REQUIRE_REJECTION_REASON` | `apps/backend/src/applications/applications.service.spec.ts` | `permite omitir motivo cuando REQUIRE_REJECTION_REASON=false`, `exige motivo al marcar no cumple o rechazar cuando REQUIRE_REJECTION_REASON=true` |
| M4-2 | Límite de 500 caracteres y visibilidad solo para dueño y administradores | `apps/backend/test/applications.e2e-spec.ts` | `ejecuta el flujo completo de postulación, 3 PDFs, cumple_criterio, semáforo, eventos, orden/filtro y bloqueo por selección vigente` |
| M4-UI1 | Modal de confirmación con observación en administración | `apps/frontend/src/app/features/admin/applications/applications-page.spec.ts` | `evalúa cumple_criterio en vista UNREVIEWED y filtra por carrera en servidor` |
| M4-UI2 | Visualización escapada de "Observación del administrador" sin `innerHTML` en el Historial | `apps/frontend/src/app/features/student/history/history-page.spec.ts` | `renderiza mensajes de no cumple criterio, rechazado, documentos y línea de tiempo` |
