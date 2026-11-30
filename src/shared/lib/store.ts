import { useSyncExternalStore } from 'react';

/** Almacén mínimo con suscripción, para estado del navegador compartido entre componentes. */
export function createStore<T>(initial: T) {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(next: T | ((prev: T) => T)) {
      state = typeof next === 'function' ? (next as (prev: T) => T)(state) : next;
      listeners.forEach(l => l());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    initial,
  };
}
export type Store<T> = ReturnType<typeof createStore<T>>;

/** Lee un almacén desde React. En el servidor siempre devuelve el valor inicial. */
export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, () => store.initial);
}
