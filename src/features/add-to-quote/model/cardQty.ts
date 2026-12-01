import { createStore, useStore } from '@/shared/lib/store';

/**
 * Cantidad elegida en cada tarjeta (antes de agregarla). Compartida entre tarjetas del mismo producto
 * y con el filtro "¿Cuántas unidades necesitas?".
 */
export const cardQtyStore = createStore<Record<number, number>>({});
export const useCardQtys = () => useStore(cardQtyStore);
/** Cantidad válida entre `min` (compra mínima pendiente, 1 por defecto) y lo que queda disponible (null = sin límite conocido). */
export const clampQty = (value: number, left: number | null, min = 1) =>
  Math.max(min, Math.min(Math.floor(value) || min, left === null ? 999999 : Math.max(min, left)));
export const cardQty = {
  set(id: number, value: number) { cardQtyStore.set(s => ({ ...s, [id]: Math.max(1, Math.floor(value) || 1) })); },
  setMany(ids: number[], value: number) { cardQtyStore.set(s => { const n = { ...s }; ids.forEach(id => { n[id] = value; }); return n; }); },
  reset(id?: number) { cardQtyStore.set(s => { if (id === undefined) return {}; const n = { ...s }; delete n[id]; return n; }); },
};
