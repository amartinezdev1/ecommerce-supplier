'use client';
import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useCatalog, useHome } from '@/entities/catalog';
import { branchWhatsapp } from '@/entities/branch';
import { SectionHead } from '@/shared/ui';
import { branchPanelStore, openOverlay } from '@/shared/model/overlay';
import { imageSrc } from '@/shared/lib/image';

/** Servicios para ayudarte a comprar: preguntas frecuentes, KrediYA y retiro en sucursal. */
export function HelpServices() {
  const { help: t, kredi: { message } } = useHome().text, kredi = branchWhatsapp(useCatalog().branch, message);
  const inner = (key: 'faq' | 'kredi' | 'pickup'): ReactNode => (
    <>
      <span className="r7-help-copy"><strong>{t[`${key}Title`]}</strong><span>{t[`${key}Text`]}</span><ArrowUpRight size={16} aria-hidden /></span>
      <span className="r7-help-photo" style={{ ['--tone' as string]: t[`${key}Color`] }}>{t[`${key}Photo`] && <img src={imageSrc(t[`${key}Photo`])} alt="" width={960} height={640} loading="lazy" decoding="async" />}</span>
    </>
  );
  return (
    <section className="r7-section" aria-labelledby="r7-help-title">
      <SectionHead id="r7-help-title" kicker={t.kicker} title={t.title} />
      <div className="r7-helps">
        <button className="r7-help" onClick={() => openOverlay({ kind: 'help' })}>{inner('faq')}</button>
        {kredi
          ? <a className="r7-help" href={kredi} target="_blank" rel="noopener">{inner('kredi')}</a>
          : <button className="r7-help" onClick={() => openOverlay({ kind: 'help' })}>{inner('kredi')}</button>}
        <button className="r7-help" data-open-branches onClick={() => branchPanelStore.set(true)}>{inner('pickup')}</button>
      </div>
    </section>
  );
}
