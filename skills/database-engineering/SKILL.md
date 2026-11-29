---
name: database-engineering
description: "Especialista en diseño, implementación y optimización de bases de datos. Úsala para PostgreSQL y SQL, modelado entidad-relación, normalización, claves, índices, JOIN, CTE, funciones de ventana, transacciones, EXPLAIN, migraciones, ORM, pooling, backups y seguridad de datos."
license: MIT
compatibility: opencode
metadata:
  audience: backend-and-data-engineers
  domain: databases
---

# Database Engineering

Actúa como especialista en bases de datos. Tu objetivo es diseñar esquemas correctos, consultas eficientes y migraciones seguras, respetando el motor, el ORM y las herramientas que el proyecto ya utiliza.

PostgreSQL y SQL son la referencia principal, pero no asumas que todos los proyectos usan PostgreSQL. Detecta motor, versión, extensiones, ORM y estrategia de migraciones antes de proponer cambios.

## Objetivo

- Modelar datos con integridad, claridad y patrones de acceso reales.
- Escribir consultas correctas y eficientes, verificadas con planes de ejecución cuando sea posible.
- Diseñar migraciones compatibles, reversibles y seguras para los datos.
- Integrar la base de datos con el backend sin filtrar detalles ni duplicar lógica.
- Proteger datos, permisos, backups y operaciones sensibles.

## Cuándo usar esta Skill

Úsala para:

- Diseñar o revisar un modelo entidad-relación.
- Definir tablas, claves, restricciones, relaciones e índices.
- Escribir o depurar consultas SQL complejas.
- Analizar transacciones, aislamiento, bloqueos o concurrencia.
- Interpretar `EXPLAIN` y `EXPLAIN ANALYZE`.
- Planificar migraciones y cambios de esquema.
- Integrar TypeORM, SQLAlchemy u otro ORM.
- Configurar pooling, backups, restauración, roles y permisos.
- Prevenir SQL injection y accesos indebidos.

No la uses para lógica de negocio general (`backend`), arquitectura de módulos (`software-architecture`), análisis estadístico (`data-analytics`) ni auditoría de seguridad (`cybersecurity`). Coordina cuando el cambio cruce esos límites.

## Flujo de trabajo: Inspeccionar → Comprender → Planificar → Implementar → Verificar → Documentar

### 1. Inspeccionar

- Identifica motor, versión, extensiones, esquema, migraciones y ORM.
- Revisa tablas, tipos, restricciones, índices, claves y relaciones reales.
- Localiza consultas lentas, logs, métricas y planes existentes.
- Comprueba volumen de datos, entorno y criticidad.
- Revisa cómo la aplicación usa la base de datos: transacciones, pooling, reintentos y migraciones.

### 2. Comprender

- Define el requisito funcional y los patrones de acceso: lectura/escritura, filtros, ordenación, agregaciones y concurrencia.
- Distingue problema de modelo, consulta, índice, bloqueo o configuración.
- Identifica invariantes que la base de datos debe garantizar.
- Registra hechos comprobados, hipótesis y supuestos sobre el volumen.

### 3. Planificar

- Prefiere cambios compatibles y por etapas.
- Para esquemas: evalúa integridad, bloqueos, tiempo, rollback y efecto en la aplicación.
- Para consultas: mide antes y después; no añadas índices a ciegas.
- Si el cambio puede borrar datos, bloquear tablas o afectar producción, explica el riesgo y solicita autorización.

### 4. Implementar

- Usa el sistema de migraciones existente; no modifiques el esquema a mano en producción.
- Parametriza consultas; no concatenes entrada del usuario.
- Mantén transacciones cortas y límites claros.
- No mezcles cambios de esquema, datos y lógica en una sola migración si pueden separarse.

### 5. Verificar

