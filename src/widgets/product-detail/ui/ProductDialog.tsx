'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { availability, inventoryOf } from '@/entities/product';
import type { Calculation } from '@/entities/quote';
import { addToQuote } from '@/features/add-to-quote';
import { api } from '@/shared/api';
import { routes } from '@/shared/config/routes';
import { moneyCents } from '@/shared/lib/format';
import { Dialog, Photo } from '@/shared/ui';

/** Detalle de producto: precio por cantidad, importe calculado por la sucursal y "Agregar a mi cotización". */
export function ProductDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const { products, branchId, config } = useCatalog();
  const p = products.find(x => x.id === id);
  const v = p && inventoryOf(p, branchId);
  const available = !!v?.enabled && v.stock !== 0;
  const [qty, setQty] = useState('1');
  const [calc, setCalc] = useState<{ unit: number; amount: string; hint: string; issues: string; valid: boolean; busy: boolean }>(
    { unit: v?.priceCents || 0, amount: moneyCents(v?.priceCents || 0), hint: '', issues: '', valid: false, busy: true });
  const sequence = useRef(0);

  useEffect(() => {
    if (!p || !available) return;
    const n = ++sequence.current, q = Number(qty);
    if (!Number.isInteger(q) || q < 1 || q > 999999) { setCalc(c => ({ ...c, amount: '—', issues: 'Elige una cantidad entera mayor que cero.', valid: false, busy: false })); return; }
    setCalc(c => ({ ...c, busy: true, valid: false, issues: '' }));
    api<Calculation>('calculate', { branchId, items: [{ id, qty: q }] }).then(r => {
      if (n !== sequence.current) return;
      const line = r.lines[0];
      setCalc({
        unit: line?.unitCents ?? 0, amount: line ? moneyCents(line.lineCents) : '—',
        hint: line?.next ? `Agrega ${line.next.remaining} más para obtener ${moneyCents(line.next.priceCents)} por unidad.` : '',
        issues: r.issues.map(x => x.message).join(' '), valid: r.valid, busy: false,
      });
    }).catch(e => { if (n === sequence.current) setCalc(c => ({ ...c, amount: '—', issues: (e as Error).message, valid: false, busy: false })); });
  }, [qty, branchId, id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return null;
  const step = (d: number) => setQty(String(Math.max(1, Math.min(999999, (Number(qty) || 1) + d))));
  const add = () => { if (addToQuote(p, branchId, Number(qty))) onClose(); };

  const footer = available ? (
    <>
      <div className="rpm-product-purchase">
        <div className="rpm-product-quantity">
          <label htmlFor="r5-detail-qty">Cantidad</label>
          <div className="r5-quantity">
            <button aria-label="Reducir cantidad" onClick={() => step(-1)}>−</button>
            <input id="r5-detail-qty" type="number" min={1} max={999999} step={1} value={qty} aria-label="Cantidad" onChange={e => setQty(e.target.value)} />
            <button aria-label="Aumentar cantidad" onClick={() => step(1)}>+</button>
          </div>
        </div>
        <div className="rpm-product-amount"><span>Importe</span><strong id="rpm-detail-estimate" aria-live="polite" aria-busy={calc.busy || undefined}>{calc.amount}</strong></div>
      </div>
      <p id="rpm-detail-validation" className="rpm-product-validation" role="status">{calc.issues}</p>
      <button className="rpm-product-add" disabled={!calc.valid} onClick={add}><ShoppingBag size={16} aria-hidden /> Agregar a mi cotización</button>
    </>
  ) : (
    <>
      <p className="rpm-product-unavailable">{v?.enabled ? 'Este producto está agotado por el momento.' : `Este producto no está disponible en ${config.branches[0]?.name}.`}</p>
      <Link className="rpm-btn rpm-outline rpm-link" href={routes.shop} onClick={onClose}>Seguir explorando</Link>
    </>
  );

  return (
    <Dialog drawer product eyebrow={p.cat} title={p.name} onClose={onClose} footer={footer}>
      <Photo src={p.photo} label={p.name} className="r5-detail-dialog-photo rpm-product-photo" />
      <div className="rpm-product-price-row">
        <div className="rpm-product-price"><strong id="rpm-detail-unit-price">{moneyCents(available ? calc.unit : v?.priceCents || 0)}</strong><span>por unidad</span></div>
        <span className={`rpm-product-stock${!available ? ' is-unavailable' : ''}`}>{availability(p, branchId)}</span>
      </div>
      {p.description && <p className="rpm-product-description">{p.description}</p>}
      <p className="rpm-product-code">Ref. {p.sku}{config.demo ? ' · Producto de muestra' : ''}</p>
      {v?.enabled && v.tiers.length > 0 && (
        <section className="rpm-product-tiers">
          <h3>Mejor precio por cantidad</h3>
          <div className="rpm-product-tier-grid">
            {[{ min: 1, priceCents: v.priceCents }, ...v.tiers].map(t => (
              <div key={t.min}><span>Desde {t.min} {t.min === 1 ? 'unidad' : 'unidades'}</span><b>{moneyCents(t.priceCents)} <small>c/u</small></b></div>
            ))}
          </div>
          <p id="rpm-detail-hint" className="rpm-product-hint">{calc.hint}</p>
        </section>
      )}
    </Dialog>
  );
}
