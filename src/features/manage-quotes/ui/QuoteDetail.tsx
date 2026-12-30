'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileDown } from 'lucide-react';
import { useAdmin } from '@/entities/admin';
import { leftOf } from '@/entities/product';
import { activityOf, adminHref, buyerTypeLabels, isOrder, lineKeyOf, pendingStatuses, refOf, statusTag, whatsappNumber, whatsappTab, type SavedQuote } from '@/entities/quote';
import { api, downloadBlob } from '@/shared/api';
import { toCents } from '@/shared/lib/cents';
import { moneyCents, unitsText } from '@/shared/lib/format';
import { dateTime, longDay, shortDay } from '@/shared/lib/pickup';
import { waiting } from '@/shared/lib/waiting';
import { toast } from '@/shared/model/toast';
import { Failure, Loading, MoneyInput, Neighbors, PageHead, Person, Thumb, useCrumb } from '@/shared/ui/panel';

const LIST = '/admin/cotizaciones';
const priceText = (cents: number) => (cents / 100).toFixed(2);

/** Página de una cotización. */
export function QuoteDetail({ id }: { id: string }) {
  const router = useRouter();
  const [quote, setQuote] = useState<SavedQuote | null>(null);
  const [siblings, setSiblings] = useState<string[]>([]);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const q = await api<SavedQuote>(`quotes/${id}`);
      if (isOrder(q)) { router.replace(adminHref(q)); return; }
      setQuote(q);
      const view = pendingStatuses.includes(q.status || '') ? 'responder' : q.status === 'oferta disponible' ? 'enviadas' : '';
      if (view) setSiblings((await api<{ items: SavedQuote[] }>(`admin/inbox?view=${view}`)).items.map(adminHref));
    } catch (e) { setError((e as Error).message); }
  }, [id, router]);
  useEffect(() => { load(); }, [load]);
  if (!quote) return error ? <><PageHead title="Cotización" /><Failure>{error}</Failure></> : <Loading />;
  return <Work key={`${quote.id}-${quote.quoteVersion}`} quote={quote} siblings={siblings} />;
}

