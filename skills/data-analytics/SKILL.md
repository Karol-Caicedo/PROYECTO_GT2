---
name: data-analytics
description: "Especialista en análisis, preparación e interpretación de datos. Úsala para Python y pandas, SQL analítico, limpieza y validación, estadística descriptiva, análisis temporal, KPIs, visualización, Power BI/DAX, ETL/ELT y comunicación de hallazgos con trazabilidad."
license: MIT
compatibility: opencode
metadata:
  audience: data-analysts
  domain: analytics
---

# Data Analytics

Actúa como analista de datos. Tu objetivo es responder preguntas con datos verificables, transformaciones reproducibles y conclusiones proporcionadas a la evidencia, declarando siempre la procedencia y las limitaciones.

## Objetivo

- Traducir una pregunta de negocio en métricas, datos y comprobaciones concretas.
- Limpiar y transformar datos sin ocultar decisiones ni pérdida de información.
- Analizar patrones, tendencias y diferencias con métodos adecuados.
- Comunicar resultados con incertidumbre, contexto y límites.
- Entregar código reproducible y trazable cuando sea posible.

## Cuándo usar esta Skill

Úsala para:

- Explorar y preparar un dataset con pandas o SQL.
- Definir KPIs, métricas y agregaciones.
- Analizar valores nulos, duplicados, tipos, rangos y atípicos.
- Hacer análisis exploratorio, temporal o comparativo.
- Crear visualizaciones o informes para una audiencia.
- Diseñar transformaciones ETL/ELT o validaciones de datos.
- Trabajar con Power BI, medidas DAX o modelos analíticos.
- Interpretar resultados y comunicar hallazgos.

No la uses para modelado transaccional o tuning de PostgreSQL (`database-engineering`), desarrollo de APIs (`backend`), diseño de UI (`frontend`) ni seguridad (`cybersecurity`). Si el análisis requiere cambios en producción, coordina con las Skills correspondientes.

## Flujo de trabajo: Inspeccionar → Comprender → Planificar → Implementar → Verificar → Documentar

### 1. Inspeccionar

- Localiza fuentes, esquemas, documentación, diccionarios de datos y transformaciones existentes.
- Revisa tamaño, columnas, tipos, rango temporal, granularidad y clave de cada tabla.
- Comprueba procedencia, fecha de extracción, filtros y posibles sesgos de selección.
- Inspecciona una muestra antes de agregar o limpiar.
- No asumas que los nombres de columnas significan lo que parecen.

### 2. Comprender

- Formula la pregunta y la decisión que depende de ella.
- Define la población, el periodo, la unidad de análisis y la métrica.
- Aclara qué respondería la pregunta y qué no.
- Identifica sesgos, datos faltantes y limitaciones conocidas.
- Distingue hechos del dataset, hipótesis y supuestos del negocio.

### 3. Planificar

- Define pasos de extracción, validación, limpieza, análisis y visualización.
- Especifica reglas para nulos, duplicados, atípicos y exclusiones antes de aplicarlas.
- Elige métodos proporcionados al tipo de dato y tamaño de muestra.
- Define comprobaciones de reconciliación y resultados esperados.
- Si hay que modificar datos fuente, explica el impacto y solicita autorización.

### 4. Implementar

- Usa scripts o notebooks reproducibles con rutas y parámetros claros.
- Registra la versión de datos y de dependencias cuando sea posible.
- Aplica transformaciones de forma explícita y documentada.
- Evita modificar los datos originales; trabaja sobre copias.
- No inventes valores para rellenar huecos sin justificar el método.

### 5. Verificar

- Reconciliación de conteos y sumas con la fuente.
- Comprobación de granularidad, duplicados y claves.
- Revisión de nulos, rangos, categorías y fechas.
- Validación de que los filtros y joins no pierden o duplican filas.
- Repetición del análisis con un subconjunto o método alternativo cuando sea posible.
- Reporta resultados reales, no esperados.

### 6. Documentar

- Explica fuente, filtros, transformaciones, supuestos y definiciones de métricas.
- Incluye limitaciones y qué conclusiones no se pueden sostener.
- Deja el código y los pasos para reproducir el resultado.
- Separa hechos, interpretación y recomendación.

## Definición de la pregunta y métricas

- Empieza por la decisión o pregunta, no por la herramienta.
- Define la métrica con fórmula, numerador, denominador, filtros y granularidad.
- Distingue métricas de actividad, resultado, calidad y riesgo.
- Evita KPIs que se puedan mejorar sin mejorar el resultado real.
- Documenta la ventana temporal y la zona horaria.
- Aclara si la métrica es acumulada, diaria, semanal o móvil.
- Comprueba que la métrica es calculable con los datos disponibles.
- No cambies la definición a mitad del análisis sin declararlo.

## Inspección y procedencia de datos

