# Reporte Mejora M2: Notificaciones por correo con cola transaccional (Outbox)

## Resumen
Se implementó el patrón Outbox en PostgreSQL (`Notification`) para encolar notificaciones de forma atómica junto con los cambios de estado de las postulaciones (y preparado para invitaciones de usuarios en M3), procesadas en segundo plano mediante `@nestjs/schedule` y `MailService` (Resend) con bloqueo `FOR UPDATE SKIP LOCKED`, reintentos con backoff exponencial y sin exponer datos sensibles (`reason` ni `average`) en el correo.

## Cambios realizados
- **Base de datos y configuración:**
  - `apps/backend/prisma/schema.prisma`: enum `NotificationStatus` (`PENDING`, `PROCESSING`, `SENT`, `FAILED`) y modelo `Notification` con índice `(status, nextAttemptAt)`.
  - `apps/backend/prisma/migrations/20261130010000_m2_notifications_outbox/migration.sql`: migración aditiva.
  - `apps/backend/src/config/configuration.ts`, `validation.ts`, `apps/backend/.env.example`: variable `NOTIFICATIONS_ENABLED` (por defecto `true`).
- **Backend:**
  - `apps/backend/package.json`: agregado `@nestjs/schedule`.
  - `apps/backend/src/mail/mail.service.ts`: método `sendNotificationEmail(...)` reutilizando el cliente Resend y registro seguro en desarrollo/pruebas cuando no hay API key.
  - `apps/backend/src/notifications/notifications.service.ts`: `enqueueApplicationStatusChange`, `enqueueUserInvite`, `renderNotificationContent` (escape HTML, sin `reason` ni `average`) y `processPendingBatch` (`FOR UPDATE SKIP LOCKED`, backoff exponencial hasta `maxAttempts`).
  - `apps/backend/src/notifications/notifications.worker.ts`: tarea programada cada 15s (`@Interval(15_000)`), omitida en `NODE_ENV=test` y protegida contra solapamiento.
  - `apps/backend/src/app.module.ts`, `apps/backend/src/applications/applications.module.ts`, `apps/backend/src/applications/applications.service.ts`: encolado transaccional al cambiar estado en `updateStatus`.

## Puerta de calidad
- `pnpm lint`: verde.
- `pnpm typecheck`: verde.
- `pnpm test`: backend `14 archivos / 40 pruebas`, frontend `14 archivos / 26 pruebas` en verde.
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e`: `13 archivos / 28 pruebas` en verde contra PostgreSQL.
- `pnpm docs:openapi`: sin diff pendiente en `docs/openapi.json`.
- Capturas con Chrome headless: no aplica (M2 no modifica vistas de interfaz).

## Matriz de trazabilidad

| Requisito M2 | Archivo de prueba | Nombre del test |
|---|---|---|
| Contenido de correo sin datos sensibles (`reason`, `average`) y con escape HTML | `apps/backend/src/notifications/notifications.service.spec.ts` | `renderiza notificación de cambio de estado sin exponer motivo ni promedio y escapa HTML` |
| Respeto de `NOTIFICATIONS_ENABLED=false` | `apps/backend/src/notifications/notifications.service.spec.ts` | `no encola ni procesa cuando NOTIFICATIONS_ENABLED=false` |
| Reintentos con backoff exponencial y transición a `SENT` / `FAILED` | `apps/backend/src/notifications/notifications.service.spec.ts` | `marca SENT al enviar y reintenta con backoff hasta FAILED al agotar intentos` |
| Encolado atómico en PostgreSQL al cambiar estado y procesamiento con `MailService` mockeado | `apps/backend/test/notifications-m2.e2e-spec.ts` | `encola notificación atómica al cambiar estado, procesa outbox con MailService mockeado y omite datos sensibles` |
