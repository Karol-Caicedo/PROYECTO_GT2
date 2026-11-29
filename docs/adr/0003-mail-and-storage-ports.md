# ADR 0003: Puertos para correo y almacenamiento de documentos

- **Estado:** Aceptado (implementación en fases 1 y 2)
- **Fecha:** 2026-11-28
- **Responsables:** Equipo del Sistema de Gestión de Pasantías

## Contexto

El sistema envía enlaces de recuperación de contraseña y almacena hojas de vida y
certificados en PDF. No queremos que la lógica de negocio dependa de un proveedor concreto ni
que los documentos queden expuestos por un servidor de archivos público.

## Decisión

- **Correo:** se define un puerto `MailService` en el backend. La implementación inicial usa
  **Resend** detrás de un adaptador. Si `RESEND_API_KEY` no está definida en desarrollo, se
  usa un adaptador de consola que imprime el enlace; nunca se registra en producción.
- **Almacenamiento:** se define un puerto `StorageService`. La implementación inicial guarda
  los archivos en un directorio privado local (`storage/`, ignorado por Git). Los documentos
  se sirven únicamente a su dueño o a un ADMIN, mediante endpoints autenticados; no se
  publican como archivos estáticos.
- **Validación de documentos:** solo PDF, máximo 5 MB, verificando el tipo real del archivo
  (firma binaria), no solo la extensión o el `Content-Type` del cliente.
- Las credenciales del proveedor de correo y la ruta de almacenamiento se leen de
  configuración tipada por entorno.

## Alternativas consideradas

- **Acoplar el dominio a Resend:** menos código inicial, pero dificulta pruebas y cambios de
  proveedor.
- **Guardar documentos en la base de datos:** simplifica la transacción, pero empeora el
  tamaño de la base y la operación de backups.
- **Servir `storage/` como carpeta pública:** fácil, pero rompe la confidencialidad de los
  documentos.

## Consecuencias

- El correo y el almacenamiento se pueden sustituir sin tocar los casos de uso.
- En desarrollo se puede probar la recuperación sin cuenta de Resend.
- El disco local no es adecuado para despliegues con varias instancias; en producción se
  necesitará un adaptador de almacenamiento de objetos y una política de retención.
- Los documentos requieren autorización a nivel de objeto en el servidor, además de los
  guards de UX del frontend.
