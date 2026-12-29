import { routes } from '@/shared/config/routes';
export const trackingHref = (id: string, token: string) => `${routes.quoteTracking(id)}#acceso=${encodeURIComponent(token)}`;
export function rememberAccess(id: string, token: string) {
  try { sessionStorage.setItem(`rpm-quote-access:${id}`, token); } catch { /* El enlace privado sigue funcionando. */ }
}
export function readAccess(id: string) {
  try { return sessionStorage.getItem(`rpm-quote-access:${id}`) || ''; } catch { return ''; }
}
