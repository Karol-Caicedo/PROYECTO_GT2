# Tipografía

Sistema para elegir, combinar y jerarquizar tipografías en documentos profesionales. La tipografía no se elige por gusto: se elige por función, público y medio.

## 1. Selección de tipografías

### Criterios

1. **Legibilidad antes que personalidad.** El lector debe olvidar la fuente y leer el contenido.
2. **Coherencia con el propósito.** Un informe de auditoría no pide la misma voz que una propuesta creativa.
3. **Disponibilidad real.** Verifica que la fuente exista en el entorno o esté disponible para incrustar.
4. **Cobertura de glifos.** Asegura acentos, comillas tipográficas, símbolos y, si aplica, alfabeto extendido.
5. **Rendimiento en el formato final.** Algunas fuentes se comportan mal en DOCX o no se incrustan bien en PDF.
6. **Licencia.** No uses fuentes comerciales sin autorización.

### Clasificación funcional

| Familia | Uso recomendado | Riesgo |
| --- | --- | --- |
| Serif de texto | Cuerpo de documentos largos, académicos, institucionales | Puede verse pesada en pantalla a tamaños pequeños |
| Sans serif humanista | Cuerpo en pantalla, informes corporativos, documentación | Puede resultar genérica si se usa sin criterio |
| Sans serif geométrica | Títulos, portadas, documentos de producto | Mala legibilidad en bloques largos |
| Serif de display | Portadas y títulos breves | No usar en cuerpo |
| Monoespaciada | Código, datos técnicos, tablas de configuración | No usar en texto corrido |
| Slab serif | Informes con carácter editorial | Puede competir con las tablas |

### Ejemplos de combinaciones viables

No son obligatorias; son puntos de partida.

- **Sobria editorial**: Source Serif 4 para cuerpo + Inter para títulos y datos.
- **Técnica contemporánea**: IBM Plex Sans para títulos + IBM Plex Serif para cuerpo + IBM Plex Mono para código.
- **Académica clásica**: Libertinus Serif para cuerpo + Libertinus Sans para títulos y notas.
- **Corporativa neutra**: Lato para cuerpo + Montserrat para títulos, con moderación.
- **Institucional**: Georgia para cuerpo + Helvetica/Arial para títulos y tablas.
- **Documental**: Spectral para cuerpo + Archivo para títulos.

Evita combinar dos sans serif de personalidad similar o dos serif de display. El contraste debe ser evidente.

## 2. Combinaciones tipográficas

### Reglas

- Máximo dos familias por documento, salvo una monoespaciada justificada para código.
- Una familia para texto corrido, otra para títulos y elementos de datos.
- Si usas una sola familia, crea contraste con peso, tamaño y color, no con otra fuente.
- La fuente de títulos puede ser más expresiva; la de cuerpo debe ser neutra.
- No mezcles una fuente con personalidad fuerte en títulos y otra igual de fuerte en cuerpo.
- Verifica que las dos familias tengan altura de x compatible; si no, ajusta tamaño y alineación.

### Qué evitar

- Arial + Helvetica.
- Dos fuentes de la misma clasificación y peso visual.
- Fuentes de script o decorativas en documentos profesionales.
- Cambiar de familia entre secciones.
- Usar una fuente distinta para cada nivel de encabezado.

## 3. Jerarquías de títulos

Define una escala y respétala en todo el documento.

### Escala base recomendada (cuerpo 10,5–11 pt)

| Nivel | Tamaño | Peso | Interlineado | Uso |
| --- | --- | --- | --- | --- |
| Título de documento | 26–34 pt | Semibold/Bold | 1,1 | Portada |
| H1 | 18–22 pt | Semibold | 1,2 | Sección |
| H2 | 14–16 pt | Semibold | 1,25 | Subsección |
| H3 | 11,5–12,5 pt | Medium/Semibold | 1,3 | Encabezado menor |
| Cuerpo | 10,5–11 pt | Regular | 1,45–1,55 | Texto |
| Nota/fuente | 8,5–9,5 pt | Regular | 1,35 | Pie, fuente de figura |
| Cita larga | 10–10,5 pt | Regular/Cursiva | 1,4 | Cita en bloque |

- El salto entre H1 y H2 debe ser perceptible sin ser violento.
- No uses más de tres pesos distintos en un mismo nivel.
- Los títulos no se justifican.
- Evita versalitas en títulos largos.
- El título de sección puede llevar numeración; sé consistente en el formato.

