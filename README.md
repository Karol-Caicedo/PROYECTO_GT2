# Sistema de Gestión de Pasantías

Sistema de la **Universidad del Pacífico** para gestionar empresas, vacantes y postulaciones
de estudiantes a pasantías. Monorepo con backend NestJS, frontend Angular y PostgreSQL.

> **Estado:** Fase 0 completada (cimientos). La autenticación, la recuperación de contraseña,
> el dominio y las pantallas de negocio se implementan en las fases 1 y 2.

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

El backend valida la configuración al arrancar. No arrancará sin `DATABASE_URL` ni sin los
secretos JWT de desarrollo definidos en `.env`.

## Credenciales demo (solo desarrollo)

| Rol | Correo | Contraseña |
| --- | --- | --- |
| ADMIN (docente) | `docente.practicas@gmail.com` | `Pasantias2026!` |
| STUDENT | `ana.torres@gmail.com` | `Estudiante2026!` |
| STUDENT | `luis.ramirez@gmail.com` | `Estudiante2026!` |

Son datos ficticios creados por el seed. **No usar en producción.** En la fase 1 se añadirán
las pantallas de login y el flujo de autenticación.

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
- Aún no existen login, recuperación de contraseña, guards, módulos de dominio ni pantallas
  de estudiante/administrador.
- El paquete compartido expone enums; se ampliará cuando existan contratos de API reales.
- El correo se enviará con Resend en la fase 1; sin `RESEND_API_KEY` el enlace se imprime en
  consola (solo desarrollo).
- El almacenamiento local en disco es válido para desarrollo; producción requerirá
  almacenamiento de objetos y respaldos.
- El seed contiene credenciales ficticias de desarrollo; deben cambiarse antes de cualquier
  uso con datos reales.
- La verificación del recorrido completo (estudiante → docente → postulación → selección)
  se hará en la fase 3.

## CI

`.github/workflows/ci.yml` instala con pnpm y ejecuta lint, typecheck, tests y build en cada
pull request.
