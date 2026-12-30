'use client';
import { ArrowRight, CalendarCheck, IdCard, ThumbsUp } from 'lucide-react';
import { useCatalog, useHome } from '@/entities/catalog';
import { branchWhatsapp } from '@/entities/branch';
import { openOverlay } from '@/shared/model/overlay';

const Logo = () => <span className="r7-kredi-logo">Kredi<b>YA</b></span>;

/** Banner de KrediYA: compra a cuotas solo con la cédula. El botón abre el WhatsApp de la sucursal elegida. */
export function KrediBanner() {
  const t = useHome().text.kredi, url = branchWhatsapp(useCatalog().branch, t.message);
  const label = <>{t.button} <ArrowRight size={16} aria-hidden /></>;
  return (
    <section className="r7-kredi" aria-labelledby="r7-kredi-title">
      <div className="r7-kredi-copy">
        <Logo />
        <h2 id="r7-kredi-title">{t.title.split(/\b(YA)\b/).map((s, i) => (i % 2 ? <b key={i}>{s}</b> : s))}</h2>
        <p>{t.text}</p>
        <ul>
          {t.point1 && <li><CalendarCheck size={16} aria-hidden />{t.point1}</li>}
          {t.point2 && <li><ThumbsUp size={16} aria-hidden />{t.point2}</li>}
          {t.point3 && <li><IdCard size={16} aria-hidden />{t.point3}</li>}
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