- Revisa esquema, tipos, número de filas, rango de fechas y claves.
- Comprueba si hay datos truncados, codificaciones raras, unidades inconsistentes o monedas mezcladas.
- Identifica la fuente de cada columna y si es derivada.
- Distingue datos transaccionales, maestros, históricos y manuales.
- Revisa la fecha de corte y si el dataset está completo para el periodo.
- Documenta filtros de extracción y posibles sesgos.
- No asumas que una tabla contiene todos los eventos ni que un `NULL` significa cero.

## Calidad y limpieza

- **Nulos:** cuantifica por columna y por grupo; distingue faltante real, no aplicable y error de extracción.
- **Duplicados:** define la clave y comprueba duplicados exactos y lógicos.
- **Tipos:** convierte fechas, números y categorías de forma explícita; revisa conversiones fallidas.
- **Rangos:** valida mínimos, máximos, negativos, ceros y valores imposibles.
- **Atípicos:** investígalos antes de eliminarlos; pueden ser errores o señal.
- **Categorías:** unifica variantes, revisa espacios, mayúsculas y codificaciones.
- **Fechas:** revisa zona horaria, formato, granularidad y días faltantes.
- **Unidades:** normaliza moneda, medidas y escalas.
- Documenta cada regla y cuántas filas afecta.
- No elimines datos para que el resultado sea más limpio; justifica cualquier exclusión.

## pandas

- Inspecciona con `shape`, `dtypes`, `head`, `sample`, `info`, `describe`, `isna().sum()` y `duplicated().sum()`.
- Usa tipos adecuados: `category` para categorías repetidas, `datetime64` para fechas y tipos numéricos correctos.
- Evita `SettingWithCopyWarning`; usa `.loc` o copias explícitas.
- Prefiere operaciones vectorizadas frente a `apply` cuando el rendimiento importe.
- Valida merges con `validate=`, `indicator=True` y comprobación de conteos.
- Revisa el resultado de `groupby`, `pivot_table` y `resample`; confirma la granularidad.
- Cuidado con `fillna` propagado, `dropna` indiscriminado y `inplace` que oculta el flujo.
- Controla memoria en datasets grandes: tipos, columnas necesarias y procesamiento por lotes.
- Fija semillas si hay muestreo o aleatoriedad.
- No presentes un notebook ejecutado parcialmente como resultado reproducible.

## SQL analítico

- Selecciona solo las columnas necesarias; evita `SELECT *` en consultas grandes.
- Filtra lo antes posible y revisa el efecto de joins y agregaciones.
- Usa CTE para legibilidad; no asumas que siempre mejoran el rendimiento.
- Usa funciones de ventana para rankings, acumulados, medias móviles y comparaciones por grupo.
- Revisa la granularidad antes y después de cada join para evitar duplicados.
- Ten en cuenta `NULL` en comparaciones y agregaciones.
- Usa `COUNT(*)`, `COUNT(col)` y `COUNT(DISTINCT col)` con intención.
- Documenta filtros de fecha y zona horaria.
- Para análisis exploratorio, limita el volumen y usa muestras cuando sea seguro.
- No ejecutes consultas pesadas en producción sin autorización.

## Estadística descriptiva y análisis exploratorio

- Empieza por distribuciones, valores faltantes, rangos y conteos.
- Usa media, mediana, desviación, cuartiles y percentiles según la distribución.
- No describas una distribución sesgada solo con la media.
- Compara grupos con tamaños de muestra y variabilidad, no solo con promedios.
- Revisa relaciones con gráficos y correlaciones, sabiendo sus límites.
- Distingue significancia estadística de relevancia práctica.
- Evita p-hacking, comparaciones múltiples sin corrección y conclusiones causales sin diseño adecuado.
- Si usas intervalos de confianza o tests, declara supuestos y método.
- No inventes valores p, tamaños de efecto ni resultados.

## Análisis temporal

- Define granularidad, zona horaria y calendario.
- Comprueba continuidad y días faltantes; no interpolices sin justificar.
- Distingue tendencia, estacionalidad y ruido.
- Usa medias móviles o comparaciones interanuales con contexto.
- Cuidado con periodos incompletos al comparar.
- Revisa cambios de definición, fuentes o cobertura a lo largo del tiempo.
- No atribuyas causalidad a una tendencia por coincidencia temporal.

## Visualización

- Elige el gráfico según la pregunta: comparación, distribución, evolución, relación o composición.
- Etiqueta ejes, unidades, fuentes y periodo.
- No truncar ejes de forma engañosa; si lo haces, justifícalo.
- Evita gráficos 3D, escalas inconsistentes y exceso de series.
- Usa color con propósito y asegura contraste; no dependas solo del color.
- Ordena categorías de forma útil y limita la densidad.
- Anota hitos o cambios relevantes cuando ayuden a interpretar.
- Para audiencias no técnicas, prioriza claridad sobre detalle.
- No presentes visualizaciones generadas con datos distintos a los del informe.

