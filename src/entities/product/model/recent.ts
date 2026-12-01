import { createStore, useStore } from '@/shared/lib/store';

/** Productos vistos recientemente (ids, el más reciente primero). Se guardan solo en este navegador. */
const KEY = 'rpm-recent-v1', MAX = 12;
export const recentStore = createStore<number[]>([]);

function save(ids: number[]) {
  recentStore.set(ids);
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* almacenamiento no disponible */ }
}
export const recent = {
  /** Carga la lista guardada (llamar en el navegador). */
  hydrate() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (Array.isArray(raw)) recentStore.set(raw.filter(x => Number.isInteger(x)).slice(0, MAX));
    } catch { /* lista dañada o sin almacenamiento */ }
  },
  visit(id: number) { save([id, ...recentStore.get().filter(x => x !== id)].slice(0, MAX)); },
  clear() { save([]); },
};
export const useRecent = () => useStore(recentStore);
