import { createStore, useStore } from '@/shared/lib/store';
import { writeDraft } from '@/shared/lib/draft';

/** Cotización en preparación: cantidad por id de producto. Se guarda en el navegador. */
export const cartStore = createStore<Record<string, number>>({});

function save(next: Record<string, number>) {
  cartStore.set(next);
  writeDraft({ cart: next });
}
export const cart = {
  get: () => cartStore.get(),
  qty: (id: number) => cartStore.get()[id] || 0,
  set(id: number, qty: number) {
    const next = { ...cartStore.get() };
    if (qty <= 0) delete next[id]; else next[id] = qty;
    save(next);
  },
  add(id: number, qty: number) { cart.set(id, cart.qty(id) + qty); },
  remove(id: number) { cart.set(id, 0); },
  replace(next: Record<string, number>) { save({ ...next }); },
  /** Carga lo guardado sin volver a escribirlo. */
  hydrate(next: Record<string, number>) { cartStore.set(next); },
};

export const useCart = () => useStore(cartStore);
export const useCartCount = () => Object.values(useStore(cartStore)).reduce((a, b) => a + b, 0);
/** Lista para la API de cálculo. */
export const cartItems = (c: Record<string, number>) => Object.entries(c).map(([id, qty]) => ({ id: Number(id), qty }));
