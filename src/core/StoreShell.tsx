import { Suspense, type ReactNode } from 'react';
import type { Catalog } from '@/entities/catalog';
import { Header } from '@/widgets/header';
import { Footer } from '@/widgets/footer';
import { Toast } from '@/shared/ui';
import { StoreProviders } from './providers/StoreProviders';
import { Overlays } from './overlays/Overlays';
import './styles/storefront.css';
import './styles/business.css';

/** Estructura común de la tienda: encabezado, contenido, pie, ventanas y avisos. */
export function StoreShell({ catalog, branch, children }: { catalog: Catalog; branch: number | null; children: ReactNode }) {
  return (
    <div id="rpm-storefront-canvas">
      <div id="rpm-reference-home" lang="es" aria-label="Tienda RPM Rebajas por Minuto">
        <StoreProviders catalog={catalog} branch={branch}>
          <Header />
          <main id="r5-main">{children}</main>
          <Footer />
          <Suspense><Overlays /></Suspense>
          <Toast />
        </StoreProviders>
      </div>
    </div>
  );
}

/** Página de error cuando el catálogo no se puede cargar. */
export function CatalogUnavailable() {
  return (
    <div id="rpm-storefront-canvas">
      <div id="rpm-reference-home" lang="es">
        <main id="r5-main"><div className="r5-container rpm-empty"><h1>No se pudo cargar el catálogo</h1><p>Recarga la página para volver a intentar.</p></div></main>
      </div>
    </div>
  );
}
