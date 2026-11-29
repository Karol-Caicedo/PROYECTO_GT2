# Sistema de vacantes y postulaciones a pasantías

## Cómo abrirlo
Opción recomendada, dentro de esta carpeta: `python -m http.server 8000` y entra a http://localhost:8000
(También puede abrirse con doble clic en `index.html` en un navegador actualizado.)

## Cuentas de demostración (cámbialas antes de mostrarlo a usuarios reales)
| Rol | Usuario | Contraseña |
|---|---|---|
| Docente (administrador) | docente | Docente2026 |
| Estudiante | estudiante1 | Estudiante2026 |
| Estudiante | estudiante2 | Estudiante2026 |

Las empresas, vacantes y estudiantes iniciales son ficticios.

## Recorrido de prueba
1. estudiante1: registrar promedio, autorizar datos y cargar hoja de vida y certificado (PDF).
2. docente: Estudiantes → Revisar → verificar promedio.
3. docente: Vacantes → Consultar y comparar → Postular a la empresa.
4. docente: marcar "Aprobado" y registrar al seleccionado.
5. estudiante1: ver el semáforo en "Mis postulaciones".

## Reglas aplicadas (confírmenlas con Proyección Social)
Para postular: vacante abierta, misma carrera, autorización de datos, hoja de vida y certificado,
promedio verificado y, si la vacante lo exige, promedio mínimo.
Para registrar al seleccionado: postulación aprobada y promedio verificado. Uno por vacante.

## Limitaciones: es un prototipo, no está listo para datos reales
- No hay servidor ni base de datos central: la información queda en el navegador de cada equipo.
  Docente y estudiante deben usar el mismo navegador y computador.
- Las contraseñas se guardan cifradas con hash, pero los controles de acceso se ejecutan en el navegador
  y alguien con conocimientos técnicos puede saltárselos.
- Para uso real se necesita un backend con base de datos, autenticación y permisos en el servidor,
  y almacenamiento privado de los documentos.