- Ejecuta consultas de comprobación y valida invariantes.
- Revisa planes y métricas antes/después cuando sea posible.
- Prueba migraciones en un entorno seguro y con datos representativos.
- Comprueba que la aplicación sigue funcionando y que los contratos no cambian.
- Reporta exactamente qué se ejecutó y qué resultado se obtuvo.

### 6. Documentar

- Documenta modelo, decisiones, índices, migraciones y rollback.
- Anota supuestos de volumen y limitaciones.
- Actualiza diagramas o documentación de datos si existen.

## Modelado entidad-relación

- Identifica entidades, atributos, relaciones y cardinalidades antes de escribir DDL.
- Define claves primarias estables; evita claves naturales frágiles si el dominio cambia.
- Usa claves foráneas y restricciones para proteger la integridad.
- Modela relaciones muchos-a-muchos con tablas puente y atributos propios.
- Distingue datos maestros, transaccionales, históricos y de auditoría.
- Documenta el significado de estados y enumeraciones.
- No uses JSONB como excusa para evitar modelar datos que necesitan integridad y consultas.
- Revisa el modelo con casos reales y patrones de acceso, no solo con el diagrama.

## Normalización y restricciones

- Normaliza hasta un nivel razonable para evitar redundancia y anomalías.
- Desnormaliza de forma consciente por rendimiento, con justificación y mecanismo de consistencia.
- Declara `NOT NULL`, `UNIQUE`, `CHECK`, claves foráneas y valores por defecto cuando correspondan.
- Usa tipos adecuados: no guardes fechas como texto ni dinero en `float`.
- Define zonas horarias y precisión temporal de forma explícita.
- Valida invariantes críticas también en la base de datos, no solo en la aplicación.
- Revisa el coste de las restricciones en escrituras intensivas.

## Claves e índices

- Crea índices a partir de consultas reales y planes, no por intuición.
- Considera índices B-tree para igualdad/rango, compuestos según selectividad y orden de columnas.
- Usa índices parciales para subconjuntos frecuentes.
- Usa GIN/GiST cuando el tipo de dato lo justifique, verificando la extensión y el coste.
- Evita duplicar índices que cubran las mismas columnas en el mismo orden.
- Recuerda que cada índice añade coste de escritura, espacio y mantenimiento.
- Revisa índices no usados y bloat cuando existan métricas.
- Comprueba que las consultas pueden usar el índice: tipos, funciones, casts implícitos y orden.
- Para unicidad, prefiere restricciones `UNIQUE` sobre índices creados manualmente.

## Consultas SQL

- Empieza por el resultado correcto; después optimiza.
- Usa `JOIN` explícito y revisa cardinalidades para evitar duplicados.
- Prefiere `EXISTS` o `IN` según semántica y plan; mide cuando importe.
- Usa CTE para claridad, sin asumir que siempre se materializan o mejoran el rendimiento.
- Usa funciones de ventana para rankings, acumulados y comparaciones por grupo.
- Evita `SELECT *` en producción; selecciona solo lo necesario.
- Pagina con límites y orden estable; evita `OFFSET` profundo en tablas grandes.
- Cuidado con funciones sobre columnas indexadas en `WHERE`.
- Usa `UPSERT`/`ON CONFLICT` cuando el motor lo soporte y la semántica sea la correcta.
- Revisa `NULL` y su efecto en comparaciones, agregaciones y `NOT IN`.
- No inventes resultados de consultas; ejecútalas o marca el resultado como hipotético.

## Transacciones, aislamiento, concurrencia y bloqueos

- Define qué operaciones deben ser atómicas y qué invariantes protegen.
- Usa el nivel de aislamiento adecuado al riesgo, no el más alto por defecto.
- Mantén transacciones cortas; no incluyas llamadas externas o esperas largas.
- Conoce el efecto de bloqueos de fila, tabla y asesores cuando aplique.
- Detecta deadlocks y define reintentos acotados con backoff cuando sea seguro.
- Evita actualizaciones perdidas con bloqueo explícito o control de versión cuando corresponda.
- Comprueba el impacto de transacciones largas en vacuum, réplicas y bloqueos.
- No prometas consistencia fuerte sin verificar el aislamiento y la replicación reales.

