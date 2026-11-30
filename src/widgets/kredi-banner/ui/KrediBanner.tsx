'use client';
import { ArrowRight, CalendarCheck, IdCard, ThumbsUp } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { branchWhatsapp } from '@/entities/branch';
import { openOverlay } from '@/shared/model/overlay';
import { KREDI_MESSAGE } from '@/shared/config/messages';

const Logo = () => <span className="r7-kredi-logo">Kredi<b>YA</b></span>;

/** Banner de KrediYA: compra a cuotas solo con la cédula. El botón abre el WhatsApp de la sucursal elegida. */
export function KrediBanner() {
  const url = branchWhatsapp(useCatalog().branch, KREDI_MESSAGE);
  const label = <>Solicita tu KrediYA <ArrowRight size={16} aria-hidden /></>;
  return (
    <section className="r7-kredi" aria-labelledby="r7-kredi-title">
      <div className="r7-kredi-copy">
        <Logo />
        <h2 id="r7-kredi-title">Estrena <b>YA</b> y paga a cuotas</h2>
        <p>Lleva lo que necesitas hoy, solo con tu cédula.</p>
        <ul>
          <li><CalendarCheck size={16} aria-hidden />Cuotas cómodas</li>
          <li><ThumbsUp size={16} aria-hidden />Fácil, rápido y confiable</li>
          <li><IdCard size={16} aria-hidden />Solo con tu cédula</li>
        </ul>
        {url ? <a className="r7-kredi-cta" href={url} target="_blank" rel="noopener">{label}</a> : <button className="r7-kredi-cta" onClick={() => openOverlay({ kind: 'help' })}>{label}</button>}
      </div>
      <div className="r7-kredi-art" aria-hidden="true">
        <span className="r7-kredi-card is-back" /><span className="r7-kredi-card is-mid" />
        <span className="r7-kredi-card is-front"><Logo /><i><IdCard size={16} /></i><small>Estrena YA</small><strong>Paga a cuotas</strong></span>
      </div>
    </section>
  );
}
