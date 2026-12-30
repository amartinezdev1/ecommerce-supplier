import { slugify } from '@/shared/lib/format';

/** Direcciones de la tienda. */
export const routes = {
  home: '/',
  shop: '/tienda',
  quote: '/cotizacion',
  quoteTracking: (id: string) => `/cotizacion/seguimiento/${id}`,
  product: (p: { id: number; cat: string; name: string }) => `/${slugify(p.cat) || 'sin-categoria'}/${slugify(p.name) || 'producto'}/${p.id}`,
  offers: '/ofertas',
  news: '/novedades',
  best: '/mas-vendidos',
  favorites: '/favoritos',
  search: (q: string) => `/buscar?q=${encodeURIComponent(q)}`,
  admin: '/admin',
  adminAccess: (returnTo: string) => `/admin/acceso?return_to=${encodeURIComponent(returnTo)}`,
  access: (returnTo: string) => `/acceso?return_to=${encodeURIComponent(returnTo)}`,
};
