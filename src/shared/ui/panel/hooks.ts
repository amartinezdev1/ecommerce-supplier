'use client';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createStore, useStore } from '@/shared/lib/store';
import { toast } from '@/shared/model/toast';

/** Filtros en la dirección de la página: se conservan al volver atrás y se pueden enlazar. Un valor vacío se quita. */
export function useFilters() {
  const params = useSearchParams();
  const set = useCallback((next: Record<string, string | number | null | undefined>) => {
    const p = new URLSearchParams(location.search);
    for (const [k, v] of Object.entries(next)) if (v === null || v === undefined || v === '' || v === 0) p.delete(k); else p.set(k, String(v));
    history.replaceState(null, '', p.size ? `?${p}` : location.pathname);
  }, []);
  return { get: (key: string) => params.get(key) || '', page: Math.max(0, Number(params.get('pagina')) || 0), set };
}

/** Texto de búsqueda que se aplica (`q` en la dirección) poco después de dejar de escribir. */
export function useSearchText() {
  const { get, set } = useFilters(), applied = get('q');
  const [text, setText] = useState(applied);
  useEffect(() => { setText(applied); }, [applied]);
  useEffect(() => {
    if (text.trim() === applied) return;
    const timer = setTimeout(() => set({ q: text.trim(), pagina: 0 }), 250);
    return () => clearTimeout(timer);
  }, [text, applied, set]);
  return [text, setText, applied] as const;
}

/** Con cambios sin guardar, los enlaces del panel no salen de la página: avisa y resalta los botones de guardar. */
export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const click = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link || link.target === '_blank' || e.metaKey || e.ctrlKey || link.origin !== location.origin) return;
      e.preventDefault(); e.stopPropagation();
      document.querySelectorAll('#rpm-panel .ds').forEach(b => { b.classList.remove('shake'); void (b as HTMLElement).offsetWidth; b.classList.add('shake'); });
      toast('Guarda o descarta los cambios antes de salir.');
    };
    const leave = (e: BeforeUnloadEvent) => e.preventDefault();
    document.addEventListener('click', click, true);
    window.addEventListener('beforeunload', leave);
    return () => { document.removeEventListener('click', click, true); window.removeEventListener('beforeunload', leave); };
  }, [dirty]);
}

const crumbStore = createStore('');
export const useCrumbText = () => useStore(crumbStore);
/** Nombre de la página de detalle en la ruta de arriba: "Pedidos / #1043". */
export function useCrumb(label: string) {
  useEffect(() => { crumbStore.set(label); return () => crumbStore.set(''); }, [label]);
}
