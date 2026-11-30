import { slugify } from '@/shared/lib/format';

/** Categorías oficiales de RPM, en el orden en que se muestran. */
export const categories = ['Muebles', 'Hogar y decoración', 'Cocina', 'Limpieza', 'Ropa y boutique', 'Niños y juguetería', 'Belleza y cuidado personal', 'Accesorios', 'Electrónica y tecnología'];
export const categoryNotes: Record<string, string> = {
  'Muebles': 'Sala, dormitorio y oficina',
  'Hogar y decoración': 'Iluminación, plantas y detalles para tu hogar',
  'Ropa y boutique': 'Dama y ropa interior',
};
/** Fotografías de ambiente por categoría (Unsplash, ver ASSETS.md): carrusel del inicio y banner de la tienda. */
export const categoryScenes: { img: string; cat: string; title: string }[] = [
  { img: 'cat-hogar', cat: 'Muebles', title: 'Muebles para cada espacio' },
  { img: 'cat-decoracion', cat: 'Hogar y decoración', title: 'Detalles para tu hogar' },
  { img: 'cat-cocina', cat: 'Cocina', title: 'Todo para tu cocina' },
  { img: 'cat-limpieza', cat: 'Limpieza', title: 'Limpieza del día a día' },
  { img: 'cat-moda', cat: 'Ropa y boutique', title: 'Ropa para dama' },
  { img: 'cat-bebes', cat: 'Niños y juguetería', title: 'Juguetes y esenciales' },
  { img: 'cat-belleza', cat: 'Belleza y cuidado personal', title: 'Tu rutina de cuidado' },
  { img: 'cat-accesorios', cat: 'Accesorios', title: 'Detalles que completan' },
  { img: 'cat-electronica', cat: 'Electrónica y tecnología', title: 'Tecnología para tu día' },
];
/** Fotografías de estudio con fondo de color por categoría (cuadros de "Compra por categoría"). */
export const categoryTiles: Record<string, { img: string; color: string }> = {
  'Muebles': { img: 'tile-hogar', color: '#8cb6d6' },
  'Hogar y decoración': { img: 'tile-decoracion', color: '#1f8a8a' },
  'Cocina': { img: 'tile-cocina', color: '#e0663a' },
  'Limpieza': { img: 'tile-limpieza', color: '#9fe3d6' },
  'Ropa y boutique': { img: 'tile-ropa', color: '#e9b730' },
  'Niños y juguetería': { img: 'tile-bebes', color: '#9cc3d5' },
  'Belleza y cuidado personal': { img: 'tile-belleza', color: '#efc4a8' },
  'Accesorios': { img: 'tile-accesorios', color: '#c8382d' },
  'Electrónica y tecnología': { img: 'tile-electronica', color: '#f2c230' },
};
export const categoryColors = ['#5fae7b', '#e9a23b', '#b8423a', '#7a6fd0', '#e27d9b', '#3f8fc4'];

/** Las categorías oficiales primero y luego las que usen los productos. */
export function allCategories(used: Iterable<string>) {
  const extra = [...new Set(used)].filter(c => c && !categories.includes(c));
  return [...categories, ...extra];
}
/** Dirección de una categoría en la tienda. */
export const categoryHref = (cat: string) => `/tienda/${slugify(cat)}`;
/** Busca la categoría que corresponde a un slug (entre las oficiales y las usadas). */
export const categoryFromSlug = (slug: string, used: Iterable<string>) => allCategories(used).find(c => slugify(c) === slug) || null;
