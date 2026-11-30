'use client';
import { useCatalog } from '@/entities/catalog';
import { branchPanelStore } from '@/shared/model/overlay';
import { toast } from '@/shared/model/toast';

/** Cambia la sucursal activa (precios y existencias dependen de ella). */
export function useChangeBranch() {
  const { setBranchIndex, branchIndex } = useCatalog();
  return (index: number) => {
    branchPanelStore.set(false);
    if (index === branchIndex) return;
    setBranchIndex(index);
    toast('Sucursal actualizada. Revisa los precios de tu cotización.');
  };
}
