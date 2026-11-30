import { createStore, useStore } from '@/shared/lib/store';
import { writeDraft } from '@/shared/lib/draft';

/** Productos marcados con el corazón. Se guardan en el navegador. */
export const favoritesStore = createStore<number[]>([]);
export const favorites = {
  toggle(id: number) {
    const now = favoritesStore.get();
    const next = now.includes(id) ? now.filter(x => x !== id) : [...now, id];
    favoritesStore.set(next);
    writeDraft({ favorites: next });
  },
  hydrate(next: number[]) { favoritesStore.set(next); },
};
export const useFavorites = () => useStore(favoritesStore);
