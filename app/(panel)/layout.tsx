import type { ReactNode } from 'react';
import { PanelShell } from '@/core/PanelShell';
import { loadCatalog } from '@/server/catalog';

// Lee el catálogo en cada visita: sin esto quedaría fijo desde la compilación.
export const dynamic = 'force-dynamic';

/** Administración: sin el encabezado ni el pie de la tienda. */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  return <PanelShell catalog={await loadCatalog()}>{children}</PanelShell>;
}
