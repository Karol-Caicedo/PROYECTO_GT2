# ADR 0010: Catálogo académico de carreras y asignaturas e importación CSV

- **Estado:** Aceptado
- **Fecha:** 2026-11-30
- **Contexto:** Hasta M8, `Career` solo contaba con `id`, `name` e `isActive` con carreras temporales de ejemplo, y no existía el concepto de asignatura (`Subject`). Se requiere cargar el catálogo académico real desde CSV reutilizando la infraestructura de M3.

## Decisiones
1. **Modelo `Subject` y relación 1:N con `Career`:**
   - Se agrega el modelo `Subject` con `code`, `name`, `careerId` (`onDelete: Restrict`), `status` (`CatalogStatus`: `ACTIVE | ARCHIVED`), `archivedAt`, `createdAt`, `updatedAt` y unicidad compuesta `@@unique([careerId, code])`.
   - En `Career` se agregan `code` (`@unique`, nullable para compatibilidad con carreras temporales existentes), `status` (`CatalogStatus`) y `archivedAt`, manteniendo `isActive` sincronizado para retrocompatibilidad.
   - Una asignatura pertenece a una sola carrera; si en el futuro se comparten asignaturas entre carreras, se migraría a una tabla puente sin romper `Career`.
2. **Regla unificada de coincidencia de carrera en M3 y M9:**
   - La importación de estudiantes (M3) y el catálogo (M9) validan contra carreras `ACTIVE` (`isActive = true` y `status = 'ACTIVE'`) usando coincidencia por **código normalizado** (`NFC`, sin espacios, mayúsculas) o **nombre normalizado exacto** (`NFC`, espacios colapsados, case-insensitive).
   - Los listados y selectores públicos (`GET /api/careers`) solo devuelven carreras `ACTIVE`, mientras que los registros existentes mantienen su referencia intacta.
3. **Generalización mínima del analizador CSV de M3:**
   - Se extrajo `apps/backend/src/common/csv/csv-parser.util.ts` (`parseCsvBuffer`, `detectCsvDelimiter`, `normalizeCatalogCode`, `normalizeCatalogText`, `escapeCsvField`, `sanitizeCsvCell`) para que M3 (`CsvImportService`) y M9 (`CatalogService`) compartan el mismo parseo UTF-8 BOM, detección `;`/`,`, límites configurables (`CSV_MAX_BYTES`, `CSV_MAX_ROWS`) y neutralización de fórmulas sin duplicar código.
4. **Ciclo de vida sin borrado físico:**
   - Las carreras y asignaturas se archivan/restauran lógicamente (`PATCH /api/catalog/careers/:id/status` y `PATCH /api/catalog/subjects/:id/status`). Archivar una carrera con asignaturas `ACTIVE` exige `confirmWithActiveSubjects: true`. Las carreras archivadas que reaparecen en CSV no se reactivan automáticamente (se marcan como `WARNING`).

## Consecuencias
- **Positivas:** Catálogo real cargable por administración sin tocar código ni reescribir seeds; M3 acepta tanto `codigo_carrera` como `nombre_carrera`; cero duplicación del parser CSV.
- **Pendientes operativos:** El administrador puede archivar las carreras temporales de ejemplo desde `USUARIOS → Carreras y asignaturas` tras cargar el catálogo real.
