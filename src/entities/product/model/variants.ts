import type { Product } from './types';

/** Color y talla elegidos. Un producto puede tener solo colores, solo tallas o ambos. */
export type Choice = { color?: string; size?: string };

export const hasVariants = (p: Product) => !!(p.colors?.length || p.sizes?.length);
/** Clave de la combinación, igual que en el servidor (lib/pricing.mjs): "Gris|M", "Gris|" o "|M". */
export const variantKey = (c: Choice) => `${c.color || ''}|${c.size || ''}`;
export const variantLabel = (key?: string) => (key || '').split('|').filter(Boolean).join(' · ');
/** Todas las combinaciones del producto, en el orden de administración. */
export const choicesOf = (p: Product): Choice[] =>
  (p.colors?.length ? p.colors.map(c => c.name) : [undefined]).flatMap(color => (p.sizes?.length ? p.sizes : [undefined]).map(size => ({ color, size })));
