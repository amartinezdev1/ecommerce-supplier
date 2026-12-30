'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { cart, cartItems, notes as cartNotes, useCart, useNotes } from '@/entities/cart';
import { variantKey, variantLabel } from '@/entities/product';
import type { BuyerDetails, Calculation, SavedQuote } from '@/entities/quote';
import { api } from '@/shared/api';
import { routes } from '@/shared/config/routes';
import { moneyCents, unitsText } from '@/shared/lib/format';
import { longDay, pickupDays } from '@/shared/lib/pickup';
import { toast } from '@/shared/model/toast';
import { groupQuote, reachNext, restoreRow, type QuoteRow } from '../model/quoteGroups';
import { downloadQuote, saveQuote } from '../model/saveQuote';
import { rememberAccess, trackingHref } from '../model/tracking';
import { BuyerForm } from './BuyerForm';
import { PickupPicker } from './PickupPicker';
import { QuoteHeader } from './QuoteHeader';
import { QuoteItem } from './QuoteItem';

/** Cotización en dos pasos: revisar y ajustar los productos, y dejar los datos para enviarla. */
export function QuotePage() {
  const { products, initialized, refresh, config, branch } = useCatalog();
  const router = useRouter();
  const branchId = branch?.id || '';
  const items = useCart(), notes = useNotes();
  const [calc, setCalc] = useState<Calculation | null>(null);
  const [calculatedFor, setCalculatedFor] = useState('');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedQuote | null>(null);
  const [customer, setCustomer] = useState<BuyerDetails>({ type: 'particular', name: '', business: '', ruc: '', email: '', phone: '' });
  const [days] = useState(() => pickupDays(6));
  const [pickupDate, setPickupDate] = useState(days[0]);
  const [review, setReview] = useState(false);
  const [formError, setFormError] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const [removed, setRemoved] = useState<{ key: string; qty: number; index: number; name: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null), formHeading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  useEffect(() => {
    if (!focusStep.current) return;
    focusStep.current = false;
    (step === 2 ? formHeading : heading).current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [step]);
  const sending = useRef(false);
  const sequence = useRef(0);
  const fingerprint = JSON.stringify({ branchId, items });
  const current = useRef(fingerprint);
  current.current = fingerprint;
  useEffect(() => {
    const n = ++sequence.current;
    setError('');
    (async () => {
      try {
        await refresh();
        const q = await api<Calculation>('calculate', { branchId, items: cartItems(items) });
        if (n === sequence.current) { setCalc(q); setCalculatedFor(fingerprint); }
      } catch (e) { if (n === sequence.current) setError((e as Error).message); }
    })();
    return () => { sequence.current++; };
  }, [items, branchId, retry, refresh, fingerprint]);

  const groups = useMemo(() => groupQuote(items, products, branchId), [items, products, branchId]);
  const units = Object.values(items).reduce((sum, qty) => sum + qty, 0);
  // Encabezado: el producto más cerca de bajar de precio.
  const best = groups.filter(g => g.next?.reachable).sort((a, b) => b.next!.progress - a.next!.progress)[0];
  const empty = units === 0;
  const ready = !!calc && calculatedFor === fingerprint;
  const disabled = !ready || !calc?.valid || !initialized || busy;

  // Precio publicado y existencias conocidas: el pedido se confirma al enviarlo.
  const instant = !!config.autoConfirm && !!calc?.lines.every(l => l.stock !== null);
  const confirms = instant && !review;

  const goTo = (next: 1 | 2) => {
    if (busy || (next === 2 && disabled)) return;
    focusStep.current = true; setFormError(''); setRemoved(null); setStep(next);
  };
  const back = () => {
    if (step === 2) return goTo(1);
    // Solo vuelve atrás si la página anterior es de la tienda; si no, abre el catálogo.
    const { navigation } = window as unknown as { navigation?: { canGoBack?: boolean } };
    if (navigation?.canGoBack) router.back(); else router.push(routes.shop);
  };
  const remove = (row: QuoteRow, name: string) => {
    setRemoved({ key: row.key, qty: row.qty, index: Object.keys(items).indexOf(row.key), name });
    cart.remove(row.key);
  };
  const undo = () => {
    if (removed && !items[removed.key]) cart.replace(restoreRow(items, removed.key, removed.qty, removed.index));
    setRemoved(null);
  };
  const send = async (download: boolean) => {
    if (disabled || sending.current) return;
    if (!download && !customer.email.trim() && !customer.phone.trim()) { setFormError('Escribe tu celular o tu correo para poder responderte.'); document.getElementById('rpm-buyer-phone')?.focus(); return; }
    sending.current = true; setFormError('');
    const snapshot = fingerprint;
    setBusy(true);
    try {
      const input = { branchId, items: cartItems(items), notes: groups.filter(g => notes[g.product.id]?.trim()).map(g => ({ id: g.product.id, text: notes[g.product.id].trim() })) };
      if (download) await downloadQuote(input);
      else {
        const result = await saveQuote({ ...input, customer, pickupDate, review });
        rememberAccess(result.id, result.token);
        setSaved(result); window.scrollTo({ top: 0, behavior: 'instant' });
        // Lo enviado sale del carrito, para no pedirlo dos veces. Si cambió mientras se enviaba, se conserva.
        if (current.current === snapshot) { cart.replace({}); cartNotes.clear(); }
      }
    } catch (e) { if (step === 2) setFormError((e as Error).message); else toast((e as Error).message); }
    finally { setBusy(false); sending.current = false; }
  };

  if (saved) return <QuoteConfirmation quote={saved} />;
  const next = step === 1 ? best?.next : undefined;
  const total = calc && <>
    {calc.discountCents > 0 && <div><dt>{calc.rule || 'Descuento'}</dt><dd>−{moneyCents(calc.discountCents)}</dd></div>}
    <div><dt>Impuestos</dt><dd>{calc.taxCents === null ? 'Por confirmar' : moneyCents(calc.taxCents)}</dd></div>
    <div><dt>Retiro en {branch?.name}</dt><dd>Gratis</dd></div>
  </>;
  const pdf = <button type="button" className="rpm-q-pdf" disabled={disabled} onClick={() => send(true)}>Descargar PDF</button>;

  return (
    <div className="rpm-q">
      <QuoteHeader title="Mi cotización" onBack={back} description={empty ? 'Aún no tienes productos' : `Paso ${step} de 2 · ${unitsText(units)} · Retiro en ${branch?.name}`} />
      <div className="rpm-q-body">
        {next && <section className="rpm-q-hero" aria-label="Siguiente precio">
          <p>Te {next.missing === 1 ? 'falta' : 'faltan'} <b>{next.missing}</b> de {best.product.name} para pagar <b>{moneyCents(next.tier.priceCents)}</b> por cada una</p>
          <button type="button" className="rpm-q-main" disabled={busy} aria-label={`Agregar ${next.missing} de ${best.product.name}`} onClick={() => cart.replace(reachNext(cart.get(), best))}>Agregar {next.missing}</button>
          <span className="rpm-q-track" aria-hidden><i style={{ width: `${Math.min(1, next.progress) * 100}%` }} /></span>
        </section>}
        {removed && step === 1 && <div className="rpm-q-undo" role="status"><span>Quitaste {removed.name}</span><button type="button" onClick={undo}>Deshacer</button></div>}
        {error ? <div className="rpm-quote-page-error" role="alert"><h2>No pudimos actualizar tu cotización</h2><p>{error}</p><button className="rpm-btn" onClick={() => setRetry(v => v + 1)}>Volver a intentar</button></div>
          : empty ? <section className="rpm-q-empty"><ShoppingBag aria-hidden /><h2>Tu próxima compra empieza aquí</h2><p>Agrega los productos que te interesan. No necesitas una cuenta.</p><Link className="rpm-q-main" href={routes.shop}>Explorar productos</Link></section>
          : !calc ? <div className="rpm-quote-loading" role="status">Actualizando cantidades y precios…</div>
          : step === 1 ? <>
            <div className="rpm-q-title"><h2 ref={heading} tabIndex={-1}>Tus productos</h2><Link href={routes.shop}>Agregar más productos</Link></div>
            {ready && calc.issues.map(x => <div key={x.key + x.message} className="rpm-quote-issue" role="alert"><p>{x.message}</p><button disabled={busy} onClick={() => cart.remove(x.key)}>Quitar artículo</button></div>)}
            {groups.map(g => <QuoteItem key={g.product.id} group={g} branchId={branchId} disabled={busy} featured={g === best} onRemove={remove} />)}
            <section className="rpm-q-bar" aria-label="Total" aria-busy={!ready}>
              <div>
                <p>Total{calc.taxCents === null ? ' estimado' : ''} · {unitsText(units)}</p>
                <strong>{moneyCents(calc.totalCents)}</strong>
                <p>{calc.discountCents > 0 && `${calc.rule || 'Descuento'}: −${moneyCents(calc.discountCents)} · `}Impuestos {calc.taxCents === null ? 'por confirmar' : `incluidos: ${moneyCents(calc.taxCents)}`} · Retiro gratis en {branch?.name}</p>
              </div>
              <div>{pdf}<button type="button" className="rpm-q-main" disabled={disabled} onClick={() => goTo(2)}>Continuar</button></div>
              {ready && !calc.valid && <p role="status">Revisa los avisos de arriba para continuar.</p>}
              {!initialized && <p>El administrador debe activar el catálogo para recibir solicitudes.</p>}
            </section>
          </> : <div className="rpm-q-data">
            <BuyerForm titleRef={formHeading} customer={customer} busy={busy} error={formError} onChange={v => { setFormError(''); setCustomer(v); }} onSubmit={e => { e.preventDefault(); send(false); }}>
              <PickupPicker days={days} value={pickupDate} disabled={busy} onChange={setPickupDate} place={branch?.name} />
              {instant && <label className="rpm-q-review"><input type="checkbox" checked={review} disabled={busy} onChange={e => setReview(e.target.checked)} /><span>Quiero pedir un mejor precio antes de confirmar<small>RPM te responderá con una propuesta. Tu pedido no se aparta hasta que la aceptes.</small></span></label>}
            </BuyerForm>
            <aside className="rpm-q-summary" aria-label="Tu pedido" aria-busy={!ready}>
              <h2>Tu pedido</h2>
              <ul>{groups.map(g => {
                const options = g.rows.map(r => ({ qty: r.qty, label: variantLabel(variantKey(r.choice)) })).filter(x => x.label);
                return <li key={g.product.id}><span>{g.units} × {g.product.name}{options.length > 0 && <small>{options.map(o => `${o.qty} ${o.label}`).join(', ')}</small>}{notes[g.product.id] && <small>Nota: {notes[g.product.id]}</small>}</span><span>{moneyCents(g.unitCents * g.units)}</span></li>;
              })}</ul>
              <dl>{total}<div className="is-total"><dt>Total{calc.taxCents === null ? ' estimado' : ''}</dt><dd>{moneyCents(calc.totalCents)}</dd></div></dl>
              <button type="submit" form="rpm-buyer-form" className="rpm-q-main" disabled={disabled}>{busy ? 'Enviando…' : confirms ? 'Confirmar pedido' : 'Enviar solicitud'}</button>
              {pdf}
              <p>{confirms ? `Apartamos tus productos al confirmar. Pagas al retirar, el ${longDay(pickupDate)}.` : 'RPM confirma precios y existencias antes de cobrar.'}</p>
            </aside>
          </div>}
        {calc?.demo && !empty && <p className="rpm-q-demo">Catálogo de muestra. Precios y existencias ilustrativos.</p>}
      </div>
    </div>
  );
}

function QuoteConfirmation({ quote }: { quote: SavedQuote }) {
  const href = trackingHref(quote.id, quote.token);
  const copy = async () => { try { await navigator.clipboard.writeText(new URL(href, location.origin).href); toast('Enlace privado copiado.'); } catch { toast('Abre el seguimiento y copia la dirección del navegador.'); } };
  const done = quote.status === 'aceptada';
  return (
    <div className="rpm-q">
      <QuoteHeader title={done ? 'Pedido confirmado' : 'Solicitud enviada'} description={done ? `Gracias, ${quote.customer?.name}. Tus productos ya están apartados.` : `Gracias, ${quote.customer?.name}. RPM va a revisar tu pedido y te responderá.`} />
      <div className="rpm-q-body"><section className="rpm-q-done">
        <dl><div><dt>Referencia</dt><dd>{quote.id.slice(0, 8).toUpperCase()}</dd></div><div><dt>Total{quote.taxCents === null ? ' estimado' : ''}</dt><dd>{moneyCents(quote.totalCents)}</dd></div><div><dt>Retiro</dt><dd>{quote.pickupDate ? `${longDay(quote.pickupDate)}, ` : ''}{quote.branch.name}</dd></div></dl>
        <p>Guarda tu enlace privado: ahí ves {done ? 'cuándo está listo y puedes cancelarlo' : 'la respuesta de RPM'} sin iniciar sesión. Compártelo solo con quien deba tener acceso.</p>
        <div><Link className="rpm-q-main" href={href}>Ver mi solicitud</Link><button type="button" className="rpm-q-pdf" onClick={copy}>Copiar enlace privado</button></div>
        <p>{done ? 'Pagas al retirar en la tienda.' : 'Enviar la solicitud no confirma la compra ni reserva existencias.'}</p>
        <Link href={routes.shop}>Seguir comprando</Link>
      </section></div>
    </div>
  );
}
