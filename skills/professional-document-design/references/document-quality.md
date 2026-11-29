# Calidad documental

Sistema de auditoría para revisar un documento antes de entregarlo. Aplica a cualquier formato. Cada verificación debe poder responderse con evidencia, no con impresión subjetiva.

## 1. Cómo usar esta auditoría

1. Ejecuta la revisión de contenido antes que la visual.
2. Corrige en orden: errores graves, errores medios, mejoras.
3. No entregues un documento con fallos graves abiertos.
4. Si no puedes verificar algo, decláralo explícitamente.
5. Registra las correcciones aplicadas y las pendientes.

### Escala de severidad

| Nivel | Definición | Acción |
| --- | --- | --- |
| Crítico | Afecta exactitud, integridad o legalidad | Bloquea la entrega |
| Alto | Afecta comprensión o credibilidad | Corregir antes de entregar |
| Medio | Afecta legibilidad o consistencia | Corregir si es posible |
| Bajo | Mejora estética | Opcional |

## 2. Ortografía

- [ ] Revisión ortográfica automatizada ejecutada.
- [ ] Nombres propios verificados.
- [ ] Términos técnicos verificados.
- [ ] Acentos y diéresis correctos.
- [ ] Comillas, guiones y rayas tipográficas consistentes.
- [ ] Siglas definidas en su primera aparición.
- [ ] Unidades y símbolos escritos correctamente.
- [ ] No hay palabras duplicadas ni omitidas.

## 3. Gramática

- [ ] Concordancia de género y número.
- [ ] Tiempos verbales consistentes.
- [ ] Oraciones completas.
- [ ] Sin ambigüedad pronominal.
- [ ] Preposiciones y régimen correctos.
- [ ] Puntuación coherente.
- [ ] Sin muletillas ni repeticiones innecesarias.
- [ ] Sin frases truncadas por edición.

## 4. Coherencia

- [ ] Una sola voz y un solo registro.
- [ ] Terminología uniforme.
- [ ] Formato de fechas, cifras y unidades uniforme.
- [ ] Nombres de secciones consistentes entre índice y cuerpo.
- [ ] Referencias cruzadas correctas.
- [ ] Conclusiones responden a los objetivos planteados.
- [ ] No hay contradicciones internas.
- [ ] El nivel de detalle es homogéneo entre secciones.

## 5. Exactitud

- [ ] Cifras verificadas contra la fuente.
- [ ] Cálculos y totales comprobados.
- [ ] Fechas y periodos correctos.
- [ ] Nombres de personas, cargos y organizaciones verificados.
- [ ] Normas y versiones citadas correctamente.
- [ ] Referencias bibliográficas reales y verificables.
- [ ] Datos pendientes marcados de forma visible.
- [ ] Supuestos declarados.

## 6. Consistencia visual

- [ ] Misma retícula en todas las páginas.
- [ ] Márgenes uniformes.
- [ ] Estilos de título aplicados de forma consistente.
- [ ] Paleta usada con las mismas funciones.
- [ ] Tipografías y tamaños uniformes.
- [ ] Estilo de tablas homogéneo.
- [ ] Estilo de figuras homogéneo.
- [ ] Encabezados y pies estables.

## 7. Jerarquía

- [ ] El título principal domina sin exageración.
- [ ] Los niveles H1/H2/H3 se distinguen con claridad.
- [ ] No hay saltos de nivel.
- [ ] El cuerpo no compite con los títulos.
- [ ] Las notas y fuentes se leen como nivel secundario.
- [ ] El lector puede recorrer el documento en diagonal y entender la estructura.
- [ ] Cada página tiene un punto de entrada claro.

## 8. Márgenes y saltos de página

- [ ] Márgenes dentro de los valores definidos.
- [ ] Ningún texto invade encabezado, pie o borde.
- [ ] Sin títulos huérfanos al final de página.
- [ ] Sin líneas viudas o huérfanas.
- [ ] Sin páginas en blanco accidentales.
- [ ] Sin secciones que empiecen a mitad de página sin intención.
- [ ] Saltos de página deliberados y consistentes.
- [ ] Portada sin numeración cuando corresponde.

## 9. Tablas

