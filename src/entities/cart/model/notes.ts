import { createStore, useStore } from '@/shared/lib/store';
import { writeDraft } from '@/shared/lib/draft';

/** Nota del cliente por producto (id), para la cotización en preparación. Se guarda en el navegador. */
export const notesStore = createStore<Record<string, string>>({});
export const notes = {
  set(id: number, text: string) {
    const next = { ...notesStore.get() };
    if (text) next[id] = text; else delete next[id];
    notesStore.set(next);
    writeDraft({ notes: next });
  },
  clear() { notesStore.set({}); writeDraft({ notes: {} }); },
  hydrate(next: Record<string, string>) { notesStore.set(next); },
};
export const useNotes = () => useStore(notesStore);
