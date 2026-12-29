import { useMemo } from 'react';
import { createStore, useStore } from '@/shared/lib/store';
import { writeDraft } from '@/shared/lib/draft';

/** Cotización en preparación: cantidad por línea ("7" o, con color y talla, "7:Gris|M"). Se guarda en el navegador. */
export const cartStore = createStore<Record<string, number>>({});

type LineKey = number | string;
export const lineKey = (id: number, variant?: string) => (variant === undefined ? String(id) : `${id}:${variant}`);
export function parseLineKey(key: string): { id: number; variant?: string } {
  const i = key.indexOf(':');
  return i < 0 ? { id: Number(key) } : { id: Number(key.slice(0, i)), variant: key.slice(i + 1) };
}
/** Unidades por producto, sumando sus colores y tallas. */
export function unitsByProduct(c: Record<string, number>) {
  const units: Record<string, number> = {};
  for (const [key, qty] of Object.entries(c)) { const { id } = parseLineKey(key); units[id] = (units[id] || 0) + qty; }
  return units;
}

function save(next: Record<string, number>) {
  cartStore.set(next);
  writeDraft({ cart: next });
}
export const cart = {
  get: () => cartStore.get(),
  qty: (id: LineKey) => cartStore.get()[id] || 0,
  set(id: LineKey, qty: number) {
    const next = { ...cartStore.get() };
    if (qty <= 0) delete next[id]; else next[id] = qty;
    save(next);
  },
  add(id: LineKey, qty: number) { cart.set(id, cart.qty(id) + qty); },
  remove(id: LineKey) { cart.set(id, 0); },
  replace(next: Record<string, number>) { save({ ...next }); },
  /** Carga lo guardado sin volver a escribirlo. */
  hydrate(next: Record<string, number>) { cartStore.set(next); },
};

export const useCart = () => useStore(cartStore);
/** Unidades por producto (id), para existencias y escalones. */
export function useCartUnits() { const c = useCart(); return useMemo(() => unitsByProduct(c), [c]); }
export const useCartCount = () => Object.values(useStore(cartStore)).reduce((a, b) => a + b, 0);
/** Lista para la API de cálculo. */
export const cartItems = (c: Record<string, number>) => Object.entries(c).map(([key, qty]) => ({ ...parseLineKey(key), qty }));
