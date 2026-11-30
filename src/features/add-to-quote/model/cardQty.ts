import { createStore, useStore } from '@/shared/lib/store';

/**
 * Cantidad elegida en cada tarjeta (antes de agregarla). Compartida entre tarjetas del mismo producto
 * y con el filtro "¿Cuántas unidades necesitas?".
 */
export const cardQtyStore = createStore<Record<number, number>>({});
export const useCardQtys = () => useStore(cardQtyStore);
/** Cantidad válida entre 1 y lo que queda disponible (null = sin límite conocido). */
export const clampQty = (value: number, left: number | null) =>
  Math.max(1, Math.min(Math.floor(value) || 1, left === null ? 999999 : Math.max(1, left)));
export const cardQty = {
  set(id: number, value: number) { cardQtyStore.set(s => ({ ...s, [id]: Math.max(1, Math.floor(value) || 1) })); },
  setMany(ids: number[], value: number) { cardQtyStore.set(s => { const n = { ...s }; ids.forEach(id => { n[id] = value; }); return n; }); },
  reset(id?: number) { cardQtyStore.set(s => { if (id === undefined) return {}; const n = { ...s }; delete n[id]; return n; }); },
};