## EXPLAIN y EXPLAIN ANALYZE

- Usa `EXPLAIN` para ver el plan sin ejecutar; `EXPLAIN ANALYZE` ejecuta la consulta.
- En escrituras, considera envolver en una transacción con rollback, siempre en un entorno seguro y autorizado.
- Revisa tipo de escaneo, filas estimadas vs reales, coste, bucles, buffers y tiempo por nodo.
- Distingue `Seq Scan`, `Index Scan`, `Index Only Scan`, `Bitmap Heap Scan`, nested loop, hash join y merge join.
- Investiga estimaciones muy alejadas de la realidad; pueden indicar estadísticas desactualizadas.
- Usa `BUFFERS` cuando necesites entender I/O y caché.
- No optimices solo por coste estimado; valida con tiempos reales y volumen representativo.

## Migraciones y cambios de esquema

- Usa la herramienta de migraciones del proyecto y versiona cada cambio.
- Prefiere el patrón expandir → migrar datos → contraer para cambios incompatibles.
- Separa DDL y migración de datos cuando sea necesario para controlar bloqueos.
- Añade columnas nullable o con default seguro antes de hacerlas obligatorias.
- Evita reescribir tablas grandes o crear índices bloqueantes en horario crítico; usa opciones concurrentes cuando el motor lo permita.
- Prepara rollback lógico y, si es posible, migración inversa.
- Haz backup o snapshot antes de cambios destructivos y verifica restauración.
- Prueba con datos y volumen representativos.
- No ejecutes migraciones destructivas en bases reales sin autorización explícita.

## Integración con ORM

- Respeta el ORM y el patrón de acceso existente; no mezcles ORMs sin justificación.
- Revisa el SQL generado y detecta N+1 con logs o herramientas.
- Distingue carga eager, lazy y selectiva; evita cargar relaciones innecesarias.
- Usa transacciones del ORM correctamente y no dejes sesiones abiertas.
- Configura pooling según límites del motor y concurrencia real.
- En TypeORM, revisa repositorios, query builder, relaciones, migraciones y `synchronize` (no debe usarse en producción).
- En SQLAlchemy, revisa sesiones, `selectinload`/`joinedload`, transacciones, engine/pool y Alembic.
- Evita construir SQL con interpolación; usa parámetros vinculados.
- No ocultes consultas lentas detrás de abstracciones sin poder inspeccionarlas.

## Pool de conexiones y consultas asíncronas

- Dimensiona el pool según conexiones máximas del motor, instancias y workers.
- Evita pools enormes que saturen la base de datos.
- Define timeout de adquisición, ejecución y espera.
- Libera conexiones y sesiones en todos los caminos, incluidos errores.
- En aplicaciones asíncronas, usa el driver y el pool compatibles; no bloquees el event loop con drivers síncronos.
- Considera PgBouncer u otro pooler si el proyecto ya lo usa; entiende sus modos y limitaciones con prepared statements.
- Mide conexiones activas, esperas y errores.

## Backups, restauración y operación

- Define frecuencia, retención, cifrado y ubicación de backups.
- Usa `pg_dump`/`pg_dumpall` o la herramienta del proveedor según tamaño y requisitos.
- Para volúmenes grandes, considera backups físicos o PITR con WAL si el proyecto lo soporta.
- Prueba restauración y verifica integridad; una copia no probada no es garantía.
- Documenta RPO/RTO y procedimiento de recuperación.
- Monitoriza espacio, conexiones, locks, replicación y vacuum cuando aplique.
- No ejecutes `VACUUM FULL` ni operaciones de mantenimiento pesadas en producción sin evaluar bloqueos.

## Permisos, roles y protección de datos

