/** Direcciones de la tienda. */
export const routes = {
  home: '/',
  shop: '/tienda',
  offers: '/ofertas',
  news: '/novedades',
  best: '/mas-vendidos',
  favorites: '/favoritos',
  search: (q: string) => `/buscar?q=${encodeURIComponent(q)}`,
  admin: '/admin',
  access: (returnTo: string) => `/acceso?return_to=${encodeURIComponent(returnTo)}`,
};
