'use client';
import { useEffect, type ReactNode } from 'react';
import { CatalogProvider, type Catalog } from '@/entities/catalog';
import { cart, notes } from '@/entities/cart';
import { favorites } from '@/entities/favorite';
import { readDraft } from '@/shared/lib/draft';

/** Carga la cotización y los favoritos guardados en el navegador (después de la primera vista). */
function DraftHydrator() {
  useEffect(() => {
    const draft = readDraft();
    if (draft.cart) cart.hydrate(draft.cart);
    if (draft.notes) notes.hydrate(draft.notes);
    if (draft.favorites) favorites.hydrate(draft.favorites);
  }, []);
  return null;
}

export function StoreProviders({ catalog, branch, children }: { catalog: Catalog; branch: number | null; children: ReactNode }) {
  return (
    <CatalogProvider initial={catalog} initialBranch={branch}>
      <DraftHydrator />
      {children}
    </CatalogProvider>
  );
}
