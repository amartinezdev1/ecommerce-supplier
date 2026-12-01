'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Minus, Plus, Share2, TrendingDown } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { useCart } from '@/entities/cart';
import { baseCents, bestSaving, inventoryOf, leftOf, minQtyOf, mixesCategory, poolOf, selectionTotals, tiersOf, unitAt, type Product } from '@/entities/product';
import { Stars, type ReviewSummary } from '@/entities/review';
import { addToQuote } from '@/features/add-to-quote';
import { useChangeBranch } from '@/features/change-branch';
import { FavoriteButton } from '@/features/toggle-favorite';
import { routes } from '@/shared/config/routes';
import { moneyCents, unitsText } from '@/shared/lib/format';
import { openOverlay } from '@/shared/model/overlay';
import { branchStock, otherBranchWithStock } from './branchStock';
import { RuleProgress } from './RuleProgress';

const pct = (price: number, base: number) => (base > 0 ? Math.max(0, Math.round((1 - price / base) * 100)) : 0);

/** Comparte el producto: menú del teléfono si existe; si no, WhatsApp. */
function share(p: Product) {
  const url = location.origin + routes.product(p);
  if (navigator.share) { navigator.share({ title: p.name, url }).catch(() => {}); return; }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${p.name} ${url}`)}`, '_blank', 'noopener');
}

/**
 * Nombre, calificación, precio según la cantidad, escalones por volumen (que suman toda la categoría),
 * compra mínima, avance hacia el descuento general y disponibilidad por sucursal.
 */
