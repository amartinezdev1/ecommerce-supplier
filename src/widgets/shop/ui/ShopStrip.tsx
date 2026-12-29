'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { branchWhatsapp } from '@/entities/branch';
import { useCatalog, useListedProducts } from '@/entities/catalog';
import { baseCents, bestSaving, tiersOf } from '@/entities/product';
import { KREDI_MESSAGE } from '@/shared/config/messages';
import { routes } from '@/shared/config/routes';
import { moneyCents, unitsText } from '@/shared/lib/format';
import { openOverlay } from '@/shared/model/overlay';

/** "Lunes a sábado, 9:00 a.m. a 7:00 p.m. · Domingo…" -> días y horas del primer tramo; el resto va aparte. */
function schedule(hours: string) {
  const [first, ...more] = hours.split(' · ');
  const comma = first.indexOf(',');
  return { days: comma < 0 ? '' : first.slice(0, comma), time: (comma < 0 ? first : first.slice(comma + 1)).trim().replaceAll(':00', ''), more: more.join(' · ') };
}

/** Beneficios al final de la tienda, con datos reales: precio por cantidad, horario, KrediYA y cotización. */
export function ShopStrip() {
  const { branch, branchId } = useCatalog();
  const products = useListedProducts();
  // Ejemplo: el producto con mayor ahorro por cantidad.
  const sample = products.filter(p => tiersOf(p, branchId).length).sort((a, b) => bestSaving(b, branchId) - bestSaving(a, branchId))[0];
  const prices = sample ? [{ min: 1, priceCents: baseCents(sample, branchId) }, ...tiersOf(sample, branchId).slice(-2)] : [];
  const hours = branch?.hours ? schedule(branch.hours) : null;
  const place = branch?.address || branch?.name;
  const kredi = branchWhatsapp(branch, KREDI_MESSAGE);

  const body = (visual: ReactNode, title: string, text: string, cta: string) => <>
    <span className="rpm-perk-visual">{visual}</span><strong>{title}</strong><span className="rpm-perk-text">{text}</span><span className="rpm-perk-cta"><span>{cta}</span><ArrowRight aria-hidden /></span>
  </>;
  const krediBody = body(<span className="rpm-perk-card" aria-hidden><b>Kredi<i>YA</i></b><small>Paga a cuotas</small></span>, 'Paga a cuotas', 'Solo necesitas tu cédula', 'Solicitar KrediYA');

  return (
    <ul className="rpm-perks" aria-label="Beneficios de comprar en RPM">
      {sample && <li><Link href={routes.offers}>{body(
        <span className="rpm-perk-prices">{prices.map(t => <span key={t.min}><span>{unitsText(t.min)}</span><span>{moneyCents(t.priceCents)}</span></span>)}</span>,
        'Más llevas, menos pagas', `Ejemplo: ${sample.name}, precio c/u`, 'Ver precios por cantidad')}</Link></li>}
      {branch && <li><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`RPM Rebajas por Minuto, ${place}, Panamá`)}`} target="_blank" rel="noopener noreferrer">{body(
        hours && <span className="rpm-perk-hours">{hours.time}<small>{[hours.days, hours.more].filter(Boolean).join(' · ')}</small></span>,
        `Retira en ${branch.name}`, place || 'Retiro en tienda', 'Cómo llegar')}</a></li>}
      <li>{kredi ? <a href={kredi} target="_blank" rel="noopener noreferrer">{krediBody}</a> : <button type="button" onClick={() => openOverlay({ kind: 'help' })}>{krediBody}</button>}</li>
      <li><Link href={routes.quote}>{body(
        <span className="rpm-perk-steps">{['Elige tus productos', 'Envía tu solicitud', 'Sigue la respuesta en línea'].map((s, i) => <span key={s}><b>{i + 1}</b>{s}</span>)}</span>,
        'Cotiza sin llamar', 'A cualquier hora, sin crear cuenta', 'Ir a mi cotización')}</Link></li>
    </ul>
  );
}