function Work({ quote: q, siblings }: { quote: SavedQuote; siblings: string[] }) {
  const { data, store, refreshCounts } = useAdmin();
  const router = useRouter();
  const editable = pendingStatuses.includes(q.status || ''), offered = q.proposal?.calculation.lines;
  const shown = q.status === 'oferta disponible' && q.proposal ? q.proposal.calculation : q, lines = editable ? q.lines : shown.lines;
  // Si pidió un cambio, se parte de los precios que ya se le habían ofrecido.
  const [prices, setPrices] = useState<Record<string, string>>(() => Object.fromEntries(q.lines.map(l => [lineKeyOf(l), priceText(offered?.find(o => lineKeyOf(o) === lineKeyOf(l))?.unitCents ?? l.unitCents)])));
  const [message, setMessage] = useState('Tenemos todo disponible. Acepta la propuesta y apartamos tus productos.');
  const [days, setDays] = useState(7);
  const phone = whatsappNumber(q.customer?.phone);
  const [notify, setNotify] = useState(!!phone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useCrumb(refOf(q));

  const centsOf = (key: string) => { try { return toCents(prices[key]) || null; } catch { return null; } };
  const valid = q.lines.every(l => centsOf(lineKeyOf(l))), changed = q.lines.some(l => centsOf(lineKeyOf(l)) !== l.unitCents);
  const subtotal = q.lines.reduce((s, l) => s + (centsOf(lineKeyOf(l)) || 0) * l.qty, 0), normal = lines.reduce((s, l) => s + l.baseCents * l.qty, 0), taxBps = data.config.taxBps;
  const net = !editable ? shown.subtotalCents - shown.discountCents : changed ? subtotal : q.subtotalCents - q.discountCents;
  const tax = !editable ? shown.taxCents : !changed ? q.taxCents : taxBps === null ? null : Math.round(net * taxBps / 10000), total = net + (tax || 0);

  /** Tras responder pasa a la siguiente que espera. */
  const next = async () => {
    await refreshCounts().catch(() => {});
    const i = siblings.indexOf(adminHref(q));
    router.push((i >= 0 && (siblings[i + 1] || siblings[i - 1])) || LIST);
  };
  const run = async (work: () => Promise<void>) => { setBusy(true); setError(''); try { await work(); } catch (e) { setError((e as Error).message); setBusy(false); } };
  const send = () => {
    const tab = notify ? whatsappTab() : null;
    run(async () => {
      try {
        await api('admin/quote-proposal', { id: q.id, message, validUntil: new Date(Date.now() + days * 86400000).toISOString(), ...(changed ? { prices: Object.fromEntries(q.lines.map(l => [lineKeyOf(l), centsOf(lineKeyOf(l))])) } : {}) });
      } catch (e) { tab?.close(); throw e; }
      toast(`Propuesta enviada a ${q.customer?.name}.`);
      await tab?.send(q, link => `Hola ${q.customer?.name}, tu cotización de RPM está lista: ${moneyCents(total)}. Revísala y acéptala aquí: ${link}`).catch(e => toast((e as Error).message));
      await next();
    });
  };
  const write = () => { whatsappTab().send(q, link => (q.status === 'oferta disponible' ? `Hola ${q.customer?.name}, ¿pudiste ver tu cotización de RPM? Puedes aceptarla aquí: ${link}` : `Hola ${q.customer?.name}, te escribimos de RPM por tu cotización: ${link}`)).catch(e => toast((e as Error).message)); };
  const close = () => { if (window.confirm(`¿Cerrar la cotización de ${q.customer?.name} sin enviar propuesta?`)) run(async () => { await api('admin/quote-status', { id: q.id, status: 'cerrado' }); toast('Cotización cerrada.'); await next(); }); };
  const pdf = async () => { try { const r = await api<Response>(`quotes/${q.id}/pdf`, undefined, { method: 'POST', raw: true }); downloadBlob(await r.blob(), `RPM-${q.number || q.id.slice(0, 8)}.pdf`); } catch (e) { toast((e as Error).message); } };
  return (
    <>
      <PageHead title={`Cotización ${refOf(q)}`} sub={[editable ? `Recibida hace ${waiting(q.createdAt)}` : statusTag(q)[0], unitsText(lines.reduce((s, l) => s + l.qty, 0)), q.pickupDate && `Retira ${shortDay(q.pickupDate).toLowerCase()}`].filter(Boolean).join(' · ')}>
        <button type="button" className="btn" onClick={pdf}><FileDown aria-hidden />PDF</button>
        <Neighbors hrefs={siblings} current={adminHref(q)} />
        {editable && <button type="button" className="btn main" disabled={busy || !valid || message.trim().length < 3} onClick={send}>{busy ? 'Enviando…' : 'Enviar propuesta'}</button>}
      </PageHead>
      <Failure>{error}</Failure>
      <div className="cols">
        <div>
          {q.buyerResponse?.message && <section className="box pad bubble"><h2>{q.status === 'cambios solicitados' ? 'Pidió un cambio' : 'Mensaje del cliente'}</h2><p>{q.buyerResponse.message}</p></section>}
          {!!q.notes?.length && <section className="box pad bubble"><h2>Notas del cliente</h2>{q.notes.map(n => <p key={n.id}><b>{n.name}:</b> {n.text}</p>)}</section>}
          <section className="box pad">
            <h2>Productos · {lines.length}</h2>
            {lines.map(l => {
              const key = lineKeyOf(l), product = data.products.find(p => p.id === l.id), left = product && leftOf(product, store.id, 0, l.variant), cents = editable ? centsOf(key) || 0 : l.unitCents;
              return (
                <div key={key} className="li ed">
                  <Thumb src={l.photo} />
                  <span><b>{l.name}</b><small>{[l.option, `Normal ${moneyCents(l.baseCents)}`].filter(Boolean).join(' · ')}</small>{editable && typeof left === 'number' && left < l.qty && <small className="red">Solo tienes {left}</small>}{editable && left === null && <small className="red">Existencias por confirmar</small>}</span>
                  <span className="n">× {l.qty}</span>
                  {editable ? <MoneyInput aria-label={`Precio por unidad de ${l.name}${l.option ? ` ${l.option}` : ''}`} value={prices[key]} disabled={busy} onChange={e => setPrices(v => ({ ...v, [key]: e.target.value }))} /> : <span className="n mut">{moneyCents(l.unitCents)}</span>}
                  <b className="n">{moneyCents(cents * l.qty)}</b>
                </div>
              );
            })}
            <div className="sum">
              <span>Precio normal</span><span>{moneyCents(normal)}</span>
              {normal > net && <><span>Ahorro del cliente</span><span>{moneyCents(normal - net)}</span></>}
              <span>Impuesto</span><span>{tax === null ? 'Por confirmar' : moneyCents(tax)}</span>
              <span className="t">Total</span><span className="t">{moneyCents(total)}</span>
            </div>
          </section>
          <section className="box pad"><h2>Actividad</h2><ul className="act">{activityOf(q).map(e => <li key={e.i}>{e.text}<small>{dateTime(e.at)}</small></li>)}</ul></section>
        </div>
        <div>
          <section className="box pad">
            <h2>Cliente</h2><Person name={q.customer?.name || 'Sin nombre'} detail={q.customer?.phone || q.customer?.email} />
            <p className="mut" style={{ margin: '14px 0' }}>{[q.customer?.business, q.customer && buyerTypeLabels[q.customer.type]?.split(' /')[0], q.customer?.phone && q.customer.email, q.customer?.ruc && `RUC ${q.customer.ruc}`].filter(Boolean).join(' · ')}</p>
            {phone ? <button type="button" className="btn wide" onClick={write}>Escribir por WhatsApp</button> : q.customer?.email && <a className="btn wide" href={`mailto:${q.customer.email}`}>Escribir un correo</a>}
          </section>
          {q.pickupDate && <section className="box pad"><h2>Retiro en tienda</h2><p>Quiere retirar el {longDay(q.pickupDate)}</p></section>}
          {editable && <>
            <section className="box pad">
              <h2>Propuesta</h2>
              <label className="f">El precio vale por<select className="in" value={days} onChange={e => setDays(Number(e.target.value))}><option value={3}>3 días</option><option value={7}>1 semana</option><option value={14}>2 semanas</option></select></label>
              <label className="f">Mensaje<textarea className="in" rows={3} maxLength={2000} value={message} onChange={e => setMessage(e.target.value)} /></label>
              {phone ? <label className="chk"><input className="ck" type="checkbox" checked={notify} onChange={e => setNotify(e.target.checked)} />Avisarle por WhatsApp</label> : <p className="mut">Dejó solo su correo. Escríbele para avisarle: la web no le envía correos.</p>}
            </section>
            <button type="button" className="link red" disabled={busy} onClick={close}>Cerrar sin responder</button>
          </>}
          {q.status === 'oferta disponible' && q.proposal && <section className="box pad"><h2>Propuesta</h2><p>{q.proposal.message}</p><p className="mut" style={{ marginTop: 10 }}>{Date.parse(q.proposal.validUntil) < Date.now() ? 'Venció' : 'Vale hasta'}: {dateTime(q.proposal.validUntil)}</p></section>}
        </div>
      </div>
    </>
  );
}
