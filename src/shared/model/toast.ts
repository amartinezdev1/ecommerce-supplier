import { createStore } from '../lib/store';

/** Aviso flotante de la tienda (desaparece a los 4 segundos). */
export const toastStore = createStore<{ text: string; id: number } | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string) {
  toastStore.set({ text, id: Date.now() });
  clearTimeout(timer);
  timer = setTimeout(() => toastStore.set(null), 4000);
}
