'use client';
import type { Rule } from '@/entities/catalog';
import { moneyCents, unitsText } from '@/shared/lib/format';

type Totals = { subtotalCents: number; units: number; lines: number };

const pctText = (bps: number) => `${(bps / 100).toLocaleString('es-PA', { maximumFractionDigits: 2 })} %`;
// Igual que en el servidor (lib/pricing.mjs): cuándo se cumple cada tipo de regla y cuánto se avanzó.
const met = (r: Rule, t: Totals) => (r.type === 'spend' ? t.subtotalCents : t.units) >= r.threshold && (r.type !== 'mixed' || t.lines >= 2);
const progress = (r: Rule, t: Totals) => Math.min(1, (r.type === 'spend' ? t.subtotalCents : t.units) / r.threshold);
function missing(r: Rule, t: Totals) {
  if (r.type === 'spend') return moneyCents(r.threshold - t.subtotalCents);
  const units = r.threshold - t.units;
  if (r.type === 'mixed' && t.lines < 2) return units > 0 ? `otro producto y ${unitsText(units)}` : 'otro producto distinto';
  return unitsText(units);
}

/**
 * Avance hacia el descuento general de la tienda (por monto, unidades o productos combinados).
 * Los descuentos no se acumulan: se aplica el mayor que se cumpla, como en la cotización.
 */
export function RuleProgress({ rules, branchId, totals }: { rules: Rule[]; branchId: string; totals: Totals }) {
  const active = rules.filter(r => r.enabled && (!r.branchId || r.branchId === branchId));
  if (!active.length) return null;
  const reached = active.filter(r => met(r, totals)).sort((a, b) => b.discountBps - a.discountBps)[0];
  const next = active.filter(r => !met(r, totals) && r.discountBps > (reached?.discountBps ?? 0))
    .sort((a, b) => progress(b, totals) - progress(a, totals))[0];
  const value = next ? progress(next, totals) : 1;

  return (
    <div className="rpm-rule-progress">
      <p>{next ? `Te faltan ${missing(next, totals)} para ${pctText(next.discountBps)} de descuento en toda tu compra` : `Tu selección ya tiene ${pctText(reached!.discountBps)} de descuento`}</p>
      <div role="progressbar" aria-label="Avance hacia el descuento por compra" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}><span style={{ width: `${value * 100}%` }} /></div>
      <small>
        {next && reached ? `Ya tienes ${pctText(reached.discountBps)} (${reached.name}). ` : ''}
        Tu selección con estas unidades: {moneyCents(totals.subtotalCents)}. {next ? next.name + '. ' : ''}Los descuentos no se acumulan.
      </small>
    </div>
  );
}
