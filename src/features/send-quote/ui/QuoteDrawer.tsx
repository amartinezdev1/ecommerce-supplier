'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { FileDown, MessageCircle, ShoppingBag, Trash2 } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { cart, cartItems, useCart } from '@/entities/cart';
import type { Calculation, SavedQuote } from '@/entities/quote';
import { api } from '@/shared/api';
import { routes } from '@/shared/config/routes';
import { moneyCents } from '@/shared/lib/format';
import { toast } from '@/shared/model/toast';
import { Dialog, Photo } from '@/shared/ui';
import { saveQuote } from '../model/saveQuote';

/** Panel "Mi cotización": precios calculados por la sucursal, cantidades editables, WhatsApp y PDF. */
export function QuoteDrawer({ onClose }: { onClose: () => void }) {
  const { branchId, initialized, refresh } = useCatalog();
  const items = useCart();
  const [calc, setCalc] = useState<Calculation | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedQuote | null>(null);
  const sequence = useRef(0);

  useEffect(() => {
    const n = ++sequence.current;
    setSaved(null);
    (async () => {
      try {
        await refresh();
        const q = await api<Calculation>('calculate', { branchId, items: cartItems(items) });
        if (n === sequence.current) setCalc(q);
      } catch (e) {
        if (n === sequence.current) { toast((e as Error).message); onClose(); }
      }
    })();
  }, [items, branchId]); // eslint-disable-line react-hooks/exhaustive-deps

  const setQty = (id: number, qty: number) => {
    if (!Number.isInteger(qty) || qty < 0 || qty > 999999) { toast('Cantidad inválida.'); return; }
    cart.set(id, qty);
  };
  const send = async (download: boolean) => {
    setBusy(true);
    try { setSaved(await saveQuote({ branchId, items: cartItems(items) }, download)); }
    catch (e) { toast((e as Error).message); }
    finally { setBusy(false); }
  };

  if (!calc) {
    return (
      <Dialog drawer title="Mi cotización" subtitle="Productos, cantidades y precios en un solo lugar." onClose={onClose}>
        <div className="rpm-drawer-loading" role="status">Calculando precios de tu sucursal…</div>
      </Dialog>
    );
  }
  const q = calc, n = q.lines.length, disabled = !q.valid || !initialized || busy;
  const footer = n > 0 && (
    <>
      <div className="rpm-totals">
        <p><span>Subtotal</span><b>{moneyCents(q.subtotalCents)}</b></p>
        {q.discountCents > 0 && <p><span>{q.rule}</span><b>−{moneyCents(q.discountCents)}</b></p>}
        {q.savingsCents > 0 && <p className="rpm-quote-savings"><span>Ahorro total</span><b>{moneyCents(q.savingsCents)}</b></p>}
        <p><span>Impuestos</span><b>{q.taxCents === null ? 'Por confirmar' : moneyCents(q.taxCents)}</b></p>
        <p className="rpm-grand-total"><span>Total{q.taxCents === null ? ' estimado' : ''}</span><b>{moneyCents(q.totalCents)}</b></p>
      </div>
      <p className="rpm-quote-confirmation">Precios y disponibilidad sujetos a confirmación. Retiro en tienda.</p>
      <div className="rpm-drawer-actions">
        <button className="r5-whatsapp" disabled={disabled} onClick={() => send(false)}><MessageCircle size={16} aria-hidden /> Preparar solicitud por WhatsApp</button>
        <button className="rpm-quote-pdf" disabled={disabled} onClick={() => send(true)}><FileDown size={16} aria-hidden /> Descargar PDF</button>
      </div>
      <div id="rpm-quote-result" aria-live="polite">
        {saved && <>
          <p className="rpm-success">Cotización guardada · {saved.id.slice(0, 8)}</p>
          <a className="rpm-btn" href={saved.whatsappUrl} target="_blank" rel="noopener">Abrir WhatsApp con mi solicitud</a>
          <p className="rpm-muted">Revisa el mensaje en WhatsApp y envíalo cuando estés listo.</p>
        </>}
      </div>
      {!initialized && <p className="rpm-drawer-demo">El administrador debe activar el catálogo para guardar solicitudes.</p>}
    </>
  );

  return (
    <Dialog drawer title="Mi cotización" subtitle={`${n} ${n === 1 ? 'artículo' : 'artículos'} · Retiro en tienda`} onClose={onClose} footer={footer || undefined}>
      {q.demo && <p className="rpm-drawer-demo">Catálogo de muestra · Precios y existencias ilustrativos.</p>}
      {q.issues.map(x => <p key={x.id} className="rpm-error">{x.message} <button className="rpm-text-btn" onClick={() => cart.remove(x.id)}>Quitar artículo</button></p>)}
      {n > 0 ? (
        <div className="rpm-drawer-items">
          {q.lines.map(l => (
            <article key={l.id} className="r5-quote-line">
              <Photo src={l.photo} label={l.name} />
              <div className="rpm-quote-item-copy">
                <h3>{l.name}</h3>
                <p>{l.sku} · {moneyCents(l.unitCents)} c/u{l.tier ? ` · Desde ${l.tier} unidades${l.pooled && l.tierQty > l.qty ? ` de ${l.cat}` : ''}` : ''}</p>
                <div className="rpm-quote-item-controls">
                  <div className="r5-quantity">
                    <button aria-label={`Reducir cantidad de ${l.name}`} onClick={() => setQty(l.id, l.qty - 1)}>−</button>
                    <QtyInput value={l.qty} label={`Cantidad de ${l.name}`} onCommit={v => setQty(l.id, v)} />
                    <button aria-label={`Aumentar cantidad de ${l.name}`} onClick={() => setQty(l.id, l.qty + 1)}>+</button>
                  </div>
                  <button className="rpm-quote-remove" aria-label={`Quitar ${l.name}`} onClick={() => cart.remove(l.id)}><Trash2 size={16} aria-hidden /></button>
                </div>
                {l.next && <small className="rpm-tier-hint">{l.next.remaining} más{l.pooled ? ` de ${l.cat}` : ''} para {moneyCents(l.next.priceCents)} c/u</small>}
              </div>
              <strong>{moneyCents(l.lineCents)}</strong>
            </article>
          ))}
        </div>
      ) : (
        <div className="rpm-drawer-empty">
          <span><ShoppingBag size={16} aria-hidden /></span>
          <h3>Tu próxima compra empieza aquí</h3>
          <p>Explora el catálogo y agrega los productos que te interesan para conocer tu inversión.</p>
          <Link className="rpm-btn rpm-link" href={routes.shop} onClick={onClose}>Explorar productos</Link>
        </div>
      )}
    </Dialog>
  );
}

/** Campo de cantidad que confirma al salir o con Enter. */
function QtyInput({ value, label, onCommit }: { value: number; label: string; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => { if (draft !== String(value)) onCommit(Number(draft)); };
  return <input type="number" min={0} max={999999} aria-label={label} value={draft} onChange={e => setDraft(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }} />;
}
