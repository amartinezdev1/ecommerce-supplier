import { baseCents, inventoryOf, unitAt } from './pricing';
import type { Product } from './types';

/** Igual que en el servidor (lib/pricing.mjs): por defecto el producto suma unidades con su categoría. */
export const mixesCategory = (p: Product) => p.mixCategory !== false;
/** Compra mínima del producto (1 si no tiene). */
export const minQtyOf = (p: Product) => p.minQty || 1;
/** Fotos del producto: la principal y las adicionales. */
export const photosOf = (p: Product) => [p.photo, ...(p.photos || [])];

type Cart = Record<string, number>;

/** Productos de la misma categoría que suman para el escalón de `p` y ya están en la selección (sin contar `p`). */
export function poolOf(p: Product, products: Product[], cart: Cart, branchId: string) {
  if (!mixesCategory(p)) return [];
  return products.filter(o => o.id !== p.id && cart[o.id] > 0 && o.cat === p.cat && mixesCategory(o) && o.active && inventoryOf(o, branchId)?.enabled)
    .map(o => ({ product: o, qty: cart[o.id] }));
}

/**
 * Totales estimados de la selección por sucursal, con escalones por categoría como en el servidor.
 * `override` reemplaza la cantidad de un producto (por ejemplo, lo que se está por agregar).
 */
export function selectionTotals(products: Product[], cart: Cart, branchId: string, override?: { id: number; qty: number }) {
  const qtys: Cart = { ...cart };
  if (override) qtys[override.id] = override.qty;
  const lines = products.filter(p => qtys[p.id] > 0 && p.active && inventoryOf(p, branchId)?.enabled).map(p => ({ p, qty: qtys[p.id] }));
  const pooled: Record<string, number> = {};
  for (const { p, qty } of lines) if (mixesCategory(p)) pooled[p.cat] = (pooled[p.cat] || 0) + qty;
  let subtotalCents = 0, baseTotalCents = 0, units = 0;
  for (const { p, qty } of lines) {
    subtotalCents += unitAt(p, branchId, mixesCategory(p) ? pooled[p.cat] : qty) * qty;
    baseTotalCents += baseCents(p, branchId) * qty;
    units += qty;
  }
  return { subtotalCents, baseTotalCents, units, lines: lines.length };
}
