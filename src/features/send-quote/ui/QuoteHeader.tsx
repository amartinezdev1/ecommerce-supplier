import { ArrowLeft } from 'lucide-react';
import { routes } from '@/shared/config/routes';
import { StorePageBanner } from '@/shared/ui';

/** Banner de la cotización, con el degradado y la foto de la tienda. Con `onBack` muestra "Regresar". */
export function QuoteHeader({ title, description, onBack }: { title: string; description: string; onBack?: () => void }) {
  return <StorePageBanner heading photo="svc-kredi" title={title} description={description}
    breadcrumbs={[{ label: 'Inicio', href: routes.home }, { label: 'Cotización', href: routes.quote }, { label: title }]}
    back={onBack && <button type="button" className="rpm-q-back" onClick={onBack}><ArrowLeft aria-hidden />Regresar</button>} />;
}
