# ADR 0009: Estrategia de almacenamiento de documentos en producción

- **Estado:** Aceptado
- **Fecha:** 2026-11-30
- **Contexto:** El sistema almacena documentos PDF obligatorios por postulación (certificado de notas extendido, horario actual y hoja de vida) y adjuntos salientes en `StorageService` (`apps/backend/src/storage/storage.service.ts`). En despliegues con contenedores efímeros (como Railway), el sistema de archivos local del contenedor se pierde en cada redeploy si no existe un volumen persistente o almacenamiento de objetos externo.

## Decisión
1. **Puerto abstracto `StorageService`:** Mantener la interfaz actual de `StorageService` (`savePdf`, `readPdf`, `deleteFile`) como único punto de acoplamiento para los módulos de negocio (`ApplicationsModule`, `DocumentsModule`, `AdminMailModule`).
2. **Despliegue inicial (MVP / Railway):** Utilizar almacenamiento en disco (`STORAGE_DIR`) montado sobre un **Volumen Persistente** de Railway (`/app/storage`) con respaldos periódicos, validando magia `%PDF-` y tamaño máximo (10 MB por archivo) antes de persistir, y calculando `checksum` SHA-256 en la tabla `Document`.
3. **Evolución a Object Storage (S3 / Cloudflare R2 / Railway Bucket):** Cuando se requiera escalado horizontal con múltiples réplicas del backend sin volumen compartido, implementar un segundo adaptador compatible con S3 detrás de `StorageService` activado por variable de entorno (`STORAGE_DRIVER=local|s3`), sin modificar controladores ni servicios de dominio.

## Consecuencias
- **Positivas:** Cero cambios en la API ni en la base de datos al migrar de volumen persistente a S3/R2; integridad verificable vía `checksum` SHA-256.
- **Riesgos y mitigaciones:** Un despliegue sin volumen montado perdería PDFs tras un redeploy; el checklist de pre-producción (`docs/operacion/pre-produccion.md`) exige verificar el montaje de `STORAGE_DIR` antes de abrir el entorno a usuarios reales.
