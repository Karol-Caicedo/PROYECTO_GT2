# Plantilla: informe técnico

Guía flexible para informes de infraestructura, redes, ciberseguridad, arquitectura de software, auditorías técnicas e ingeniería.

**No es un diseño rígido.** Adapta secciones, profundidad y orden al encargo. Conserva la lógica: contexto → método → evidencia → análisis → decisión.

## Cuándo usarla

- El lector necesita entender un sistema, un hallazgo o una decisión técnica.
- Hay que documentar evidencia, configuraciones, métricas o riesgos.
- El documento debe servir como referencia posterior, no solo como lectura.

## Dirección de arte sugerida

- **Concepto**: precisión operativa, sobriedad analítica.
- **Tipografía**: sans serif para títulos y datos; serif o sans humanista para cuerpo; monoespaciada para código y configuración.
- **Paleta**: neutros fríos + un primario profundo + un acento para hallazgos o métricas clave. Evita el azul corporativo automático.
- **Retícula**: una columna con bloque lateral para datos cuando aporte; modular para páginas de indicadores.
- **Recursos**: diagramas de arquitectura, tablas de configuración, capturas anotadas, gráficos de tendencia, matrices de riesgo.

## Estructura

### Portada

- Título técnico concreto, no genérico.
- Subtítulo con alcance y entorno (por ejemplo, "Producción · Región primaria").
- Autor o equipo.
- Fecha y versión.
- Clasificación (interno, confidencial, borrador).
- Identificador del documento si existe.

### 1. Resumen ejecutivo

- Qué se evaluó.
- Qué se encontró, en dos o tres hallazgos principales.
- Qué se recomienda.
- Nivel de riesgo o impacto global.

Extensión: media página a una página. Sin jerga innecesaria.

### 2. Alcance y contexto

- Objetivo del informe.
- Sistemas, activos o procesos incluidos.
- Fuera de alcance.
- Supuestos y limitaciones.
- Periodo de análisis.
- Fuentes de evidencia.

### 3. Método

- Cómo se obtuvo la información.
- Herramientas utilizadas y versiones.
- Criterios de evaluación.
- Escala de severidad o criticidad.
- Limitaciones del método.

### 4. Arquitectura o situación actual

- Descripción del sistema, red o proceso.
- Diagrama principal.
- Componentes, dependencias y flujos.
- Configuración relevante.
- Línea base o estado esperado.

### 5. Hallazgos

Organiza por criticidad o por dominio. Cada hallazgo debe tener:

- Identificador.
- Título.
- Descripción.
- Evidencia (comando, captura, métrica, log).
- Impacto.
- Causa probable.
- Recomendación.
- Severidad.
- Referencia a la norma o criterio aplicado.

### 6. Análisis

- Interpretación de los hallazgos.
- Patrones y causas raíz.
- Correlaciones entre dominios.
- Riesgo residual.
- Escenarios si no se actúa.

### 7. Recomendaciones

- Priorizadas por impacto y esfuerzo.
- Con responsable sugerido y horizonte.
- Con criterio de aceptación.
- Distingue corrección inmediata, mejora y decisión estratégica.

### 8. Plan de acción

| Prioridad | Acción | Responsable | Plazo | Criterio de cierre |
| --- | --- | --- | --- | --- |
| Alta | ... | ... | ... | ... |

### 9. Anexos

- Evidencia detallada.
- Configuraciones completas.
- Inventario de activos.
- Glosario.
- Referencias técnicas.

## Elementos técnicos

### Diagramas

- Un diagrama debe responder una pregunta: flujo, dependencia, topología, secuencia.
- Usa la misma notación en todo el documento.
- Etiqueta nodos, protocolos y direcciones cuando aporten.
- No satures: divide en varios diagramas si es necesario.

### Tablas técnicas

- Configuración: parámetro, valor actual, valor recomendado, justificación.
- Inventario: activo, rol, versión, criticidad, responsable.
- Riesgos: id, descripción, probabilidad, impacto, severidad, mitigación.
- Métricas: indicador, valor, umbral, estado, tendencia.

### Indicadores

Cada indicador debe incluir:

- Valor actual.
- Unidad.
- Periodo.
- Umbral o referencia.
- Estado (normal, atención, crítico).

No destaques más de tres indicadores por página.

### Código y comandos

- Usa bloque monoespaciado.
- Indica lenguaje o shell.
- No incluyas credenciales, tokens ni datos sensibles.
- Anonimiza IPs, nombres de host y rutas cuando sea necesario.
- Separa comando de salida.

## Reglas de contenido

- Distingue observación, inferencia y recomendación.
- No inventes métricas, logs ni resultados.
- Si falta evidencia, marca `[EVIDENCIA PENDIENTE: ...]`.
- No presentes como vulnerabilidad algo que no se probó.
- Declara el alcance real de las pruebas.
- No incluyas datos personales innecesarios.

## Criterios de calidad específicos

- El resumen ejecutivo se entiende sin leer el resto.
- Cada hallazgo es accionable.
- Las recomendaciones tienen criterio de cierre.
- Los diagramas son legibles al tamaño final.
- Las tablas caben en página o se dividen con encabezado repetido.
- La severidad es consistente con la escala definida.
- El documento permite reproducir el análisis.
