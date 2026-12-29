'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Minus, Plus, Share2 } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { lineKey, parseLineKey, useCart, useCartUnits } from '@/entities/cart';
import { availText, baseCents, hasVariants, inventoryOf, leftOf, minQtyOf, mixesCategory, poolOf, selectionTotals, tiersOf, unitAt, variantKey, variantLabel, type Product } from '@/entities/product';
import { Stars, type ReviewSummary } from '@/entities/review';
import { addToQuote } from '@/features/add-to-quote';
import { PriceRequest } from '@/features/request-price';
import { FavoriteButton } from '@/features/toggle-favorite';
import { routes } from '@/shared/config/routes';
import { moneyCents, unitsText } from '@/shared/lib/format';
import { RuleProgress } from './RuleProgress';
import { VariantPicker, firstChoice } from './VariantPicker';

/** Comparte el producto: menú del teléfono si existe; si no, WhatsApp. */
function share(p: Product) {
  const url = location.origin + routes.product(p);
  if (navigator.share) { navigator.share({ title: p.name, url }).catch(() => {}); return; }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${p.name} ${url}`)}`, '_blank', 'noopener');
}

/**
 * Compra del producto: filas de precio por cantidad (los escalones suman toda la categoría). La fila que aplica se abre
 * con el contador y el total. Un solo botón agrega y después lleva a la cotización.
 */
