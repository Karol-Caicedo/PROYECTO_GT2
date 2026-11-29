# ADR 0001: Arquitectura del monorepo

- **Estado:** Aceptado
- **Fecha:** 2026-11-28
- **Responsables:** Equipo del Sistema de Gestión de Pasantías

## Contexto

El Sistema de Gestión de Pasantías de la Universidad del Pacífico necesita una API y una
interfaz web que evolucionen juntas, compartan contratos y puedan probarse y desplegarse de
forma reproducible. El equipo es pequeño y el dominio todavía está en validación con
Proyección Social, por lo que la velocidad de cambio y la claridad de los límites importan más
que una infraestructura distribuida.

## Decisión

Se adopta un **monolito modular** en un monorepo gestionado con **pnpm workspaces**:

- `apps/backend`: NestJS modular por dominio (`auth`, `users`, `students`, `companies`,
  `vacancies`, `applications`, `documents`, `mail`, `health`). Cada módulo separa
  controller, caso de uso/servicio y repositorio. La autorización y las reglas de negocio
  viven en el servidor.
- `apps/frontend`: Angular standalone organizado por `core`, `shared` y `features`
  (`auth`, `student`, `admin`) con carga diferida por ruta y estado simple con signals.
  Los guards del cliente son solo UX; nunca son el control de seguridad.
- `packages/shared`: contratos y tipos compartidos. Solo se incorpora lo que realmente
  necesitan ambos lados; en esta fase exporta los enums de rol, estado de postulación y
  tipo de documento.
- `docs/adr`: decisiones arquitectónicas y sus consecuencias.

El backend es la fuente de verdad de permisos y reglas. El frontend consume la API y no
duplica reglas de negocio críticas.

## Alternativas consideradas

- **Nx:** aporta generadores, grafo de dependencias y caché, pero añade complejidad de
  herramienta y configuración que el equipo no necesita todavía.
- **Repositorios separados:** simplifica el aislamiento, pero encarece la coordinación de
  contratos, versiones y cambios que cruzan backend y frontend.
- **Una sola aplicación:** reduce la ceremonia inicial, pero mezcla responsabilidades y
  dificulta el despliegue independiente de la API y la interfaz.

## Consecuencias

### Positivas

- Una sola instalación y un solo pipeline para todo el sistema.
- Contratos compartidos y versionado coordinado.
- Límites explícitos por dominio y por feature.
- Posibilidad de extraer un módulo o una aplicación si el crecimiento lo justifica.

### Negativas y riesgos

- Un monorepo mal disciplinado facilita dependencias cruzadas accidentales. Se revisan en
  cada cambio y se evita que el frontend importe código interno del backend.
- El paquete compartido debe mantener compatibilidad para ambos consumidores. Hoy se compila
  a CommonJS para el backend; si el frontend necesita consumirlo en tiempo de ejecución y
  aparecen problemas de interoperabilidad, se evaluará una salida dual.
- La caché y el orden de build dependen de pnpm; los scripts raíz son la entrada documentada.

## Referencias

- `docs/adr/0002-prisma-postgresql.md`
- `docs/adr/0003-mail-and-storage-ports.md`
