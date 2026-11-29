# Reporte de Fase 5 — Envío de Hojas de Vida por SMTP

## Resumen de verificación (Puerta de Calidad)
- `pnpm lint`: verde (0 errores).
- `pnpm typecheck`: verde.
- `pnpm test`: verde (backend: 10 archivos, 31 pruebas; frontend: 13 archivos, 23 pruebas).
- `pnpm build`: verde.
- `pnpm --filter @up/backend test:e2e` (con PostgreSQL): verde (10 archivos, 24 pruebas).
- `pnpm docs:openapi`: sin diff tras regenerar `docs/openapi.json`; pruebas de Swagger pasando.
- Escaneo de secretos (`git grep -F`): 0 coincidencias de secretos reales en archivos rastreados.

## Matriz de trazabilidad

| Requisito | Descripción | Archivo de prueba | Nombre del test |
| --- | --- | --- | --- |
| 5-C1 | Cifrado AES-256-GCM de credenciales SMTP en reposo y rechazo de clave inválida | `apps/backend/src/admin-mail/crypto.util.spec.ts`, `apps/backend/src/config/validation.spec.ts` | `cifra y descifra credenciales con AES-256-GCM`, `rechaza clave incorrecta o payload manipulado`, `rechaza MAIL_CREDENTIALS_ENCRYPTION_KEY si no decodifica a 32 bytes` |
| 5-S1 | Protección anti-SSRF (IPs privadas/loopback/link-local/metadatos, DNS rebinding, puertos 465/587, `SMTP_ALLOWED_HOSTS`, inyección de encabezados) | `apps/backend/src/admin-mail/ssrf.util.spec.ts`, `apps/backend/test/admin-mail.e2e-spec.ts` | `bloquea direcciones privadas, loopback, link-local y metadatos IPv4/IPv6`, `permite solo puertos 465 y 587 y rechaza inyección de encabezados`, `resuelve DNS, bloquea DNS rebinding a IP privada y respeta SMTP_ALLOWED_HOSTS`, `protege endpoints por rol ADMIN y bloquea SSRF y puertos inseguros` |
| 5-M1 | Conexión SMTP por admin sin exponer contraseña, verificación TLS, envío con adjuntos PDF, auditoría y eliminación de registro + archivos | `apps/backend/test/admin-mail.e2e-spec.ts` | `guarda conexión cifrada sin exponer contraseña, prueba conexión, envía PDFs y elimina registro` |
| 5-UI1 | Vista `ENVIAR HOJAS DE VIDA` con presets, ayuda Gmail/Outlook y eliminación de registro | `apps/frontend/src/app/features/admin/send-resumes/send-resumes-page.spec.ts` | `carga estado de conexión, guarda conexión SMTP y elimina registro de envío` |