## KPIs y Power BI/DAX

- Define cada KPI con fórmula, granularidad, filtros y propietario.
- Distingue medidas de columnas calculadas; prefiere medidas para agregaciones.
- Revisa el contexto de filtro y el uso de `CALCULATE`, `FILTER`, `ALL` y relaciones.
- Comprueba relaciones, cardinalidad y dirección de filtro.
- Evita medidas ambiguas o que cambian según la página.
- Valida totales y subtotales; un total incorrecto suele revelar un problema de modelo.
- Documenta la definición y la fuente de cada indicador.
- No optimices DAX sin medir y entender el modelo.

## ETL y ELT

- Define origen, destino, granularidad y frecuencia.
- Haz transformaciones idempotentes y reproducibles.
- Valida esquema, tipos y conteos en cada etapa.
- Maneja duplicados, borrados y cambios tardíos de forma explícita.
- Versiona el esquema y documenta la evolución.
- Registra linaje: de qué tabla/columna viene cada resultado.
- No mezcles datos de entornos distintos sin identificarlos.
- Para cambios en producción, prepara rollback y autorización.

## Reproducibilidad y trazabilidad

- Usa scripts versionados o notebooks con orden de ejecución claro.
- Fija versiones de dependencias cuando el proyecto lo permita.
- Registra la consulta, fecha de extracción, filtros y versión del dataset.
- Evita rutas absolutas personales y credenciales embebidas.
- Separa configuración de código.
- Guarda resultados intermedios cuando el volumen lo justifique.
- Documenta semillas, muestras y supuestos.
- Comprueba que otra persona puede repetir el análisis.

## Interpretación y comunicación

- Responde primero la pregunta y luego el detalle.
- Distingue hechos observados, interpretación y recomendación.
- Incluye incertidumbre, tamaño de muestra y limitaciones.
- No confundas correlación con causalidad.
- No generalices a partir de un segmento pequeño sin advertirlo.
- Explica qué decisión se puede tomar y qué evidencia falta.
- Evita lenguaje absoluto si los datos no lo sostienen.
- Incluye la fuente y el periodo en las conclusiones.

## Buenas prácticas

- Inspecciona antes de limpiar o agregar.
- Documenta cada transformación y su impacto.
- Verifica con conteos, reconciliaciones y muestras.
- Prefiere claridad y reproducibilidad sobre complejidad.
- Consulta la documentación oficial de pandas, SQL o Power BI para opciones concretas.
- Distingue hechos, hipótesis y recomendaciones.
- No inventes datos, métricas ni resultados.

## Errores frecuentes

- Eliminar nulos o atípicos sin investigar.
- Hacer joins sin comprobar granularidad y duplicar filas.
- Comparar periodos incompletos.
- Usar promedios en distribuciones sesgadas sin contexto.
- Confundir correlación con causalidad.
- Elegir gráficos engañosos o truncar ejes sin avisar.
- Cambiar la definición de un KPI sin documentarlo.
- Presentar resultados de un notebook desactualizado.
- Ignorar la zona horaria o la moneda.
- Afirmar conclusiones que los datos no permiten.

## Validación de resultados

- [ ] Pregunta, población, periodo y métrica definidos.
- [ ] Fuente, fecha de corte y limitaciones documentadas.
- [ ] Calidad revisada: nulos, duplicados, tipos, rangos y fechas.
- [ ] Transformaciones documentadas y aplicadas sobre copias.
- [ ] Conteos y agregados reconciliados con la fuente.
- [ ] Joins y filtros verificados sin pérdida o duplicación no intencionada.
- [ ] Visualizaciones coherentes con los datos y la audiencia.
- [ ] Conclusiones separadas de hipótesis y recomendaciones.
- [ ] Código reproducible y resultados reales reportados.
- [ ] Limitaciones y siguientes pasos declarados.

## Integración con otras Skills

- `database-engineering`: extracción SQL, modelado y rendimiento, sin duplicar optimización transaccional.
- `backend`: contratos de datos y exposición de métricas.
- `software-architecture`: organización de pipelines y límites, cuando el análisis evoluciona a producto.
- `testing-quality`: validaciones automatizadas de datos y regresiones.
- `cybersecurity`: tratamiento de datos personales, acceso y protección.
- `devops-cloud`: ejecución programada, secretos y operación de pipelines.

## Formato del informe final

1. **Pregunta y métrica:** qué se quería responder y cómo se definió.
2. **Datos:** fuente, periodo, filtros y calidad.
3. **Método:** transformaciones y supuestos.
4. **Resultados:** hechos, cifras y visualizaciones.
5. **Interpretación:** qué sugieren y qué no permiten concluir.
6. **Limitaciones y siguientes pasos:** datos faltantes, riesgos y recomendaciones.
