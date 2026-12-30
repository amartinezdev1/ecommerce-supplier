export function ownerEmail() { return (process.env.RPM_ADMIN_EMAIL || '').trim().toLowerCase(); }
/** Origen de APP_URL, o null si falta o no es una dirección válida. */
export function configuredOrigin() { try { return new URL(process.env.APP_URL).origin; } catch { return null; } }
export function originOf(request) {
  const configured = process.env.APP_URL;
  if (configured) return new URL(configured).origin;
  return new URL(request.url).origin;
}
export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== originOf(request)) throw Object.assign(new Error('Origen de solicitud inválido.'), { status: 403 });
}
export function safeReturnTo(value, fallback = '/?cuenta=1') {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  const u = new URL(value, 'https://rpm.local');
  if (u.origin !== 'https://rpm.local' || u.pathname.startsWith('/auth/') || u.pathname.startsWith('/acceso') || u.pathname.startsWith('/admin/acceso')) return fallback;
  return u.pathname + u.search + u.hash;
}
