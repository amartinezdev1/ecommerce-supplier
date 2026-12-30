'use client';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAdmin } from '@/entities/admin';
import { cartItems, lineKey, parseLineKey } from '@/entities/cart';
import { choicesOf, hasVariants, leftOf, searchProducts, unitPrice, variantKey, variantLabel, type Product } from '@/entities/product';
import { lineKeyOf, refOf, whatsappNumber, whatsappTab, type Calculation, type SavedQuote } from '@/entities/quote';
import { api } from '@/shared/api';
import { toCents } from '@/shared/lib/cents';
import { money, moneyCents } from '@/shared/lib/format';
import { isClosed, longDay, pickupDays, todayInPanama } from '@/shared/lib/pickup';
import { toast } from '@/shared/model/toast';
import { Failure, MoneyInput, PageHead, Thumb, useCrumb, usePopover } from '@/shared/ui/panel';

type Mode = 'propuesta' | 'pedido' | 'entregada';
const cents = (text?: string) => { try { return toCents(text) || null; } catch { return null; } };

/** Arma una cotización, un pedido o una venta para quien escribe o llega a la tienda. */
export function NewQuote() {
  const { data, store, isVisible, reload, refreshCounts } = useAdmin();
  const params = useSearchParams(), branchId = store.id;
  const products = data.products.filter(isVisible);
  const asked = products.find(p => p.id === Number(params.get('producto'))), contact = params.get('contacto') || '', simple = asked && !hasVariants(asked) ? asked : null;
  const [items, setItems] = useState<Record<string, number>>(() => (simple ? { [lineKey(simple.id)]: Math.max(1, Number(params.get('cantidad')) || 1) } : {}));
  const [prices, setPrices] = useState<Record<string, string>>(() => (simple && Number(params.get('precio')) ? { [lineKey(simple.id)]: (Number(params.get('precio')) / 100).toFixed(2) } : {}));
  const [special, setSpecial] = useState(params.get('solicitud'));
  const [choosing, setChoosing] = useState<Product | null>(asked && hasVariants(asked) ? asked : null);
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState(contact.includes('@') ? '' : contact);
  const [email, setEmail] = useState(contact.includes('@') ? contact : '');
  const today = todayInPanama(), days = [...(isClosed(today) ? [] : [today]), ...pickupDays(6)];
  const [pickupDate, setPickupDate] = useState(days[0]);
  const [calc, setCalc] = useState<Calculation | null>(null);
  const [saved, setSaved] = useState<{ quote: SavedQuote; mode: Mode } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sequence = useRef(0), keys = Object.keys(items), found = usePopover();
  useCrumb('Nueva');

  // Los precios por cantidad salen del mismo cálculo que usa la tienda.
  useEffect(() => {
    const n = ++sequence.current;
    if (!Object.keys(items).length) { setCalc(null); return; }
    api<Calculation>('calculate', { branchId, items: cartItems(items) }).then(q => { if (n === sequence.current) { setCalc(q); setError(''); } }).catch(e => { if (n === sequence.current) setError((e as Error).message); });
  }, [items, branchId]);

  const setQty = (key: string, qty: number) => setItems(v => { const next = { ...v }; if (qty > 0) next[key] = Math.min(999999, qty); else delete next[key]; return next; });
  const addOne = (key: string) => { setSaved(null); setQty(key, (items[key] || 0) + 1); };
  const choose = (p: Product) => { found.setOpen(false); setQuery(''); if (hasVariants(p)) setChoosing(p); else addOne(lineKey(p.id)); };
  const lineOf = (key: string) => calc?.lines.find(l => lineKeyOf(l) === key);
  const unitOf = (key: string) => (prices[key] === undefined ? lineOf(key)?.unitCents ?? 0 : cents(prices[key]) ?? 0);
  const custom = keys.some(k => prices[k] !== undefined && cents(prices[k]) !== lineOf(k)?.unitCents), taxBps = data.config.taxBps;
  const normal = keys.reduce((s, k) => s + (lineOf(k)?.baseCents ?? 0) * items[k], 0), net = !calc ? 0 : custom ? keys.reduce((s, k) => s + unitOf(k) * items[k], 0) : calc.subtotalCents - calc.discountCents;
  const tax = taxBps === null ? null : custom ? Math.round(net * taxBps / 10000) : calc?.taxCents ?? 0, total = net + (tax || 0);
  const ready = !busy && !!calc?.valid && calc.lines.length === keys.length && keys.every(k => lineOf(k)?.qty === items[k] && unitOf(k) > 0);
  const known = name.trim().length >= 2 && (!!phone.trim() || !!email.trim());

  const messageFor = (quote: SavedQuote) => (link: string) => (quote.status === 'oferta disponible'
    ? `Hola ${quote.customer?.name}, esta es tu cotización de RPM: ${moneyCents(quote.totalCents)}. Acéptala aquí: ${link}`
    : `Hola ${quote.customer?.name}, apartamos tu pedido de RPM. Retiras el ${longDay(quote.pickupDate!)}. Total: ${moneyCents(quote.totalCents)}. Detalle: ${link}`);
  const submit = async (mode: Mode) => {
    const tab = mode !== 'entregada' && whatsappNumber(phone) ? whatsappTab() : null;
    setBusy(true); setError('');
    try {
      const quote = await api<SavedQuote>('admin/quote-create', {
        mode, items: cartItems(items), pickupDate: mode === 'entregada' ? null : pickupDate,
        customer: known || mode !== 'entregada' ? { type: 'particular', name, phone, email } : undefined,
        ...(custom ? { prices: Object.fromEntries(keys.map(k => [k, unitOf(k)])) } : {}),
      });
      await tab?.send(quote, messageFor(quote), quote.token).catch(e => toast((e as Error).message));
      if (special) await api('admin/price-request-status', { id: Number(special), status: 'respondida' }).catch(() => {});
      setSaved({ quote, mode }); setItems({}); setPrices({}); setSpecial(null); setChoosing(null); setName(''); setPhone(''); setEmail('');
      await Promise.all([reload(), refreshCounts()]).catch(() => {});
    } catch (e) { tab?.close(); setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const copy = async (quote: SavedQuote) => { try { await navigator.clipboard.writeText(`${location.origin}/cotizacion/seguimiento/${quote.id}#acceso=${encodeURIComponent(quote.token)}`); toast('Enlace copiado.'); } catch { toast('No se pudo copiar el enlace.'); } };
  const results = query.trim() ? searchProducts(products, query) : products;
  return (
    <>
      <PageHead title="Nueva cotización" sub="Para clientes en tienda o por WhatsApp">
        <button type="button" className="btn" disabled={!ready} onClick={() => submit('entregada')}>Se lo lleva ahora</button>
        <button type="button" className="btn" disabled={!ready || !known} onClick={() => submit('pedido')}>Apartar pedido</button>
        <button type="button" className="btn main" disabled={!ready || !known} onClick={() => submit('propuesta')}>{busy ? 'Guardando…' : 'Enviar propuesta'}</button>
      </PageHead>
      <Failure>{error}</Failure>
      {saved && !keys.length && <div className="good" role="status"><b>{saved.mode === 'propuesta' ? 'Propuesta creada' : saved.mode === 'pedido' ? 'Pedido apartado' : 'Venta registrada'} {refOf(saved.quote)}</b><p>{saved.quote.customer?.name} · {moneyCents(saved.quote.totalCents)}</p>{saved.mode !== 'entregada' && <button type="button" className="link" onClick={() => copy(saved.quote)}>Copiar enlace para el cliente</button>}</div>}
      <div className="cols">
        <section className="box pad" style={{ overflow: 'visible' }}>
          <h2>Productos{keys.length > 0 && ` · ${keys.length}`}</h2>
          <div className="found" ref={found.ref}>
            <input className="in" type="search" placeholder="Buscar un producto para agregar" aria-label="Buscar un producto para agregar" value={query} onFocus={() => found.setOpen(true)} onClick={() => found.setOpen(true)} onChange={e => { setQuery(e.target.value); found.setOpen(true); }} onKeyDown={e => { if (e.key === 'Enter' && query.trim() && results[0]) { e.preventDefault(); choose(results[0]); } }} />
            {found.open && <div className="pop">{results.slice(0, 30).map(p => { const left = leftOf(p, branchId, 0); return <button key={p.id} type="button" disabled={left === 0} onClick={() => choose(p)}><Thumb src={p.photo} /><span><b>{p.name}</b><br /><span className={left !== null && left <= 5 ? 'red' : 'mut'}>{left === null ? 'Por confirmar' : left === 0 ? 'Agotado' : `Quedan ${left}`}</span></span><em>{money(unitPrice(p, branchId))}</em></button>; })}{!results.length && <p>No encontramos ese producto.</p>}</div>}
          </div>
          {choosing && <div className="gt" role="group" aria-label={`Colores y tallas de ${choosing.name}`}>
            <div className="bar"><p><b>{choosing.name}</b><br /><span className="mut">Toca cada color y talla que lleva.</span></p><button type="button" className="btn" onClick={() => setChoosing(null)}>Listo</button></div>
            <div className="choices">{choicesOf(choosing).map(c => { const variant = variantKey(c), key = lineKey(choosing.id, variant), left = leftOf(choosing, branchId, items[key] || 0, variant); return <button key={variant} type="button" disabled={left === 0} onClick={() => addOne(key)}><b>{variantLabel(variant)}{items[key] > 0 && ` · ${items[key]}`}</b><small>{left === null ? 'Por confirmar' : left === 0 ? 'No quedan' : `Quedan ${left}`}</small></button>; })}</div>
          </div>}
          {keys.map(key => {
            const { id, variant } = parseLineKey(key), p = data.products.find(x => x.id === id), line = lineOf(key), label = `${p?.name}${variant ? ` ${variantLabel(variant)}` : ''}`, issue = calc?.issues.find(i => i.key === key);
            return (
              <div key={key} className="li ed">
                <Thumb src={p?.photo} /><span><b>{p?.name}</b><small>{[variantLabel(variant), line && `Normal ${moneyCents(line.baseCents)}`].filter(Boolean).join(' · ')}</small>{issue && <small className="red">{issue.message}</small>}<button type="button" className="x" aria-label={`Quitar ${label}`} onClick={() => setQty(key, 0)}>Quitar</button></span>
                <input className="in" type="number" min={1} aria-label={`Cantidad de ${label}`} value={items[key]} onFocus={e => e.target.select()} onChange={e => { const n = Math.floor(Number(e.target.value)); if (n > 0) setQty(key, n); }} />
                <MoneyInput aria-label={`Precio por unidad de ${label}`} value={prices[key] ?? (line ? (line.unitCents / 100).toFixed(2) : '')} onChange={e => setPrices(v => ({ ...v, [key]: e.target.value }))} />
                <b className="n">{moneyCents(unitOf(key) * items[key])}</b>
              </div>
            );
          })}
          {!keys.length && !choosing && <p className="empty">Agrega el primer producto.</p>}
          <div className="sum"><span>Precio normal</span><span>{moneyCents(normal)}</span>{normal > net && <><span>Ahorro del cliente</span><span>{moneyCents(normal - net)}</span></>}<span>Impuesto</span><span>{tax === null ? 'Por confirmar' : moneyCents(tax)}</span><span className="t">Total</span><span className="t">{moneyCents(total)}</span></div>
        </section>
        <div>
          <section className="box pad"><h2>Cliente</h2>
            <label className="f">Nombre<input className="in" maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label>
            <label className="f">WhatsApp<input className="in" type="tel" maxLength={40} value={phone} onChange={e => setPhone(e.target.value)} /></label>
            <label className="f">Correo (opcional)<input className="in" type="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label>
            {!known && <p className="mut sm">Para cotizar o apartar hacen falta el nombre y un celular o correo. Si se lo lleva ahora, puedes dejarlo vacío.</p>}
          </section>
          <section className="box pad"><label className="f">Día de retiro<select className="in" value={pickupDate} onChange={e => setPickupDate(e.target.value)}>{days.map(d => <option key={d} value={d}>{d === today ? 'Hoy' : longDay(d)}</option>)}</select></label></section>
        </div>
      </div>
    </>
  );
}
