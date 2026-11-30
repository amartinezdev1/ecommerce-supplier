'use client';
import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { branchWhatsapp } from '@/entities/branch';
import { SectionHead } from '@/shared/ui';
import { branchPanelStore, openOverlay } from '@/shared/model/overlay';
import { KREDI_MESSAGE } from '@/shared/config/messages';

/** Servicios para ayudarte a comprar: preguntas frecuentes, KrediYA y retiro en sucursal. */
export function HelpServices() {
  const kredi = branchWhatsapp(useCatalog().branch, KREDI_MESSAGE);
  const inner = (img: string, tone: string, title: string, text: string): ReactNode => (
    <>
      <span className="r7-help-copy"><strong>{title}</strong><span>{text}</span><ArrowUpRight size={16} aria-hidden /></span>
      <span className="r7-help-photo" style={{ ['--tone' as string]: tone }}><img src={`/images/rpm/${img}.webp`} alt="" width={960} height={640} loading="lazy" decoding="async" /></span>
    </>
  );
  return (
    <section className="r7-section" aria-labelledby="r7-help-title">
      <SectionHead id="r7-help-title" kicker="Servicios" title="Servicios para ayudarte a comprar" />
      <div className="r7-helps">
        <button className="r7-help" onClick={() => openOverlay({ kind: 'help' })}>{inner('svc-ayuda', '#f3d6de', 'Preguntas frecuentes', 'Resuelve tus dudas sobre cotizaciones, precios por cantidad y retiro en tienda.')}</button>
        {kredi
          ? <a className="r7-help" href={kredi} target="_blank" rel="noopener">{inner('svc-kredi', '#cdeadb', 'Paga a cuotas con KrediYA', 'Estrena hoy y paga a cuotas, solo con tu cédula.')}</a>
          : <button className="r7-help" onClick={() => openOverlay({ kind: 'help' })}>{inner('svc-kredi', '#cdeadb', 'Paga a cuotas con KrediYA', 'Estrena hoy y paga a cuotas, solo con tu cédula.')}</button>}
        <button className="r7-help" data-open-branches onClick={() => branchPanelStore.set(true)}>{inner('svc-retiro', '#f6e3a8', 'Retiro en tu sucursal', 'Cotiza en línea y retira tu compra en la sucursal que elijas.')}</button>
      </div>
    </section>
  );
}