## 4. Escalas tipográficas

### Escala modular

Elige una razón y aplica potencias:

- **1,125 (mayor segunda)**: documentos compactos, muchas secciones.
- **1,2 (tercera menor)**: informes estándar, buena para cuerpo 11 pt.
- **1,25 (tercera mayor)**: documentos con jerarquía marcada.
- **1,333 (cuarta)**: portadas y documentos con pocos niveles.
- **1,5 (quinta)**: solo para títulos de impacto; no para cuerpos extensos.

Ejemplo con base 11 pt y razón 1,2:

- Cuerpo: 11 pt
- H3: 13,2 pt
- H2: 15,8 pt
- H1: 19 pt
- Título de documento: 22,8–27,4 pt

### Reglas

- Redondea a medios puntos para evitar problemas de renderizado.
- La escala debe ser la misma en todo el documento.
- Si el documento es muy corto, reduce el número de niveles, no la calidad de la escala.
- En pantalla, aumenta el cuerpo 0,5–1 pt respecto a impresión.

## 5. Pesos y estilos

- **Regular**: cuerpo.
- **Medium**: énfasis suave, encabezados menores, etiquetas.
- **Semibold**: títulos y cifras destacadas.
- **Bold**: reservado para énfasis real y títulos de portada.
- **Cursiva**: títulos de obras, términos extranjeros, énfasis puntual. No para párrafos completos salvo citas.
- **Versalitas**: siglas, nombres de autores en bibliografía, etiquetas. Con moderación.

Evita:

- Bold en párrafos completos.
- Subrayado para énfasis (confunde con enlace).
- Cursiva y bold simultáneos sin necesidad.
- Mayúsculas sostenidas en frases largas.

## 6. Interlineado

- Cuerpo en pantalla: 1,5–1,6.
- Cuerpo en impresión: 1,15–1,35.
- Títulos: 1,1–1,25.
- Tablas: 1,15–1,3.
- Notas: 1,3–1,4.
- Citas en bloque: 1,35–1,45.

El interlineado debe crecer cuando la medida de línea es más ancha, para que el ojo no salte de línea. En columnas estrechas, reduce ligeramente el interlineado pero nunca por debajo de 1,3.

## 7. Legibilidad

### Medida de línea

- Ideal: 60–75 caracteres por línea.
- Aceptable: 45–90.
- Por debajo de 40: líneas demasiado cortas, lectura entrecortada.
- Por encima de 95: el ojo pierde el retorno de línea.

### Contraste y tamaño

- Cuerpo mínimo en impresión: 9,5 pt.
- Cuerpo mínimo en pantalla: 11 pt.
- Notas mínimas: 8 pt en impresión, 9 pt en pantalla.
- No uses gris claro para texto principal.
- Asegura contraste suficiente; el texto debe superar las recomendaciones de accesibilidad.

### Alineación

- Izquierda en bandera: opción segura para la mayoría de documentos.
- Justificado: solo con control de partición y separación; evita en columnas estrechas.
- Centrado: solo títulos breves, portadas y pies de figura.
- Derecha: solo datos numéricos y etiquetas.

### Viudas y huérfanas

- Evita líneas sueltas al inicio o al final de página.
- Controla el salto de página antes de títulos.
- No dejes un título al final de página sin al menos dos líneas de texto debajo.
- Revisa tablas y figuras que se parten entre páginas.

## 8. Compatibilidad de fuentes

- Verifica que la fuente esté instalada antes de exportar.
- En PDF, incrusta todas las fuentes.
- En DOCX, usa fuentes disponibles en el sistema del destinatario o declara sustituciones.
- En LaTeX/Typst, usa paquetes o archivos locales verificados.
- Comprueba que la fuente tenga todos los glifos necesarios: acentos, comillas, guiones, símbolos, flechas, unidades.
- Evita fuentes variables si la cadena de exportación no las soporta.
- Prueba una página con títulos, cuerpo, tabla, nota y código antes de componer todo el documento.

## 9. Lista de control tipográfica

- ¿Hay como máximo dos familias?
- ¿La escala es consistente en todo el documento?
- ¿La medida de línea está entre 60 y 75 caracteres?
- ¿El interlineado corresponde al medio y al tamaño?
- ¿Los títulos tienen espacio antes mayor que después?
- ¿Las notas y fuentes son legibles?
- ¿Las fuentes están incrustadas o disponibles?
- ¿Se revisaron viudas, huérfanas y particiones?