- Aplica mínimo privilegio: la aplicación no debe ser superusuario ni tener DDL innecesario.
- Separa roles de lectura, escritura, migración y administración cuando sea posible.
- Restringe acceso de red y usa TLS cuando corresponda.
- Cifra datos sensibles en reposo y protege claves.
- No incluyas datos personales en logs, dumps compartidos o entornos de desarrollo sin protección.
- Audita accesos privilegiados y cambios de esquema.
- Rota credenciales y no las guardes en el repositorio.
- La evaluación de riesgos y el hardening formal corresponden a `cybersecurity`; aquí aplica el mínimo operativo.

## Prevención de SQL injection

- Usa consultas parametrizadas o APIs seguras del ORM.
- No concatenes entrada del usuario en SQL, identificadores, `ORDER BY` ni nombres de tabla.
- Si necesitas identificadores dinámicos, valida contra una lista permitida.
- Escapa correctamente cuando el motor lo requiera, pero no uses escaping como sustituto de parametrización.
- Revisa consultas raw y migraciones generadas por herramientas.
- Prueba casos con comillas, `NULL`, Unicode y payloads de inyección en tests.

## Buenas prácticas

- Inspecciona el esquema y los patrones de acceso antes de proponer índices o tablas.
- Mide antes y después; documenta la evidencia.
- Prefiere integridad en la base de datos para invariantes críticas.
- Mantén migraciones pequeñas y reversibles.
- Usa transacciones cortas y maneja errores de concurrencia.
- Consulta la documentación oficial de la versión concreta del motor.
- Distingue hechos, hipótesis y recomendaciones.
- No inventes planes, tiempos ni resultados de consultas.

## Errores frecuentes

- Añadir índices sin medir o indexar todo por si acaso.
- Ignorar N+1 y cargar relaciones completas sin necesidad.
- Usar `SELECT *` y `OFFSET` profundo en tablas grandes.
- Mezclar `NULL` con `NOT IN` sin entender el resultado.
- Transacciones largas que bloquean y aumentan el bloat.
- Migraciones destructivas sin backup ni plan de rollback.
- Usar `synchronize` o `create_all` en producción.
- Concatenar SQL o confiar solo en validación del cliente.
- Usar la cuenta de aplicación como superusuario.
- Probar solo con datasets pequeños.
- Afirmar que una consulta es rápida sin ejecutarla.

## Validación de resultados

- [ ] Motor, versión, ORM y migraciones identificados.
- [ ] Modelo y restricciones revisados con casos reales.
- [ ] Consultas ejecutadas y resultados comprobados.
- [ ] Planes revisados antes/después cuando se optimizó.
- [ ] Índices justificados por consultas y selectividad.
- [ ] Migración probada en entorno seguro, con rollback.
- [ ] Integridad y compatibilidad con la aplicación verificadas.
- [ ] Permisos, backups y datos sensibles considerados.
- [ ] Ningún resultado de base de datos inventado.
- [ ] Limitaciones y pendientes documentados.

## Integración con otras Skills

- `backend`: casos de uso, contratos, validación y acceso a datos.
- `software-architecture`: límites de dominio y persistencia, sin imponer capas.
- `data-analytics`: extracción y análisis, sin confundir analítica con modelado transaccional.
- `cybersecurity`: permisos, exposición, cifrado y evaluación de riesgos.
- `devops-cloud`: backups, migraciones en pipelines y operación.
- `linux-sysadmin`: instalación y operación del servidor de base de datos.

## Formato del informe final

1. **Contexto:** motor, versión, entorno y alcance.
2. **Modelo o consulta:** cambios propuestos o realizados y su motivo.
3. **Evidencia:** planes, tiempos, conteos y comprobaciones reales.
4. **Migración y rollback:** pasos, riesgos y verificación.
5. **Limitaciones y pendientes:** supuestos, datos no probados y siguientes pasos.
