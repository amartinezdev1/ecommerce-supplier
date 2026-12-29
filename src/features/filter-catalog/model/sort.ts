import { bestSaving, tiersOf, unitAt, type Product } from '@/entities/product';

export type SortKey = 'recommended' | 'price-asc' | 'price-desc' | 'saving';
export const sortLabels: Record<SortKey, string> = { recommended: 'Recomendados', 'price-asc': 'Menor precio', 'price-desc': 'Mayor precio', saving: 'Mayor ahorro' };

/**
 * Ordena sin modificar la lista. Los precios se comparan a la cantidad que el cliente necesita (`need`, 0 = por unidad).
 * "Recomendados" pone primero el mejor precio a esa cantidad o, sin cantidad, los productos con precio por volumen.
 */
export function sortProducts(list: Product[], sort: SortKey, branchId: string, need: number) {
  const price = (p: Product) => unitAt(p, branchId, need || 1);
  const volume = (p: Product) => Number(tiersOf(p, branchId).length > 0);
  const compare: Record<SortKey, (a: Product, b: Product) => number> = {
    recommended: (a, b) => (need ? price(a) - price(b) : volume(b) - volume(a)),
    'price-asc': (a, b) => price(a) - price(b),
    'price-desc': (a, b) => price(b) - price(a),
    saving: (a, b) => bestSaving(b, branchId) - bestSaving(a, branchId),
  };
  return [...list].sort(compare[sort]);
}
