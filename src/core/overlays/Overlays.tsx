'use client';
import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AccountDialog } from '@/features/account';
import { routes } from '@/shared/config/routes';
import { ProductDialog } from '@/widgets/product-detail';
import { useStore } from '@/shared/lib/store';
import { closeOverlay, openOverlay, overlayStore } from '@/shared/model/overlay';
import { Dialog } from '@/shared/ui';

/** Muestra la ventana activa de la tienda (cotización, producto, cuenta, ayuda…). */
export function Overlays() {
  const overlay = useStore(overlayStore);
  const params = useSearchParams();
  const router = useRouter();
  // Regreso desde /acceso con ?cuenta=1: abre "Mi cuenta". Los enlaces antiguos /?admin=1 llevan a /admin.
  useEffect(() => {
    if (params.has('admin')) router.replace('/admin');
    else if (params.has('cuenta')) openOverlay({ kind: 'account' });
  }, [params, router]);

  // Los accesos existentes a la selección llevan ahora a su página completa.
  useEffect(() => {
    if (overlay?.kind === 'quote') { closeOverlay(); router.push(routes.quote); }
  }, [overlay, router]);

  if (!overlay) return null;
  switch (overlay.kind) {
    case 'quote': return null;
    case 'product': return <ProductDialog key={overlay.id} id={overlay.id} onClose={closeOverlay} />;
    case 'account': return <AccountDialog onClose={closeOverlay} />;
    case 'help': return (
      <Dialog title="Cómo comprar en RPM" subtitle="Al por mayor y al detal. Sin pago en línea." onClose={closeOverlay}>
        <p className="r5-detail-description">
          <b>1. Explora el catálogo.</b> Elige tus productos para cotizar en línea y retirar en Av. Obaldía.<br /><br />
          <b>2. Prepara tu selección.</b> Consulta los artículos y agrega las cantidades que necesitas. Las escalas de precios configuradas se aplican automáticamente.<br /><br />
          <b>3. Revisa tu inversión.</b> Comprueba el desglose, el ahorro y los impuestos. Puedes descargar un PDF.<br /><br />
          <b>4. Coordina tu retiro.</b> Envía la solicitud desde la cotización. El equipo de RPM la recibirá en el sistema para revisar las condiciones y la disponibilidad antes de la compra.
        </p>
      </Dialog>
    );
    case 'about': return (
      <Dialog title="Rebajas por Minuto" onClose={closeOverlay}>
        <p className="r5-detail-description">Artículos para tu hogar, tu día a día y tu negocio. RPM vende al por mayor y al detal y te atiende en Av. Obaldía.</p>
      </Dialog>
    );
    case 'message': return <Dialog title={overlay.title} subtitle={overlay.subtitle} onClose={closeOverlay}><p className="r5-detail-description">{overlay.body}</p></Dialog>;
  }
}
