'use client';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useCatalog, type Rule } from '@/entities/catalog';
import { routes } from '@/shared/config/routes';
import { money } from '@/shared/lib/format';

function ruleText(r: Rule): [string, string] {
  const pct = (r.discountBps / 100).toLocaleString('es', { maximumFractionDigits: 2 }) + '%';
  if (r.type === 'units') return [pct, `de descuento al cotizar ${r.threshold} unidades o más.`];
  if (r.type === 'mixed') return [pct, `de descuento al combinar dos o más productos y sumar ${r.threshold} unidades.`];
  return [pct, `de descuento en cotizaciones desde ${money(r.threshold / 100)}.`];
}

/** Franja de descuento: la regla general activa de mayor descuento en la sucursal. */
export function DealBanner() {
  const { config, branchId } = useCatalog();
  const r = config.rules.filter(x => x.enabled && (!x.branchId || x.branchId === branchId)).sort((a, b) => b.discountBps - a.discountBps)[0];
  if (!r) return null;
  const [pct, text] = ruleText(r);
  return (
    <section className="r7-deal" aria-labelledby="r7-deal-title">
      <div className="r7-deal-copy">
        <p className="r7-hero-kicker">{r.name}</p>
        <h2 id="r7-deal-title"><span>{pct}</span> {text}</h2>
        <p>Se aplica automáticamente en tu cotización{r.branchId ? ' de esta sucursal' : ''}.</p>
        <Link className="r7-hero-primary rpm-link" href={routes.shop}>Explorar productos <ArrowRight size={16} aria-hidden /></Link>
      </div>
      <div className="r7-deal-mark" aria-hidden="true">{pct}</div>
    </section>
  );
}
