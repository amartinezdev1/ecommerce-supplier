import type { Product } from './types';
import { baseCents, isListed, tiersOf } from './pricing';

/**
 * Productos para "relacionados": primero los de la misma categoría; si faltan, se completa con los más parecidos
 * (precio cercano, mismo tipo de precio por cantidad y si tienen o no escalas). Solo productos disponibles en la sucursal.
 */
export function relatedProducts(p: Product, products: Product[], branchId: string, limit = 10): Product[] {
  const price = (x: Product) => Math.max(1, baseCents(x, branchId));
  const hasTiers = tiersOf(p, branchId).length > 0;
  const score = (x: Product) =>
    (x.cat === p.cat ? 100 : 0)
    + ((x.priceLabel || 'mayorista') === (p.priceLabel || 'mayorista') ? 4 : 0)
    + (tiersOf(x, branchId).length > 0 === hasTiers ? 3 : 0)
    - Math.abs(Math.log(price(x) / price(p))) * 6;
  return products
    .filter(x => x.id !== p.id && isListed(x, branchId))
    .map(x => [x, score(x)] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([x]) => x);
}
