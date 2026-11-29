# Sistema de Gestión de Pasantías

Sistema de la **Universidad del Pacífico** para gestionar empresas, vacantes y postulaciones
de estudiantes a pasantías. Monorepo con backend NestJS, frontend Angular y PostgreSQL.

> **Estado:** Fase 0 completada (cimientos). Fase 1 en implementación: modelo con estado y
> auditoría, autenticación con cookies/CSRF, recuperación de contraseña, Swagger y pantallas de
> login. La fase 2 y el dominio completo se implementarán en sus turnos.

## Prototipo anterior

El prototipo HTML/CSS/JS original se conserva en el tag `prototipo-original`. Para consultarlo:

```bash
git show prototipo-original:index.html
git worktree add ../prototipo prototipo-original
```

## Stack

- **Monorepo:** pnpm 12.23.0 con workspaces.
- **Backend:** NestJS 12 (ESM), TypeScript, Prisma 7.10.1, PostgreSQL 17.6.
- **Frontend:** Angular 22 standalone, signals, SCSS, Vitest.
- **Calidad:** Oxlint (backend), Angular ESLint (frontend), Vitest y GitHub Actions.
- **Infraestructura local:** Docker Compose con PostgreSQL y volumen persistente.

## Requisitos

- Node.js `>= 22.22.3` (probado con 22.23.1).
- pnpm `12.23.0`.
- Docker con Compose.

Si pnpm no está instalado:

```bash
npm install -g --prefix ~/.local pnpm@12.23.0
```

## Puesta en marcha

```bash
pnpm install

cp apps/backend/.env.example apps/backend/.env
cp apps/frontend/.env.example apps/frontend/.env

pnpm db:up
pnpm db:migrate
pnpm db:seed

pnpm dev
```

- Frontend: <http://localhost:4200>
- API: <http://localhost:3000/api>
- Salud de la API: <http://localhost:3000/api/health>
- Swagger UI: <http://localhost:3000/api/docs>
- OpenAPI JSON: <http://localhost:3000/api/docs-json>

El backend valida la configuración al arrancar. No arrancará sin `DATABASE_URL` ni sin los
secretos JWT de desarrollo definidos en `.env`.

## Autenticación (Fase 1)

- Login con email/password; el backend emite cookies `up_access` y `up_refresh` (`httpOnly`) y
  cookie `up_csrf` con token firmado.
- Refresh token rotativo y logout.
- Recuperación de contraseña con token firmado, expiración y Resend (con fallback en consola en
  desarrollo).
- Política de contraseña: mínimo 10, máximo 128, una mayúscula, una minúscula y un número; los
  mensajes se centralizan en `packages/shared`.
- `PATCH /api/users/:id/status` permite habilitar/deshabilitar usuarios con auditoría y
  salvaguardas.

## Documentación OpenAPI (Fase 1)

- Generar: `pnpm docs:openapi`.
- Archivo: `docs/openapi.json`.
- La CI genera el documento y falla si existe desalineación.
- `SWAGGER_ENABLED` controla la disponibilidad de `/api/docs` y `/api/docs-json`.

## Credenciales demo (solo desarrollo)

| Rol | Correo | Contraseña |
| --- | --- | --- |
| ADMIN (docente) | `docente.practicas@gmail.com` | `Pasantias2026!` |
| STUDENT | `ana.torres@gmail.com` | `Estudiante2026!` |
| STUDENT | `luis.ramirez@gmail.com` | `Estudiante2026!` |

Son datos ficticios creados por el seed. **No usar en producción.** Las pantallas de login,
recuperación y restablecimiento ya están implementadas en la fase 1; la política de contraseña
está centralizada en `packages/shared`.

## Scripts raíz

