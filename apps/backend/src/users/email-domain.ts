/**
 * Devuelve el dominio normalizado de un correo, o null si no tiene forma
 * válida. No sustituye a la validación de formato; se usa para la política
 * de dominios permitidos.
 */
export function emailDomain(email: string): string | null {
  const at = email.lastIndexOf('@');

  if (at <= 0 || at === email.length - 1) {
    return null;
  }

  return email.slice(at + 1).trim().toLowerCase();
}

/**
 * Comprueba si el dominio del correo está en la lista permitida. La
 * comparación es exacta y sin distinguir mayúsculas: no se aceptan
 * subdominios ni coincidencias parciales.
 */
export function isAllowedEmailDomain(
  email: string,
  allowedDomains: readonly string[],
): boolean {
  const domain = emailDomain(email);

  if (!domain) {
    return false;
  }

  return allowedDomains.some(
    (allowed) => allowed.trim().toLowerCase() === domain,
  );
}
