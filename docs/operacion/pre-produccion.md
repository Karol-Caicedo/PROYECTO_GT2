# Lista de verificación de pre-producción

Este documento resume los pasos obligatorios antes de habilitar el Sistema de Gestión de Pasantías en producción (Railway / PostgreSQL).

## 1. Variables de entorno obligatorias
Verificar en el panel del servicio backend (nunca versionar valores reales en Git):

| Variable | Requisito en producción |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | URI PostgreSQL con SSL si aplica |
| `PORT` | Puerto asignado por Railway (ej. `3000`) |
| `APP_TIMEZONE` | `America/Bogota` (o zona horaria institucional) |
| `CORS_ORIGIN` | Dominio(s) exacto(s) del frontend separados por coma |
| `FRONTEND_URL` | URL pública del frontend (ej. `https://proyecto-gt2.pradov.xyz`) |
| `ALLOWED_EMAIL_DOMAINS` | Dominios institucionales permitidos (sin dominios de prueba) |
| `JWT_ACCESS_SECRET` | Secreto aleatorio >= 32 caracteres (distinto al de refresh) |
| `JWT_REFRESH_SECRET` | Secreto aleatorio >= 32 caracteres (distinto al de access) |
| `CSRF_SECRET` | Secreto aleatorio >= 32 caracteres |
| `MAIL_CREDENTIALS_ENCRYPTION_KEY` | Clave AES-256 en Base64 de exactamente 32 bytes |
| `RESEND_API_KEY` | API key activa de Resend con dominio remitente verificado |
| `MAIL_FROM` | Remitente con dominio verificado en Resend |
| `NOTIFICATIONS_ENABLED` | `true` (cola Outbox M2) |
| `INVITE_TOKEN_TTL_HOURS` | `72` (vigencia de invitaciones CSV M3) |
| `REQUIRE_REJECTION_REASON` | `true` o `false` según política de coordinación |
| `STORAGE_DIR` | Ruta montada en volumen persistente (ej. `/app/storage`) |
| `SWAGGER_ENABLED` | `false` en producción pública |

## 2. Base de datos y migraciones
- Ejecutar `pnpm --filter @up/backend db:migrate:deploy` en el arranque/release antes de iniciar el servidor HTTP.
- Confirmar que existen respaldos automáticos diarios de PostgreSQL y probar restauración en un entorno aislado.
- Verificar que `ADMIN_BOOTSTRAP_RESET=false` (o no definida) tras la creación inicial del administrador.

## 3. Almacenamiento de documentos (PDF)
- Confirmar que el volumen persistente está montado en `STORAGE_DIR` (ver [ADR 0009](../adr/0009-estrategia-almacenamiento-produccion.md)).
- Validar que el usuario del contenedor tiene permisos de lectura/escritura sobre `STORAGE_DIR`.

## 4. Correo transaccional y worker Outbox
- Verificar registros SPF, DKIM y DMARC del dominio en Resend antes de habilitar `NOTIFICATIONS_ENABLED=true`.
- Confirmar que no existen filas estancadas en `Notification` con `status = 'FAILED'`.

## 5. Verificación posterior al despliegue (Smoke Test)
1. `GET /api/health` responde `200 OK` con conexión a PostgreSQL saludable.
2. Inicio de sesión `ADMIN` redirige a `/admin/inicio` y carga `GET /api/admin/stats`.
3. Creación de vacante con fecha de cierre/cupos, postulación de estudiante de prueba con 3 PDFs y descarga de un PDF desde el panel.
4. Exportación CSV/XLSX desde `/admin/postulantes` verificando descarga y registro en `AuditLog`.
5. Verificar que `SWAGGER_ENABLED=false` devuelve `404` en `/api/docs`.
