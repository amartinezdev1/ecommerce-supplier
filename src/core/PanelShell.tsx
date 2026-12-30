import type { ReactNode } from 'react';
import type { Catalog } from '@/entities/catalog';
import { Toast } from '@/shared/ui';
import { StoreProviders } from './providers/StoreProviders';
import './styles/panel.css';

/** Estructura de la administración: comparte los datos con la tienda, pero no sus estilos. */
export function PanelShell({ catalog, children }: { catalog: Catalog | null; children: ReactNode }) {
  return (
    <div id="rpm-panel" lang="es">
      {catalog
        ? <StoreProviders catalog={catalog} branch={0}>{children}<Toast /></StoreProviders>
        : <div className="wait"><h1>No se pudo cargar el catálogo</h1><p>Recarga la página para volver a intentar.</p></div>}
    </div>
  );
}
