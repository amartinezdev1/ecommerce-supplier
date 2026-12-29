import type { Inventory, Product, Tier } from './types';

/** Inventario del producto en una sucursal. */
export const inventoryOf = (p: Product, branchId: string) => p.inventory?.[branchId];
/** Escalas de precio por cantidad válidas, de menor a mayor cantidad. */
export const tiersOf = (p: Product, branchId: string): Tier[] =>
  (inventoryOf(p, branchId)?.tiers || []).filter(t => t.priceCents > 0 && t.min > 1).sort((a, b) => a.min - b.min);
/** Precio por unidad en centavos. */
export const baseCents = (p: Product, branchId: string) => inventoryOf(p, branchId)?.priceCents ?? 0;
/** Precio por unidad en dólares. */
export const unitPrice = (p: Product, branchId: string) => baseCents(p, branchId) / 100;
/** Precio por unidad (centavos) que aplica al llevar `q` unidades. */
export const unitAt = (p: Product, branchId: string, q: number) => {
  let c = baseCents(p, branchId);
  for (const t of tiersOf(p, branchId)) if (q >= t.min) c = t.priceCents;
  return c;
};
/** Cantidad de la escala más alta (0 si no tiene precio por cantidad). */
export const topTier = (p: Product, branchId: string) => tiersOf(p, branchId).at(-1)?.min ?? 0;
/** Mayor ahorro por cantidad, en porcentaje entero. */
export const bestSaving = (p: Product, branchId: string) => {
  const base = baseCents(p, branchId);
  return Math.max(0, ...tiersOf(p, branchId).map(t => (base > 0 ? Math.round((1 - t.priceCents / base) * 100) : 0)));
};
/** Disponible para la sucursal (activo y habilitado). */
export const isListed = (p: Product, branchId: string) => p.active && !!inventoryOf(p, branchId)?.enabled;

/** Existencias del producto o, con `variant`, de esa combinación de color y talla (0 si no existe). */
const stockFor = (v: Inventory | undefined, variant?: string): number | null =>
  !v ? null : variant === undefined ? v.stock : v.stocks && Object.hasOwn(v.stocks, variant) ? v.stocks[variant] : 0;

/** Unidades que aún se pueden agregar: existencia menos lo que ya está en la cotización. null = sin confirmar. */
export function leftOf(p: Product, branchId: string, inCart: number, variant?: string): number | null {
  const v = inventoryOf(p, branchId), stock = stockFor(v, variant);
  if (v && !v.enabled) return 0;
  if (!v || stock === null) return null;
  return Math.max(0, stock - inCart);
}

export type AvailTone = 'muted' | 'out' | 'low' | 'ok';
export function availText(p: Product, branchId: string, inCart: number, variant?: string): [string, AvailTone] {
  const v = inventoryOf(p, branchId), l = leftOf(p, branchId, inCart, variant);
  if (!v) return ['Consulta disponibilidad', 'muted'];
  if (!v.enabled) return ['No disponible', 'out'];
  if (l === null) return ['Existencia por confirmar', 'muted'];
  if (l === 0) return [stockFor(v, variant)! > 0 ? 'Sin más disponibles' : 'Agotado', 'out'];
  return [`${l} ${l === 1 ? 'disponible' : 'disponibles'}`, l <= 5 ? 'low' : 'ok'];
}

/** Texto de existencias del detalle de producto. */
export function availability(p: Product, branchId: string) {
  const v = inventoryOf(p, branchId);
  if (!v?.enabled) return 'No disponible';
  if (v.stock === null) return 'Existencia por confirmar';
  if (v.stock === 0) return 'Agotado';
  return `${v.stock} disponibles`;
}

export type PriceKind = 'mayorista' | 'emprendedor' | 'unidad';
export const priceKind = (p: Product, branchId: string): PriceKind =>
  tiersOf(p, branchId).length ? (p.priceLabel === 'emprendedor' ? 'emprendedor' : 'mayorista') : 'unidad';
export type StockKind = 'existencia' | 'confirmar' | 'agotado';
export const stockKind = (p: Product, branchId: string): StockKind => {
  const s = inventoryOf(p, branchId)?.stock;
  return s === null || s === undefined ? 'confirmar' : s > 0 ? 'existencia' : 'agotado';
};
