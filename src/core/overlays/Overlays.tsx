'use client';
import { Fragment, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useHome } from '@/entities/catalog';
import { AccountDialog } from '@/features/account';
import { routes } from '@/shared/config/routes';
import { ProductDialog } from '@/widgets/product-detail';
import { useStore } from '@/shared/lib/store';
import { closeOverlay, openOverlay, overlayStore } from '@/shared/model/overlay';
import { Dialog } from '@/shared/ui';

/** Muestra la ventana activa de la tienda (cotización, producto, cuenta, ayuda…). */
export function Overlays() {
  const overlay = useStore(overlayStore), { text } = useHome();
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
      <Dialog title={text.howto.title} subtitle={text.howto.subtitle} onClose={closeOverlay}>
        <p className="r5-detail-description">{[1, 2, 3, 4].filter(n => text.howto[`step${n}Title`] || text.howto[`step${n}Text`]).map((n, i) => <Fragment key={n}>{i > 0 && <><br /><br /></>}<b>{i + 1}. {text.howto[`step${n}Title`]}</b> {text.howto[`step${n}Text`]}</Fragment>)}</p>
      </Dialog>
    );
    case 'about': return (
      <Dialog title={text.about.title} onClose={closeOverlay}>
        <p className="r5-detail-description" style={{ whiteSpace: 'pre-line' }}>{text.about.text}</p>
      </Dialog>
    );
    case 'message': return <Dialog title={overlay.title} subtitle={overlay.subtitle} onClose={closeOverlay}><p className="r5-detail-description" style={{ whiteSpace: 'pre-line' }}>{overlay.body}</p></Dialog>;
  }
}