export function PurchasePanel({ product: p, rating }: { product: Product; rating: ReviewSummary }) {
  const { products, branchId, branch, config } = useCatalog();
  const changeBranch = useChangeBranch();
  const cart = useCart();
  const inCart = cart[p.id] || 0;
  const left = leftOf(p, branchId, inCart);
  const available = !!inventoryOf(p, branchId)?.enabled;
  const max = left === null ? 999999 : left;
  // Lo que falta para la compra mínima, contando lo que ya está en la selección.
  const min = Math.max(1, minQtyOf(p) - inCart);
  const initial = () => (max >= min ? String(min) : '0');
  const [draft, setDraft] = useState(initial);
  const [added, setAdded] = useState(false);
  const [actionsVisible, setActionsVisible] = useState(true);
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => { setDraft(initial()); setAdded(false); }, [branchId]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const valid = available && draft !== '' && Number.isInteger(qty) && qty >= min && qty <= max;
  const base = baseCents(p, branchId), tiers = tiersOf(p, branchId);
  const rows = [{ min: 1, priceCents: base }, ...tiers];
  const shownQty = valid ? qty : min;
  // Escalón por categoría: cuentan las unidades de este producto y las de su categoría que ya están en la selección.
  const mixes = mixesCategory(p);
  const pool = poolOf(p, products, cart, branchId);
  const poolUnits = pool.reduce((s, x) => s + x.qty, 0);
  const tierQty = inCart + shownQty + poolUnits;
  const unit = unitAt(p, branchId, tierQty);
  const activeMin = rows.filter(t => tierQty >= t.min).at(-1)?.min;
  const next = tiers.find(t => t.min > tierQty);
  const of = mixes ? ` de ${p.cat}` : ''; // los escalones cuentan unidades de toda la categoría
  const totals = selectionTotals(products, cart, branchId, { id: p.id, qty: inCart + shownQty });
  const soldOut = !available || (left === 0 && inCart === 0) || max < min;
  const alt = soldOut ? otherBranchWithStock(p, config.branches, branchId) : null;

  const set = (value: number) => { setDraft(String(Math.max(min, Math.min(max, value)))); setAdded(false); };
  const step = (delta: number) => set((Number.isFinite(qty) ? Math.floor(qty) : min) + delta);
  // Tocar un escalón pone la cantidad que falta para alcanzarlo con lo que ya hay en la selección.
  const pick = (tierMin: number) => set(tierMin - inCart - poolUnits);
  const add = (quote: boolean) => {
    if (!valid || !addToQuote(p, branchId, qty)) return;
    setAdded(true);
    setDraft(max - qty > 0 ? '1' : '0');
    if (quote) openOverlay({ kind: 'quote' });
  };
  const addLabel = added ? <><Check size={18} aria-hidden />Agregado a mi selección</> : `Agregar ${valid ? unitsText(qty) + ' ' : ''}a mi selección`;
  const openReviews = () => { if (location.hash === '#opiniones') window.dispatchEvent(new HashChangeEvent('hashchange')); };

  return (
    <section className="rpm-detail-info" aria-labelledby="rpm-product-title">
      <div className="rpm-detail-heading">
        <h1 id="rpm-product-title">{p.name}</h1>
        <div className="rpm-detail-heading-actions">
          <button type="button" className="rpm-detail-favorite rpm-detail-share" aria-label="Compartir producto" onClick={() => share(p)}><Share2 size={18} aria-hidden /></button>
          <FavoriteButton id={p.id} name={p.name} className="rpm-detail-favorite" />
        </div>
      </div>
      {rating.count > 0 && (
        <a className="rpm-detail-rating" href="#opiniones" onClick={openReviews}>
          <Stars value={rating.average} size={15} />
          <strong>{rating.average.toLocaleString('es-PA', { maximumFractionDigits: 1 })}</strong>
          <span>{rating.count} {rating.count === 1 ? 'opinión' : 'opiniones'}</span>
        </a>
      )}

      {!soldOut ? <>
        <div className="rpm-detail-pricing">
          <div><strong>{moneyCents(unit)}</strong><span>/ unidad {tierQty > shownQty ? `· escalón de ${unitsText(tierQty)}` : `con ${unitsText(shownQty)}`}</span></div>
          <p>{unit < base ? `Precio base ${moneyCents(base)} · ahorras ${pct(unit, base)} % por volumen` : tiers.length ? `Ahorra hasta ${bestSaving(p, branchId)} % comprando por volumen` : config.demo ? 'Precio de ejemplo' : `Precio en ${branch?.name}`}</p>
        </div>

        <div className="rpm-detail-buy">
          <div className="rpm-detail-quantity-row">
            <div className="rpm-detail-quantity-label">
              <label htmlFor="rpm-detail-quantity">Cantidad</label>
              {minQtyOf(p) > 1 && <small>Compra mínima: {unitsText(minQtyOf(p))}{inCart ? ` · ya tienes ${inCart}` : ''}</small>}
            </div>
            <div className="rpm-detail-quantity">
              <button type="button" aria-label="Quitar una unidad" disabled={!Number.isFinite(qty) || qty <= min} onClick={() => step(-1)}><Minus size={16} aria-hidden /></button>
              <input id="rpm-detail-quantity" type="number" inputMode="numeric" min={min} max={max} step={1} value={draft} onChange={e => { setDraft(e.target.value); setAdded(false); }} />
              <button type="button" aria-label="Agregar una unidad" disabled={qty >= max} onClick={() => step(1)}><Plus size={16} aria-hidden /></button>
            </div>
          </div>
          {tiers.length > 0 && <>
            {mixes && (
              <div className="rpm-detail-pool">
                <p><strong>El escalón suma todo lo de {p.cat}.</strong> {poolUnits
                  ? `${shownQty}${inCart ? ` + ${inCart} que ya tienes` : ''} de este producto + ${poolUnits} de ${p.cat} en tu selección = ${unitsText(tierQty)}.`
                  : `Combina este producto con otros de ${p.cat} para llegar antes al escalón.`}</p>
                {pool.length > 0 && <ul aria-label={`Productos de ${p.cat} en tu selección`}>
                  {pool.slice(0, 6).map(x => <li key={x.product.id}>{x.product.name} · {x.qty} u.</li>)}
                  {pool.length > 6 && <li>y {pool.length - 6} más</li>}
                </ul>}
              </div>
            )}
            <div className="rpm-detail-ladder" role="group" aria-label={`Precio por cantidad${of}`}>
              {rows.map(t => (
                <button key={t.min} type="button" className={t.min === activeMin ? 'is-on' : undefined} aria-pressed={t.min === activeMin} disabled={t.min - inCart - poolUnits > max} onClick={() => pick(t.min)}>
                  <span>Desde {unitsText(t.min)}</span>
                  <small>{t.priceCents < base ? `−${pct(t.priceCents, base)} %` : ''}</small>
                  <b>{moneyCents(t.priceCents)} <small>c/u</small></b>
                </button>
              ))}
            </div>
            <p className="rpm-detail-nudge" role="status"><TrendingDown size={16} aria-hidden />
              {next ? `Agrega ${next.min - tierQty} más${of} y paga ${moneyCents(next.priceCents)} c/u (−${pct(next.priceCents, base)} %).` : 'Ya tienes el mejor precio por volumen.'}
            </p>
          </>}
        </div>

        <p className="rpm-detail-total" role="status">
          {valid ? <><span>Importe estimado</span><strong>{moneyCents(unit * qty)}</strong></> : <span>{max === 0 ? 'Ya agregaste todas las unidades disponibles.' : `Indica una cantidad entera entre ${min} y ${max}.`}</span>}
        </p>
        <RuleProgress rules={config.rules} branchId={branchId} totals={totals} />
        <div ref={actions} className="rpm-detail-actions">
          <button type="button" className="rpm-detail-add" disabled={!valid} onClick={() => add(false)}>{addLabel}</button>
          <button type="button" className="rpm-detail-request" disabled={!valid} onClick={() => add(true)}>Agregar y solicitar cotización</button>
        </div>
      </> : (
        <div className="rpm-detail-soldout">
          <p><strong>{available && max < min && left !== 0 ? `No hay unidades suficientes para la compra mínima (${unitsText(minQtyOf(p))}) en ${branch?.name}` : `Agotado en ${branch?.name}`}</strong></p>
          {alt !== null ? <>
            <p>{branchStock(p, config.branches[alt].id)[0] === 'Por confirmar' ? `En ${config.branches[alt].name} la existencia está por confirmar.` : `Hay ${branchStock(p, config.branches[alt].id)[0]} en ${config.branches[alt].name}.`} Si cambias de sucursal, los precios de tu selección pasan a esa sucursal.</p>
            <button type="button" className="rpm-detail-add" onClick={() => changeBranch(alt)}>Cambiar a {config.branches[alt].name}</button>
          </> : <p>Por ahora no hay unidades en ninguna sucursal.</p>}
        </div>
      )}

      {inCart > 0 && (
        <div className="rpm-detail-purchase-notes">
          <p>Ya tienes {unitsText(inCart)} en tu selección · <button type="button" className="rpm-detail-inline-link" onClick={() => openOverlay({ kind: 'quote' })}>Ver selección</button></p>
        </div>
      )}

      {!soldOut && !actionsVisible && (
        <div className="rpm-detail-sticky" role="region" aria-label="Agregar a mi selección">
          <div><strong>{valid ? moneyCents(unit * qty) : '—'}</strong><span>{valid ? `${unitsText(qty)} · ${moneyCents(unit)} c/u` : 'Revisa la cantidad'}</span></div>
          <button type="button" className="rpm-detail-add" disabled={!valid} onClick={() => add(false)}>{added ? <><Check size={18} aria-hidden />Agregado</> : 'Agregar'}</button>
        </div>
      )}
    </section>
  );
}
