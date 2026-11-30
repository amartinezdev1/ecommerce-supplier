'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Minus, Plus, TrendingDown } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { useCart } from '@/entities/cart';
import { availText, baseCents, bestSaving, inventoryOf, leftOf, tiersOf, unitAt, type Product } from '@/entities/product';
import { addToQuote } from '@/features/add-to-quote';
import { FavoriteButton } from '@/features/toggle-favorite';
import { moneyCents, unitsText } from '@/shared/lib/format';
import { openOverlay } from '@/shared/model/overlay';

const pct = (price: number, base: number) => (base > 0 ? Math.max(0, Math.round((1 - price / base) * 100)) : 0);

/** Nombre, precio según la cantidad elegida, escalones por volumen y botones para agregar a la selección. */
export function PurchasePanel({ product: p }: { product: Product }) {
  const { branchId, branch, config } = useCatalog();
  const cart = useCart();
  const inCart = cart[p.id] || 0;
  const left = leftOf(p, branchId, inCart);
  const available = !!inventoryOf(p, branchId)?.enabled;
  const max = left === null ? 999999 : left;
  const [draft, setDraft] = useState(max > 0 ? '1' : '0');
  const [added, setAdded] = useState(false);
  const [actionsVisible, setActionsVisible] = useState(true);
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => { setDraft(max > 0 ? '1' : '0'); setAdded(false); }, [branchId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!added) return; const t = setTimeout(() => setAdded(false), 1800); return () => clearTimeout(t); }, [added]);
  // La barra fija de móvil aparece solo cuando los botones principales salen de la pantalla.
  useEffect(() => {
    const el = actions.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setActionsVisible(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [available]);

  const qty = Number(draft);
  const valid = available && draft !== '' && Number.isInteger(qty) && qty >= 1 && qty <= max;
  const base = baseCents(p, branchId), tiers = tiersOf(p, branchId);
  const rows = [{ min: 1, priceCents: base }, ...tiers];
  const shownQty = valid ? qty : 1;
  const unit = unitAt(p, branchId, shownQty);
  const activeMin = rows.filter(t => shownQty >= t.min).at(-1)?.min;
  const next = tiers.find(t => t.min > shownQty);
  const [stock, tone] = availText(p, branchId, inCart);

  const set = (value: number) => { setDraft(String(Math.max(max > 0 ? 1 : 0, Math.min(max, value)))); setAdded(false); };
  const step = (delta: number) => set((Number.isFinite(qty) ? Math.floor(qty) : 0) + delta);
  const add = (quote: boolean) => {
    if (!valid || !addToQuote(p, branchId, qty)) return;
    setAdded(true);
    setDraft(max - qty > 0 ? '1' : '0');
    if (quote) openOverlay({ kind: 'quote' });
  };
  const addLabel = added ? <><Check size={18} aria-hidden />Agregado a mi selección</> : `Agregar ${valid ? unitsText(qty) + ' ' : ''}a mi selección`;

  return (
    <section className="rpm-detail-info" aria-labelledby="rpm-product-title">
      <div className="rpm-detail-heading"><h1 id="rpm-product-title">{p.name}</h1><FavoriteButton id={p.id} name={p.name} className="rpm-detail-favorite" /></div>

      {available ? <>
        <div className="rpm-detail-pricing">
          <div><strong>{moneyCents(unit)}</strong><span>/ unidad con {unitsText(shownQty)}</span></div>
          <p>{unit < base ? `Precio base ${moneyCents(base)} · ahorras ${pct(unit, base)} % por volumen` : tiers.length ? `Ahorra hasta ${bestSaving(p, branchId)} % comprando por volumen` : config.demo ? 'Precio de ejemplo' : `Precio en ${branch?.name}`}</p>
        </div>

        <div className="rpm-detail-buy">
          <div className="rpm-detail-quantity-row">
            <label htmlFor="rpm-detail-quantity">Cantidad</label>
            <div className="rpm-detail-quantity">
              <button type="button" aria-label="Quitar una unidad" disabled={!Number.isFinite(qty) || qty <= 1} onClick={() => step(-1)}><Minus size={16} aria-hidden /></button>
              <input id="rpm-detail-quantity" type="number" inputMode="numeric" min={1} max={max} step={1} value={draft} onChange={e => { setDraft(e.target.value); setAdded(false); }} />
              <button type="button" aria-label="Agregar una unidad" disabled={max === 0 || qty >= max} onClick={() => step(1)}><Plus size={16} aria-hidden /></button>
            </div>
          </div>
          {tiers.length > 0 && <>
            <div className="rpm-detail-ladder" role="group" aria-label="Precio por cantidad">
              {rows.map(t => (
                <button key={t.min} type="button" className={t.min === activeMin ? 'is-on' : undefined} aria-pressed={t.min === activeMin} disabled={t.min > max} onClick={() => set(t.min)}>
                  <span>Desde {unitsText(t.min)}</span>
                  <small>{t.priceCents < base ? `−${pct(t.priceCents, base)} %` : ''}</small>
                  <b>{moneyCents(t.priceCents)} <small>c/u</small></b>
                </button>
              ))}
            </div>
            <p className="rpm-detail-nudge" role="status"><TrendingDown size={16} aria-hidden />
              {next ? `Agrega ${next.min - shownQty} más y paga ${moneyCents(next.priceCents)} c/u (−${pct(next.priceCents, base)} %).` : 'Ya tienes el mejor precio por volumen.'}
            </p>
          </>}
        </div>

        <p className="rpm-detail-total" role="status">
          {valid ? <><span>Importe estimado</span><strong>{moneyCents(unit * qty)}</strong></> : <span>{max === 0 ? 'Ya agregaste todas las unidades disponibles.' : `Indica una cantidad entera entre 1 y ${max}.`}</span>}
        </p>
        <div ref={actions} className="rpm-detail-actions">
          <button type="button" className="rpm-detail-add" disabled={!valid} onClick={() => add(false)}>{addLabel}</button>
          <button type="button" className="rpm-detail-request" disabled={!valid} onClick={() => add(true)}>Agregar y solicitar cotización</button>
        </div>
      </> : <p className="rpm-detail-total">Este artículo no está disponible en la sucursal seleccionada.</p>}

      <div className="rpm-detail-purchase-notes">
        <p className={`rpm-detail-stock is-${tone}`}><span aria-hidden />{stock}</p>
        {inCart > 0 && <p>Ya tienes {unitsText(inCart)} en tu selección · <button type="button" className="rpm-detail-inline-link" onClick={() => openOverlay({ kind: 'quote' })}>Ver selección</button></p>}
        <p>Retiro en tienda · {branch?.name}{config.demo ? ' · Precios de ejemplo' : ''}</p>
      </div>

      {available && !actionsVisible && (
        <div className="rpm-detail-sticky" role="region" aria-label="Agregar a mi selección">
          <div><strong>{valid ? moneyCents(unit * qty) : '—'}</strong><span>{valid ? `${unitsText(qty)} · ${moneyCents(unit)} c/u` : 'Revisa la cantidad'}</span></div>
          <button type="button" className="rpm-detail-add" disabled={!valid} onClick={() => add(false)}>{added ? <><Check size={18} aria-hidden />Agregado</> : 'Agregar'}</button>
        </div>
      )}
    </section>
  );
}