export function PurchasePanel({ product: p, rating }: { product: Product; rating: ReviewSummary }) {
  const { products, branchId, branch, config } = useCatalog();
  const cart = useCart();
  const units = useCartUnits();
  const variants = hasVariants(p);
  const [choice, setChoice] = useState(() => firstChoice(p, branchId));
  const variant = variants ? variantKey(choice) : undefined;
  // `inCart` es de este color y talla; `productInCart` suma todos los del producto.
  const inCart = cart[lineKey(p.id, variant)] || 0, productInCart = units[p.id] || 0;
  const left = leftOf(p, branchId, inCart, variant), productLeft = leftOf(p, branchId, productInCart);
  const available = !!inventoryOf(p, branchId)?.enabled;
  const max = left === null ? 999999 : left;
  // Lo que falta para la compra mínima. Con colores y tallas se puede completar entre varias líneas (se revisa en la cotización).
  const min = variants ? 1 : Math.max(1, minQtyOf(p) - inCart);
  const initial = () => (max >= min ? String(min) : '0');
  const [draft, setDraft] = useState(initial);
  const [added, setAdded] = useState(false);
  const [actionsVisible, setActionsVisible] = useState(true);
  const actions = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLSpanElement>(null);
  const refocus = useRef('');
  useEffect(() => { setDraft(initial()); setAdded(false); }, [branchId]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const pool = poolOf(p, products, units, branchId);
  const poolUnits = pool.reduce((s, x) => s + x.qty, 0);
  const counted = productInCart + poolUnits;
  const tierQty = counted + shownQty;
  const unit = unitAt(p, branchId, tierQty);
  const activeMin = rows.filter(t => tierQty >= t.min).at(-1)?.min;
  const next = tiers.find(t => t.min > tierQty);
  const totals = selectionTotals(products, units, branchId, { id: p.id, qty: productInCart + shownQty });
  const soldOut = !available || productLeft === 0 || (!variants && max < min);
  // Se agotó lo que queda de este color y talla, pero falta para el siguiente precio: se completa con otro.
  const capped = variants && left !== null && qty >= max && !!next;

  const set = (value: number) => { setDraft(String(Math.max(min, Math.min(max, value)))); setAdded(false); };
  const step = (delta: number) => { refocus.current = delta < 0 ? 'button:first-child' : 'button:last-child'; set((Number.isFinite(qty) ? Math.floor(qty) : min) + delta); };
  // Tocar un escalón pone la cantidad que falta para alcanzarlo con lo que ya hay en la selección.
  const pick = (tierMin: number) => set(tierMin - counted);
  // Al llegar a otro escalón el contador pasa a esa fila: el control que se usaba conserva el foco.
  useEffect(() => {
    if (refocus.current) picker.current?.querySelector<HTMLElement>(refocus.current)?.focus({ preventScroll: true });
    refocus.current = '';
  }, [draft]);
  const add = () => {
    if (!valid || !addToQuote(p, branchId, qty, variant)) return;
    setDraft(max - qty > 0 ? '1' : '0');
    setAdded(true);
  };
  const [stock, tone] = availText(p, branchId, inCart, variant);
  const choose = (c: typeof choice) => {
    const room = leftOf(p, branchId, cart[lineKey(p.id, variantKey(c))] || 0, variantKey(c));
    setChoice(c); setAdded(false);
    setDraft(d => String(Math.min(Math.max(1, Math.floor(Number(d)) || 1), room ?? 999999)));
  };
  const mine = Object.entries(cart).filter(([key]) => parseLineKey(key).id === p.id).map(([key, n]) => `${n} en ${variantLabel(parseLineKey(key).variant)}`);
  const cta = added
    ? <Link className="rpm-buy-cta is-added" href={routes.quote}><Check aria-hidden />Agregado. Ver mi cotización</Link>
    : <button type="button" className="rpm-buy-cta" disabled={!valid} onClick={add}>Agregar a mi cotización</button>;

  return (
    <section className="rpm-detail-info" aria-labelledby="rpm-product-title">
      <div className="rpm-detail-heading">
        <h1 id="rpm-product-title">{p.name}</h1>
        <div className="rpm-detail-heading-actions">
          <button type="button" className="rpm-detail-favorite rpm-detail-share" aria-label="Compartir producto" onClick={() => share(p)}><Share2 size={18} aria-hidden /></button>
          <FavoriteButton id={p.id} name={p.name} className="rpm-detail-favorite" />
        </div>
      </div>
      <p className="rpm-buy-muted">Código {p.sku}</p>
      {rating.count > 0 && (
        <a className="rpm-detail-rating" href="#opiniones">
          <Stars value={rating.average} size={15} />
          <strong>{rating.average.toLocaleString('es-PA', { maximumFractionDigits: 1 })}</strong>
          <span>{rating.count} {rating.count === 1 ? 'opinión' : 'opiniones'}</span>
        </a>
      )}
      {!soldOut ? <>
        {variants && <VariantPicker product={p} branchId={branchId} value={choice} onChange={choose} />}
        <div className="rpm-buy-rows" role="group" aria-label="Precio por cantidad">
          {rows.map((t, i) => {
            const on = t.min === activeMin;
            // Con lo que ya hay en la cotización, un escalón puede quedar superado; con las existencias, inalcanzable.
            const reachable = t.min - counted <= (variants ? productLeft ?? 999999 : max) && (rows[i + 1]?.min ?? Infinity) > counted + min;
            return (
              <div key={t.min} className={on ? 'is-on' : undefined}>
                <button type="button" aria-pressed={on} disabled={!on && !reachable} onClick={() => { if (!on) pick(t.min); }}>
                  <span>{t.min === 1 ? 'Por unidad' : `Desde ${t.min} unidades`}</span>
                  <b>{moneyCents(t.priceCents)} <small>c/u</small></b>
                </button>
                {on && (
                  <div className="rpm-buy-pick">
                    <span ref={picker} className="rpm-buy-step">
                      <button type="button" aria-label="Quitar una unidad" disabled={!Number.isFinite(qty) || qty <= min} onClick={() => step(-1)}><Minus aria-hidden /></button>
                      <input type="number" inputMode="numeric" aria-label="Cantidad" min={min} max={max} step={1} value={draft} onChange={e => { setDraft(e.target.value); setAdded(false); refocus.current = 'input'; }} />
                      <button type="button" aria-label="Agregar una unidad" disabled={qty >= max} onClick={() => step(1)}><Plus aria-hidden /></button>
                    </span>
                    <p role="status">{valid
                      ? <><strong>{moneyCents(unit * qty)}</strong><small>Total</small></>
                      : <small>{max === 0 ? 'Ya agregaste todas las disponibles' : `Escribe entre ${min} y ${max}`}</small>}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {tiers.length > 0 && <p className="rpm-buy-next">{capped ? <>Son todas las de {variantLabel(variant)}. Suma otro color o talla para pagar <b>{moneyCents(next!.priceCents)}</b> c/u</> : next ? <>Con <b>{next.min - tierQty} más</b>, cada una baja a <b>{moneyCents(next.priceCents)}</b></> : 'Ya tienes el mejor precio por unidad'}</p>}
        {minQtyOf(p) > 1 && <p className="rpm-buy-muted">Compra mínima: {unitsText(minQtyOf(p))}{variants ? ', entre todos los colores y tallas' : ''}</p>}
        {variants && mine.length > 0 && <p className="rpm-buy-muted">En tu cotización: {mine.join(', ')}.{tiers.length > 0 ? ' También cuentan para el precio.' : ''}</p>}
        {!variants && tiers.length > 0 && counted > 0 && <p className="rpm-buy-muted">Este precio ya cuenta {counted === 1 ? 'la unidad' : `las ${counted} unidades`} {mixes ? `de ${p.cat} ` : ''}que tienes en tu cotización.</p>}
        <RuleProgress rules={config.rules} branchId={branchId} totals={totals} />
        <div ref={actions}>{cta}</div>
        <p className="rpm-buy-facts"><span className={`is-${tone}`}>{stock}{variants && left ? ` en ${variantLabel(variant)}` : ''}</span><span>Retiro gratis en {branch?.name}</span>{!variants && inCart > 0 && !added && <Link href={routes.quote}>Ya tienes {unitsText(inCart)} en tu cotización</Link>}</p>
      </> : (
        <div className="rpm-detail-soldout">
          <p><strong>{productLeft === 0 && productInCart > 0 ? 'Ya tienes todas las unidades disponibles' : left ? `No alcanza para la compra mínima de ${unitsText(minQtyOf(p))}` : 'Agotado'}</strong></p>
          <p>{productInCart > 0 ? <Link href={routes.quote}>Ver mi cotización</Link> : `Por ahora no hay unidades suficientes en ${branch?.name}.`}</p>
        </div>
      )}

      <PriceRequest product={p} />

      {!soldOut && !actionsVisible && (
        <div className="rpm-detail-sticky" role="region" aria-label="Agregar a mi cotización">
          <div><strong>{valid ? moneyCents(unit * qty) : '—'}</strong><span>{valid ? `${unitsText(qty)} · ${moneyCents(unit)} c/u` : 'Revisa la cantidad'}</span></div>
          {added ? <Link className="rpm-buy-cta is-added" href={routes.quote}>Ver cotización</Link> : <button type="button" className="rpm-buy-cta" disabled={!valid} onClick={add}>Agregar</button>}
        </div>
      )}
    </section>
  );
}