- [ ] Cada tabla tiene número y título.
- [ ] Encabezados claros y con unidades.
- [ ] Alineación correcta por tipo de dato.
- [ ] Sin líneas verticales innecesarias.
- [ ] Sin celdas vacías sin explicación.
- [ ] Encabezado repetido si cruza páginas.
- [ ] La tabla cabe en el ancho de página.
- [ ] Fuente citada si no es propia.
- [ ] Los totales cuadran.

## 10. Imágenes y figuras

- [ ] Resolución suficiente para impresión (300 ppp recomendado).
- [ ] Sin pixelación ni compresión visible.
- [ ] Número y título presentes.
- [ ] Fuente citada.
- [ ] Legibles en blanco y negro si aplica.
- [ ] Texto dentro de la figura legible al tamaño final.
- [ ] Sin deformación por cambio de proporción.
- [ ] Ubicadas cerca de su primera referencia en el texto.
- [ ] Estilo gráfico consistente.

## 11. Encabezados y pies de página

- [ ] Contenido correcto y actualizado.
- [ ] No se repite información innecesaria.
- [ ] Alineación consistente.
- [ ] Tipografía y tamaño secundarios.
- [ ] No invaden el área de texto.
- [ ] Numeración correcta y continua.
- [ ] La portada sigue la regla definida.

## 12. Numeración

- [ ] Páginas numeradas de forma continua.
- [ ] Índice coincide con la paginación real.
- [ ] Secciones y subsecciones numeradas correctamente.
- [ ] Tablas y figuras numeradas por tipo.
- [ ] Ecuaciones numeradas si aplica.
- [ ] Anexos rotulados correctamente.
- [ ] Referencias cruzadas apuntan a números existentes.

## 13. Calidad de exportación

### PDF

- [ ] Fuentes incrustadas.
- [ ] Sin enlaces rotos.
- [ ] Sin texto convertido en imagen.
- [ ] Marcadores o índice navegable si aplica.
- [ ] Metadatos correctos (título, autor).
- [ ] Tamaño de archivo razonable.
- [ ] Impresión de prueba revisada.
- [ ] Colores dentro del perfil esperado.

### DOCX

- [ ] Estilos aplicados, no formato manual.
- [ ] Fuentes disponibles en el sistema destino.
- [ ] Tablas e imágenes no se desplazan al abrir.
- [ ] Numeración automática correcta.
- [ ] Control de cambios y comentarios resueltos.
- [ ] Propiedades del documento actualizadas.

### Markdown

- [ ] Estructura de encabezados correcta.
- [ ] Enlaces válidos.
- [ ] Bloques de código con lenguaje declarado.
- [ ] Tablas bien formadas.
- [ ] Sin HTML innecesario.
- [ ] Renderiza bien en el visor objetivo.

### Typst / LaTeX

- [ ] Compila sin errores.
- [ ] Sin advertencias críticas.
- [ ] Fuentes disponibles.
- [ ] Referencias y citas resueltas.
- [ ] Sin overfull boxes graves.
- [ ] PDF resultante revisado.

## 14. Criterios de aprobación

### Aprobado

- Ningún fallo crítico o alto abierto.
- Todos los elementos obligatorios presentes.
- Documento legible, coherente y consistente.
- Exportación verificada.

### Aprobado con observaciones

- Fallos medios documentados.
- Sin impacto en exactitud ni comprensión.
- Plan de corrección indicado.

### Rechazado

- Cualquier fallo crítico: datos falsos, referencias inventadas, plagio, cifras incorrectas, documento incompleto.
- Fallos altos que impiden comprender o usar el documento.
- Exportación defectuosa no corregida.

## 15. Plantilla de informe de auditoría

```
Documento: [nombre]
Versión: [fecha/versión]
Formato: [DOCX/PDF/MD/Typst/LaTeX]

Resultado: [Aprobado / Aprobado con observaciones / Rechazado]

Hallazgos críticos:
- [descripción, ubicación, corrección]

Hallazgos altos:
- [descripción, ubicación, corrección]

Hallazgos medios:
- [descripción, ubicación, corrección]

Pendientes no verificables:
- [qué no se pudo comprobar y por qué]

Verificaciones ejecutadas:
- [herramienta o revisión concreta]
```

## 16. Regla final

No afirmes que un documento está revisado si no ejecutaste las comprobaciones. Es preferible entregar con una lista explícita de pendientes que declarar una calidad que no existe.
