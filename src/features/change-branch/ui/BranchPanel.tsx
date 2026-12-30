'use client';
import { useEffect } from 'react';
import { useCatalog } from '@/entities/catalog';
import { useStore } from '@/shared/lib/store';
import { branchPanelStore } from '@/shared/model/overlay';

/** Panel "Elige tu sucursal" del encabezado. Se cierra al tocar fuera o con Escape. */
export function BranchPanel() {
  const open = useStore(branchPanelStore);
  const { branch } = useCatalog();
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('#r5-branch-panel') && !t.closest('#r5-branch-trigger') && !t.closest('[data-open-branches]')) branchPanelStore.set(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') branchPanelStore.set(false); };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <section id="r5-branch-panel" className="r5-branch-panel" aria-label="Ubicación y horario" hidden={!open}>
      <h2>Ubicación y horario</h2>
      {branch && <p>Te esperamos en {branch.name}.</p>}
      {branch && <div><strong>{branch.name}</strong><p>{branch.address}</p>{branch.hours && <p>{branch.hours}</p>}</div>}
    </section>
  );
}
