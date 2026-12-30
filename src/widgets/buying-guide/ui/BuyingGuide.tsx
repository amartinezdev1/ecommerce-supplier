'use client';
import { Fragment, useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, ListPlus, ReceiptText, Search, Store } from 'lucide-react';
import { useHome } from '@/entities/catalog';
import { routes } from '@/shared/config/routes';

const icons = [Search, ListPlus, ReceiptText, Store];

/** Guía de compra: línea que se llena con el scroll y pasos que se activan al alcanzarlos. */
export function BuyingGuide() {
  const track = useRef<HTMLDivElement>(null), t = useHome().text.guide;
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = track.current; if (!el) return;
      const mark = innerHeight * 0.62, r = el.getBoundingClientRect();
      const last = el.querySelector<HTMLElement>('.r7-guide-step:last-child'), end = last ? last.offsetTop + 22 : r.height;
      el.style.setProperty('--end', `${end}px`);
      el.style.setProperty('--p', Math.min(1, Math.max(0, (mark - r.top - 22) / Math.max(1, end - 22))).toFixed(3));
      el.querySelectorAll('.r7-guide-step').forEach(li => li.classList.toggle('is-on', li.getBoundingClientRect().top + 22 <= mark));
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    return () => { removeEventListener('scroll', queue); removeEventListener('resize', queue); cancelAnimationFrame(frame); };
  }, []);
  return (
    <section className="r7-guide" aria-labelledby="r7-guide-title">
      <div className="r7-guide-intro">
        <p className="r7-hero-kicker">{t.kicker}</p>
        <h2 id="r7-guide-title">{t.title.split('\n').map((s, i) => <Fragment key={i}>{i > 0 && <br />}{s}</Fragment>)}</h2>
        <p>{t.text}</p>
        <Link className="r7-hero-primary rpm-link" href={routes.shop}>{t.button} <ArrowRight size={16} aria-hidden /></Link>
      </div>
      <div ref={track} className="r7-guide-track">
        <span className="r7-guide-line" aria-hidden="true"><span /></span>
        <ol>
          {icons.map((Icon, i) => (
            <li key={i} className="r7-guide-step">
              <span className="r7-guide-dot" aria-hidden="true"><Icon size={16} /></span>
              <div><p className="r7-guide-num">Paso {i + 1}</p><h3>{t[`step${i + 1}Title`]}</h3><p>{t[`step${i + 1}Text`]}</p></div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
