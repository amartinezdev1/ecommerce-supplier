'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAdmin } from '@/entities/admin';
import { baseCents, inventoryOf, tiersOf } from '@/entities/product';
import { whatsappNumber, type SpecialRequest } from '@/entities/quote';
import { api } from '@/shared/api';
import { moneyCents, unitsText } from '@/shared/lib/format';
import { waiting } from '@/shared/lib/waiting';
import { toast } from '@/shared/model/toast';
import { Failure, Loading, PageHead, Person, Thumb, useCrumb } from '@/shared/ui/panel';

/** Solicitud de precio especial: qué pide frente a los precios publicados. */
export function SpecialDetail({ id }: { id: number }) {
  const { data, store, refreshCounts } = useAdmin();
  const router = useRouter();
  const [r, setRequest] = useState<SpecialRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useCrumb('Precio especial');
  useEffect(() => { api<SpecialRequest[]>('admin/price-requests').then(list => { const found = list.find(x => x.id === id); if (found) setRequest(found); else setError('Solicitud no encontrada.'); }).catch(e => setError((e as Error).message)); }, [id]);
  if (!r) return error ? <><PageHead title="Precio especial" /><Failure>{error}</Failure></> : <Loading />;
  const product = data.products.find(p => p.sku === r.sku), stock = product && inventoryOf(product, store.id)?.stock, phone = r.contact.includes('@') ? '' : whatsappNumber(r.contact);
  const prices = product ? [{ min: 1, priceCents: baseCents(product, store.id) }, ...tiersOf(product, store.id)] : [];
  const close = async () => {
    setBusy(true);
    try { await api('admin/price-request-status', { id: r.id, status: 'respondida' }); await refreshCounts().catch(() => {}); toast('Marcada como respondida.'); router.push('/admin/cotizaciones'); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <>
      <PageHead title="Precio especial" sub={`Recibida hace ${waiting(r.createdAt)} · ${unitsText(r.qty)} de ${r.product}`}>
        {r.status === 'pendiente' && <button type="button" className="btn" disabled={busy} onClick={close}>Ya le respondí</button>}
        {product && <Link className="btn main" href={`/admin/cotizaciones/nueva?${new URLSearchParams({ solicitud: String(r.id), producto: String(product.id), cantidad: String(r.qty), contacto: r.contact, ...(r.targetCents ? { precio: String(r.targetCents) } : {}) })}`}>Preparar cotización</Link>}
      </PageHead>
      <Failure>{error}</Failure>
      <div className="cols">
        <div>
          {r.details && <section className="box pad bubble"><h2>Mensaje del cliente</h2><p>{r.details}</p></section>}
          <section className="box pad">
            <h2>Producto</h2>
            <div className="li"><Thumb src={product?.photo} /><span><b>{r.product}</b><small className={typeof stock === 'number' && stock < r.qty ? 'red' : undefined}>{typeof stock === 'number' ? `Tienes ${stock}` : 'Existencias por confirmar'}</small></span><span /><b className="n">{unitsText(r.qty)}</b></div>
            <dl className="prices" style={{ marginTop: 14 }}>
              <div className="ask1"><dt>Lo que busca</dt><dd>{r.targetCents ? moneyCents(r.targetCents) : 'No lo dijo'}</dd></div>
              {prices.map(p => <div key={p.min}><dt>{p.min === 1 ? 'Precio normal' : `Desde ${p.min}`}</dt><dd>{moneyCents(p.priceCents)}</dd></div>)}
            </dl>
            <p className="mut" style={{ marginTop: 16 }}>RPM no guarda el costo de los productos: revisa tu margen antes de ofrecer un precio.</p>
          </section>
        </div>
        <section className="box pad"><h2>Contacto</h2><Person name={r.contact} /><p style={{ marginTop: 16 }}><a className="btn wide" href={phone ? `https://wa.me/${phone}?text=${encodeURIComponent(`Hola, te escribimos de RPM por tu solicitud de ${unitsText(r.qty)} de ${r.product}.`)}` : `mailto:${r.contact}`} target="_blank" rel="noopener noreferrer">{phone ? 'Escribir por WhatsApp' : 'Escribir un correo'}</a></p></section>
      </div>
    </>
  );
}
