import { parseLineKey, unitsByProduct } from '@/entities/cart';
import { choicesOf, hasVariants, inventoryOf, isListed, poolOf, tiersOf, unitAt, variantKey, type Choice, type Product, type Tier } from '@/entities/product';

type Cart = Record<string, number>;
/** Una fila de la tabla: la cantidad de una combinación de color y talla (o del producto, si no tiene). */
export type QuoteRow = { key: string; choice: Choice; qty: number; stock: number };
export type QuoteGroup = {
  product: Product; rows: QuoteRow[]; units: number; unitCents: number;
  /** Siguiente precio, unidades que faltan, avance (0 a 1) y si alcanzan las existencias de estas filas. */
  next: { tier: Tier; missing: number; progress: number; reachable: boolean } | null;
};

/** Existencias de una combinación; por confirmar = sin límite conocido. */
export function stockOf(p: Product, branchId: string, choice: Choice) {
  const v = inventoryOf(p, branchId);
  if (!v?.enabled) return 0;
  const stock = hasVariants(p) ? v.stocks?.[variantKey(choice)] : v.stock;
  return stock === null ? 999999 : stock ?? 0;
}
export const rowKey = (p: Product, choice: Choice) => (hasVariants(p) ? `${p.id}:${variantKey(choice)}` : String(p.id));

/** Agrupa la cotización por producto. Las líneas que ya no son válidas quedan fuera: el servidor las señala aparte. */
export function groupQuote(cart: Cart, products: Product[], branchId: string): QuoteGroup[] {
  const units = unitsByProduct(cart), groups = new Map<number, QuoteGroup>();
  for (const [key, qty] of Object.entries(cart)) {
    const { id, variant } = parseLineKey(key), product = products.find(p => p.id === id);
    if (!product || !isListed(product, branchId) || hasVariants(product) !== (variant !== undefined)) continue;
    const choice = variant === undefined ? {} : choicesOf(product).find(c => variantKey(c) === variant);
    if (!choice) continue;
    if (!groups.has(id)) groups.set(id, { product, rows: [], units: 0, unitCents: 0, next: null });
    const group = groups.get(id)!;
    group.rows.push({ key, choice, qty, stock: stockOf(product, branchId, choice) });
    group.units += qty;
  }
  for (const g of groups.values()) {
    const counted = g.units + poolOf(g.product, products, units, branchId).reduce((s, x) => s + x.qty, 0);
    g.unitCents = unitAt(g.product, branchId, counted);
    const tier = tiersOf(g.product, branchId).find(t => t.min > counted);
    const room = g.rows.reduce((s, r) => s + Math.max(0, r.stock - r.qty), 0);
    if (tier) g.next = { tier, missing: tier.min - counted, progress: counted / tier.min, reachable: room >= tier.min - counted };
  }
  return [...groups.values()];
}

/** Combinaciones que se pueden elegir: con existencias y que no estén ya en otra fila. */
export const openChoices = (g: QuoteGroup, branchId: string, except?: QuoteRow) =>
  choicesOf(g.product).filter(c => stockOf(g.product, branchId, c) > 0 && !g.rows.some(r => r !== except && r.key === rowKey(g.product, c)));

/** Completa el siguiente precio repartiendo lo que falta entre las filas, de la última a la primera. */
export function reachNext(cart: Cart, g: QuoteGroup): Cart {
  const next = { ...cart };
  let missing = g.next?.missing || 0;
  for (const r of [...g.rows].reverse()) { const n = Math.min(missing, Math.max(0, r.stock - r.qty)); next[r.key] = r.qty + n; missing -= n; }
  return next;
}

/** Cambia el color o la talla de una fila sin moverla de lugar. */
export function changeRow(cart: Cart, g: QuoteGroup, row: QuoteRow, choice: Choice, branchId: string): Cart {
  const qty = Math.max(1, Math.min(row.qty, stockOf(g.product, branchId, choice)));
  return Object.fromEntries(Object.entries(cart).map(([key, n]) => (key === row.key ? [rowKey(g.product, choice), qty] : [key, n])));
}

/** Vuelve a poner una fila quitada en el lugar donde estaba. */
export function restoreRow(cart: Cart, key: string, qty: number, index: number): Cart {
  const entries = Object.entries(cart);
  entries.splice(index, 0, [key, qty]);
  return Object.fromEntries(entries);
}
