import { inventoryOf } from './pricing';
import type { Product } from './types';

/** Desde cuántas unidades se avisa que falta poco: por producto y por combinación de color y talla. */
export const LOW_STOCK = 5;
export const LOW_VARIANT = 3;

/** Una existencia que se cuenta aparte. `key` es la misma de las líneas: "7" o "7:Gris|M". */
export type StockRow = { key: string; product: Product; variant?: string; stock: number | null };
export function stockRows(products: Product[], branchId: string): StockRow[] {
  return products.flatMap((product): StockRow[] => {
    const v = inventoryOf(product, branchId);
    if (!v) return [];
    return v.stocks ? Object.entries(v.stocks).map(([variant, stock]) => ({ key: `${product.id}:${variant}`, product, variant, stock })) : [{ key: String(product.id), product, stock: v.stock }];
  });
}
export const isLow = (r: Pick<StockRow, 'stock' | 'variant'>) => r.stock !== null && r.stock <= (r.variant === undefined ? LOW_STOCK : LOW_VARIANT);
/** Unidades que faltan para cubrir lo que piden las cotizaciones por responder. */
export const missingOf = (r: StockRow, asked: Record<string, number>) => (r.stock === null ? 0 : Math.max(0, (asked[r.key] || 0) - r.stock));
