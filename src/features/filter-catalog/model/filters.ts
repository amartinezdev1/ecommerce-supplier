import { leftOf, priceKind, stockKind, tiersOf, unitPrice, type PriceKind, type Product, type StockKind } from '@/entities/product';

/** Filtros de la barra lateral de la tienda. */
export type Filters = {
  priceKinds: PriceKind[];
  stockKinds: StockKind[];
  minPrice: number | null;
  maxPrice: number | null;
  /** "¿Cuántas unidades necesitas?" (0 = sin cantidad). */
  need: number;
  /** "Precio mayorista para": productos con escala de al menos esta cantidad (0 = cualquiera). */
  tierMin: number;
};
export const emptyFilters: Filters = { priceKinds: [], stockKinds: [], minPrice: null, maxPrice: null, need: 0, tierMin: 0 };
export type FilterGroup = 'priceKinds' | 'stockKinds' | 'price' | 'need' | 'tier';

const topTier = (p: Product, b: string) => tiersOf(p, b).at(-1)?.min ?? 0;

/**
 * Aplica los filtros. `skip` ignora un grupo: así cada opción cuenta cuántos productos quedarían
 * al elegirla, respetando los demás filtros activos.
 */
export function applyFilters(list: Product[], f: Filters, branchId: string, cart: Record<string, number>, skip?: FilterGroup) {
  return list.filter(p => {
    if (skip !== 'priceKinds' && f.priceKinds.length && !f.priceKinds.includes(priceKind(p, branchId))) return false;
    if (skip !== 'stockKinds' && f.stockKinds.length && !f.stockKinds.includes(stockKind(p, branchId))) return false;
    if (skip !== 'price') {
      const price = unitPrice(p, branchId);
      if (f.minPrice !== null && price < f.minPrice) return false;
      if (f.maxPrice !== null && price > f.maxPrice) return false;
    }
    if (skip !== 'need' && f.need) { const l = leftOf(p, branchId, cart[p.id] || 0); if (l !== null && l < f.need) return false; }
    if (skip !== 'tier' && f.tierMin && topTier(p, branchId) < f.tierMin) return false;
    return true;
  });
}
/** Cantidad de filtros activos (para el botón "Filtros" en celular). */
export const activeCount = (f: Filters) =>
  f.priceKinds.length + f.stockKinds.length + (f.minPrice !== null || f.maxPrice !== null ? 1 : 0) + (f.need ? 1 : 0) + (f.tierMin ? 1 : 0);
