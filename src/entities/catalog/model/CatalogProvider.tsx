'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '@/shared/api';
import { readDraft, writeDraft } from '@/shared/lib/draft';
import type { Catalog } from './types';

import { BRANCH_COOKIE } from './constants';

type Value = Catalog & {
  branchIndex: number;
  branchId: string;
  branch: Catalog['config']['branches'][number] | undefined;
  setBranchIndex: (index: number) => void;
  refresh: () => Promise<Catalog>;
};
const Ctx = createContext<Value | null>(null);

/**
 * Catálogo compartido y sucursal elegida.
 * El servidor entrega el catálogo inicial y la sucursal (cookie) para que la primera vista ya tenga precios correctos.
 */
export function CatalogProvider({ initial, initialBranch, children }: { initial: Catalog; initialBranch: number | null; children: ReactNode }) {
  const [catalog, setCatalog] = useState(initial);
  const [branchIndex, setIndex] = useState(initialBranch ?? 0);
  const branches = catalog.config.branches;

  const setBranchIndex = useCallback((index: number) => {
    if (!branches[index]) return;
    setIndex(index);
    document.cookie = `${BRANCH_COOKIE}=${encodeURIComponent(branches[index].id)}; path=/; max-age=31536000; samesite=lax`;
    writeDraft({ branch: index });
  }, [branches]);

  // Clientes que ya usaban la tienda: su sucursal guardada en el navegador (si aún no hay cookie).
  useEffect(() => {
    if (branches.length === 1) {
      setBranchIndex(0);
    } else if (initialBranch === null) {
      const saved = readDraft().branch;
      if (saved !== undefined && saved > 0 && branches[saved]) setBranchIndex(saved);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = useCallback(async () => {
    const next = await api<Catalog>('catalog');
    setCatalog(next);
    return next;
  }, []);

  // Precios y existencias al día: cada 30 s mientras la pestaña está visible.
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) refresh().catch(() => {}); }, 30000);
    return () => clearInterval(timer);
  }, [refresh]);

  const index = branches[branchIndex] ? branchIndex : 0;
  const value = useMemo<Value>(() => ({
    ...catalog,
    branchIndex: index,
    branch: branches[index],
    branchId: branches[index]?.id ?? '',
    setBranchIndex,
    refresh,
  }), [catalog, index, branches, setBranchIndex, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCatalog() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCatalog debe usarse dentro de <CatalogProvider>.');
  return v;
}