| Script | Descripción |
| --- | --- |
| `pnpm dev` | Backend y frontend en modo desarrollo. |
| `pnpm build` | Build de todos los paquetes del workspace. |
| `pnpm lint` | Lint del backend, frontend y paquete compartido. |
| `pnpm typecheck` | Verificación de tipos de todo el workspace. |
| `pnpm test` | Pruebas unitarias del backend y frontend. |
| `pnpm db:up` | Levanta PostgreSQL con Docker Compose. |
| `pnpm db:down` | Detiene los contenedores (conserva el volumen). |
| `pnpm db:migrate` | Aplica migraciones de Prisma en desarrollo. |
| `pnpm db:seed` | Ejecuta el seed de desarrollo. |
| `pnpm db:reset` | Reinicia la base y vuelve a aplicar migraciones. |
| `pnpm docs:openapi` | Genera `docs/openapi.json` desde los controladores. |

El backend también expone `pnpm --filter @up/backend test:e2e` para las pruebas e2e.

## Estructura

```text
.
├── apps/
│   ├── backend/          # NestJS modular por dominio
│   └── frontend/         # Angular standalone por features
├── packages/
│   └── shared/           # Tipos y contratos compartidos
├── docs/
│   └── adr/              # Decisiones de arquitectura
├── docker-compose.yml
└── package.json
```

Los assets institucionales (`escudo.png`, `logo.svg`, `universidad.jpg`) se copiaron a
`apps/frontend/public/images/`. Los originales se conservan en el prototipo de referencia.

## Arquitectura

- **Backend modular por dominio.** Cada módulo separa controller, caso de uso/servicio y
  repositorio. La autorización y las reglas de negocio se aplican en el servidor.
- **Frontend por features.** `core` (auth, interceptores, guards), `shared` (UI) y
  `features` (auth, student, admin) con carga diferida. El estado se mantiene simple con
  signals; los guards son solo UX.
- **Puertos y adaptadores** para correo (`MailService`) y documentos (`StorageService`), de
  modo que Resend y el disco local sean sustituibles.
- **Prisma con migraciones versionadas.** El cliente generado no se versiona; se regenera en
  las tareas de desarrollo, lint, test, typecheck y build.

Decisiones detalladas en [`docs/adr/`](docs/adr/README.md).

## Seguridad base

- En desarrollo se expone por HTTP en `http://localhost` sin TLS; en producción se exige HTTPS obligatorio, HSTS y cookies seguras.
- Contraseñas con Argon2id (implementación en fase 1).
- Configuración validada al arrancar y tipada por entorno.
- Validación global con `class-validator` y `ValidationPipe` (whitelist y
  `forbidNonWhitelisted`).
- Helmet y CORS restringido por variable de entorno.
- Filtro global de excepciones que no expone stack traces ni detalles internos.
- Secretos fuera del repositorio; `.env` ignorado.
- Documentos fuera del servidor estático y accesibles solo por dueño o ADMIN (fase 2).

## Estado actual y limitaciones conocidas

- **Fase 0:** monorepo, scaffolds, Docker, Prisma, migración inicial, seed, configuración,
  health check, tokens de diseño, shell de Angular, ADRs y CI.
- **Fase 1 implementada:** migración con estado/carrera/auditoría, autenticación con cookies,
  refresh y CSRF, recuperación, Swagger, OpenAPI y pantallas de auth/login/forgot/reset.
- Requisitos v2 del sistema semáforo formalizados en
  [`docs/adr/0007-requerimientos-sistema-semáforo.md`](docs/adr/0007-requerimientos-sistema-semáforo.md).
- Pendiente en fase 2: CRUD de usuarios, habilitar/deshabilitar UI operativa y módulos de
  dominio.
- El paquete compartido amplía contratos de auth; se mantiene sincronizado con backend y frontend.
- El correo se enviará con Resend en la fase 1; sin `RESEND_API_KEY` el enlace se imprime en
  consola (solo desarrollo).
- El almacenamiento local en disco es válido para desarrollo; producción requerirá
  almacenamiento de objetos y respaldos.
- El seed contiene credenciales ficticias de desarrollo; deben cambiarse antes de cualquier
  uso con datos reales.
- La verificación del recorrido completo (estudiante → docente → postulación → selección)
  se hará en la fase 3.

## CI

`.github/workflows/ci.yml` instala con pnpm, levanta PostgreSQL 17.6, ejecuta lint, typecheck,
tests unitarios, build, genera y verifica `docs/openapi.json`, aplica migraciones y ejecuta
pruebas e2e en cada pull request.
