'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, ListPlus, ReceiptText, Search, Store } from 'lucide-react';
import { routes } from '@/shared/config/routes';

const steps = [
  [Search, 'Explora', 'Explora los productos que necesitas para tu casa o tu negocio.'],
  [ListPlus, 'Elige', 'Elige los artículos y las cantidades que quieres cotizar.'],
  [ReceiptText, 'Revisa', 'Revisa el desglose y conoce el total de tu inversión.'],
  [Store, 'Retira', 'Comparte tu cotización y coordina el retiro en tienda.'],
] as const;

/** Guía de compra: línea que se llena con el scroll y pasos que se activan al alcanzarlos. */
export function BuyingGuide() {
  const track = useRef<HTMLDivElement>(null);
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
        <p className="r7-hero-kicker">Cómo comprar</p>
        <h2 id="r7-guide-title">Guía para tu<br />primera compra</h2>
        <p>Cotiza en cuatro pasos desde tu celular o tu computadora.</p>
        <Link className="r7-hero-primary rpm-link" href={routes.shop}>Explorar productos <ArrowRight size={16} aria-hidden /></Link>
      </div>
      <div ref={track} className="r7-guide-track">
        <span className="r7-guide-line" aria-hidden="true"><span /></span>
        <ol>
          {steps.map(([Icon, title, text], i) => (
            <li key={title} className="r7-guide-step">
              <span className="r7-guide-dot" aria-hidden="true"><Icon size={16} /></span>
              <div><p className="r7-guide-num">Paso {i + 1}</p><h3>{title}</h3><p>{text}</p></div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
