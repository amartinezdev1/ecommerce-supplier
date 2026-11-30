'use client';
import { useEffect } from 'react';
import { useCatalog } from '@/entities/catalog';
import { useStore } from '@/shared/lib/store';
import { branchPanelStore } from '@/shared/model/overlay';
import { useChangeBranch } from '../model/useChangeBranch';

/** Panel "Elige tu sucursal" del encabezado. Se cierra al tocar fuera o con Escape. */
export function BranchPanel() {
  const open = useStore(branchPanelStore);
  const { config, branchIndex } = useCatalog();
  const change = useChangeBranch();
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
    <section id="r5-branch-panel" className="r5-branch-panel" aria-label="Elegir sucursal" hidden={!open}>
      <h2>Elige tu sucursal</h2>
      <p>Precios y existencias por sucursal.</p>
      {config.branches.map((b, i) => (
        <button key={b.id} aria-current={i === branchIndex || undefined} onClick={() => change(i)}>{b.name}<small>{b.address}</small></button>
      ))}
    </section>
  );
}
