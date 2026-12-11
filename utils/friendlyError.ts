/**
 * Convierte errores técnicos (casi siempre en inglés) en frases cortas en español
 * que cualquiera entiende. Si no reconoce el error, devuelve el texto de respaldo.
 */
export function friendlyError(err: unknown, fallback = 'Algo ha fallado. Inténtalo de nuevo.'): string {
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'Sin conexión a internet.';
  if (/failed to fetch|fetch failed|networkerror|network request failed|load failed|err_|econn|enotfound|socket/i.test(msg)) return 'No se pudo conectar con el servidor.';
  if (/abort|timed? ?out|timeout/i.test(msg)) return 'El servidor tardó demasiado en responder.';
  if (/\b429\b|too many|rate limit/i.test(msg)) return 'Demasiadas peticiones seguidas. Espera un minuto.';
  if (/\b(401|403)\b|unauthori[sz]ed|forbidden|api ?key/i.test(msg)) return 'Acceso denegado: revisa la clave de la API.';
  if (/\b404\b|not found/i.test(msg)) return 'No se encontraron datos para esto.';
  if (/\b5\d\d\b|bad gateway|service unavailable|internal server/i.test(msg)) return 'El proveedor de datos no responde ahora mismo.';
  if (/json|unexpected token|syntax/i.test(msg)) return 'El proveedor devolvió datos que no se entienden.';
  // si ya parece una frase en español, la dejamos tal cual
  if (msg && /[áéíóúñ¿¡]|\b(no|sin|error|el|la|de)\b/i.test(msg) && !/\b(the|is|of|to)\b/i.test(msg)) return msg;
  return fallback;
}
