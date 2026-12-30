'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check as Tick, Printer } from 'lucide-react';
import { useAdmin } from '@/entities/admin';
import { activityOf, adminHref, isOrder, lineKeyOf, lineName, refOf, whatsappNumber, whatsappTab, type SavedQuote } from '@/entities/quote';
import { api } from '@/shared/api';
import { moneyCents } from '@/shared/lib/format';
import { dateTime, longDay, shortDay, todayInPanama } from '@/shared/lib/pickup';
import { toast } from '@/shared/model/toast';
import { Failure, Loading, Neighbors, PageHead, Person, Thumb, useCrumb } from '@/shared/ui/panel';
import { steps } from '../model';

const stages: [string, string][] = [['aceptada', 'Confirmado'], ['en preparación', 'Preparando'], ['lista para retirar', 'Listo'], ['entregada', 'Entregado']];

/** Página de un pedido: separar productos, avisar, entregar, cambiar la fecha o cancelar. */
export function OrderDetail({ id }: { id: string }) {
  const { reload, refreshCounts } = useAdmin();
  const router = useRouter();
  const [o, setOrder] = useState<SavedQuote | null>(null);
  const [siblings, setSiblings] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [notify, setNotify] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    const q = await api<SavedQuote>(`quotes/${id}`);
    if (!isOrder(q)) { router.replace(adminHref(q)); return; }
    setOrder(q); setPicked(q.picked || []);
  }, [id, router]);
  useEffect(() => {
    load().catch(e => setError((e as Error).message));
    api<{ items: SavedQuote[] }>('admin/order-list').then(r => setSiblings(r.items.map(adminHref))).catch(() => {});
  }, [load]);
  useCrumb(o ? refOf(o) : '');
  if (!o) return error ? <><PageHead title="Pedido" /><Failure>{error}</Failure></> : <Loading />;

  const status = o.status || '', step = steps[status], preparing = status === 'en preparación', phone = whatsappNumber(o.customer?.phone), today = todayInPanama();
  const at = stages.findIndex(([s]) => s === status), ready = !preparing || o.lines.every(l => picked.includes(lineKeyOf(l))), late = !!step && !!o.pickupDate && o.pickupDate < today;
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await work(); await Promise.all([load(), refreshCounts().catch(() => {})]); return true; } catch (e) { setError((e as Error).message); return false; }
    finally { setBusy(false); }
  };
  const move = (next: string, text: string) => {
    const tab = next === 'lista para retirar' && preparing && notify && phone ? whatsappTab() : null;
    run(async () => {
      try { await api('admin/quote-status', { id: o.id, status: next }); } catch (e) { tab?.close(); throw e; }
      toast(text);
      await tab?.send(o, link => `Hola ${o.customer?.name}, tu pedido de RPM está listo. Pasa por él en ${o.branch.name}${o.pickupDate && o.pickupDate >= today ? ` el ${longDay(o.pickupDate)}` : ''}. Total: ${moneyCents(o.totalCents)}. Detalle: ${link}`).catch(e => toast((e as Error).message));
    });
  };
  const pick = (key: string, on: boolean) => {
    const before = picked, next = on ? [...picked, key] : picked.filter(k => k !== key);
    setPicked(next);
    api('admin/quote-picked', { id: o.id, picked: next }).catch(e => { setPicked(before); setError((e as Error).message); });
  };
  const write = () => { whatsappTab().send(o, link => `Hola ${o.customer?.name}, te escribimos de RPM por tu pedido: ${link}`).catch(e => toast((e as Error).message)); };
  const print = async () => {
    const tab = window.open('', '_blank');
    try { const r = await api<Response>(`quotes/${o.id}/pdf`, undefined, { method: 'POST', raw: true }), url = URL.createObjectURL(await r.blob()); if (tab) tab.location.href = url; else location.href = url; setTimeout(() => URL.revokeObjectURL(url), 60000); }
    catch (e) { tab?.close(); toast((e as Error).message); }
  };
  const cancel = async () => { if (await run(async () => { await api('admin/quote-status', { id: o.id, status: 'cancelada', reason }); toast('Pedido cancelado. Sus unidades volvieron a la tienda.'); })) { setCancelling(false); reload().catch(() => {}); } };
  const done = status === 'entregada', cancelled = o.changes?.findLast(c => c.action === 'cancelled');
  return (
    <>
      <PageHead title={`Pedido ${refOf(o)}`} sub={[o.pickupDate ? `Retira: ${shortDay(o.pickupDate).toLowerCase()}` : done ? 'Venta en tienda' : 'Sin día de retiro', moneyCents(o.totalCents), done ? 'Cobrado' : step ? 'Paga al retirar' : 'No se cobró'].join(' · ')}>
        <button type="button" className="btn" onClick={print}><Printer aria-hidden />Imprimir</button><Neighbors hrefs={siblings} current={adminHref(o)} />
      </PageHead>
      <Failure>{error}</Failure>
      <div className="cols">
        <div>
          <section className="box pad">
            <div className="bar"><div><h2 style={{ marginBottom: 4 }}>{step?.title || (done ? 'Entregado' : 'Cancelado')}</h2><p className="mut">{preparing ? `${picked.length} de ${o.lines.length} listos. Marca cada producto cuando lo separes.` : step?.hint || (done ? `Cobrado en tienda${o.deliveredOn ? ` el ${longDay(o.deliveredOn)}` : ''}.` : cancelled?.reason || 'Las unidades volvieron a la tienda.')}</p></div>
              {step && <button type="button" className="btn main" disabled={busy || !ready} onClick={() => move(step.next, step.done)}>{step.label}</button>}</div>
            {at >= 0 && <ol className="steps">{stages.map(([s, label], i) => <li key={s} className={i < at || done ? 'ok' : i === at ? 'on' : undefined} aria-current={i === at ? 'step' : undefined}><i>{(i < at || done) && <Tick aria-hidden />}</i>{label}</li>)}</ol>}
            {preparing && phone && <label className="chk" style={{ marginTop: 14 }}><input className="ck" type="checkbox" checked={notify} onChange={e => setNotify(e.target.checked)} />Avisarle por WhatsApp cuando esté listo</label>}
          </section>
          {!!o.notes?.length && <section className="box pad bubble"><h2>Notas del cliente</h2>{o.notes.map(n => <p key={n.id}><b>{n.name}:</b> {n.text}</p>)}</section>}
          <section className="box pad">
            <h2>Productos · {o.lines.length}</h2>
            {o.lines.map(l => {
              const key = lineKeyOf(l), inside = <><Thumb src={l.photo} /><span><b>{l.name}</b><small>{[l.option, l.sku].filter(Boolean).join(' · ')}</small></span><span className="mut n">{l.qty} × {moneyCents(l.unitCents)}</span><b className="n">{moneyCents(l.lineCents)}</b></>;
              return preparing ? <label key={key} className="li ck1"><input className="ck" type="checkbox" aria-label={`Separado: ${l.qty} × ${lineName(l)}`} checked={picked.includes(key)} disabled={busy} onChange={e => pick(key, e.target.checked)} />{inside}</label> : <div key={key} className="li">{inside}</div>;
            })}
            <div className="sum">
              <span>Subtotal</span><span>{moneyCents(o.subtotalCents)}</span>{o.discountCents > 0 && <><span>{o.rule || 'Descuento'}</span><span>−{moneyCents(o.discountCents)}</span></>}
              <span>Impuesto</span><span>{o.taxCents === null ? 'Por confirmar' : moneyCents(o.taxCents)}</span><span className="t">Total</span><span className="t">{moneyCents(o.totalCents)}</span>
            </div>
          </section>
          <section className="box pad"><h2>Actividad</h2><ul className="act">{activityOf(o).map(e => <li key={e.i}>{e.text}<small>{dateTime(e.at)}</small></li>)}</ul></section>
        </div>
        <div>
          <section className="box pad"><h2>Cliente</h2><Person name={o.customer?.name || 'Sin nombre'} detail={o.customer?.phone || o.customer?.email} />
            <p className="mut" style={{ margin: '14px 0' }}>{[o.customer?.business, o.customer?.phone && o.customer.email, o.source === 'tienda' ? 'Atendido en tienda' : 'Cliente de la web'].filter(Boolean).join(' · ')}</p>
            {phone ? <button type="button" className="btn wide" onClick={write}>Escribir por WhatsApp</button> : o.customer?.email && <a className="btn wide" href={`mailto:${o.customer.email}`}>Escribir un correo</a>}</section>
          {(step || o.pickupDate) && <section className="box pad"><h2>Retiro en tienda</h2><p className={late ? 'red' : undefined}>{o.pickupDate ? longDay(o.pickupDate) : 'Sin fecha'}{late && (status === 'lista para retirar' ? '. No pasó a retirar.' : '. Está atrasado.')}</p>
            {step && <label className="f" style={{ marginTop: 14 }}>Cambiar el día<input className="in" type="date" key={o.pickupDate} min={today} defaultValue={o.pickupDate || ''} disabled={busy} onChange={e => { const date = e.target.value; if (date >= today) run(async () => { await api('admin/quote-pickup', { id: o.id, pickupDate: date }); toast(`Retira el ${longDay(date)}.`); }); }} /></label>}</section>}
          {step?.back && <p><button type="button" className="link" disabled={busy} onClick={() => move(step.back!, 'Pedido devuelto al paso anterior.')}>Volver un paso atrás</button></p>}
          {step && (cancelling
            ? <form className="cancel" onSubmit={e => { e.preventDefault(); cancel(); }}><label className="f">Motivo (el cliente lo verá)<textarea className="in" rows={2} required minLength={3} maxLength={2000} autoFocus value={reason} onChange={e => setReason(e.target.value)} /></label><button className="btn danger" disabled={busy}>Cancelar y devolver existencias</button><button type="button" className="link" onClick={() => setCancelling(false)}>Conservar el pedido</button></form>
            : <button type="button" className="link red" onClick={() => setCancelling(true)}>Cancelar pedido</button>)}
        </div>
      </div>
    </>
  );
}
