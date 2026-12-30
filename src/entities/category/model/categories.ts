import { slugify } from '@/shared/lib/format';

export { categoriesOf, categoryBySlug, categoryColors } from '../../../../lib/categories.mjs';

/** Categoría de la tienda. Los productos la usan por su nombre (`cat`). */
export type Category = {
  id: string; name: string;
  /** Frase corta bajo el nombre. */
  note: string;
  /** Título en el carrusel de la portada. */
  title: string;
  /** Foto y color de fondo del cuadro de "Compra por categoría". */
  tile: string; color: string;
  /** Foto grande: carrusel de la portada y banner de la categoría. */
  photo: string;
  active: boolean;
  /** Direcciones anteriores, que siguen llevando a esta categoría. */
  slugs?: string[];
};
/** Foto de banner cuando la categoría no tiene una propia. */
export const DEFAULT_PHOTO = 'cat-hogar';
/** Dirección de una categoría en la tienda. */
export const categoryHref = (name: string) => `/tienda/${slugify(name)}`;
