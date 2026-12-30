'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { imageSrc } from '@/shared/lib/image';
import { routes } from '@/shared/config/routes';

export type ShopHeroProps = { pre: string; word: string; desc: string; img: string; crumb: string | null; cta: { label: string; href: string } };

/** Banner de la tienda integrado con el encabezado: el fondo sube detrás del menú hasta la barra superior. */
export function ShopHero({ pre, word, desc, img, crumb, cta }: ShopHeroProps) {
  const hero = useRef<HTMLElement>(null);
  useEffect(() => {
    const layout = () => {
      const el = hero.current, root = document.getElementById('rpm-reference-home');
      const bar = root?.querySelector('.r5-utility'), header = root?.querySelector('.r5-header');
      if (!el || !root || !header) return;
      const top = bar && bar.getClientRects().length ? bar.getBoundingClientRect().bottom : header.getBoundingClientRect().top;
      // La tienda usa zoom .9: la distancia medida en pantalla se divide por el zoom.
      const zoom = parseFloat(getComputedStyle(root).zoom) || 1;
      el.style.setProperty('--rpm-shop-lift', `${Math.max(0, (el.getBoundingClientRect().top - top) / zoom)}px`);
    };
    layout();
    const ro = new ResizeObserver(layout);
    const header = document.querySelector('#rpm-reference-home .r5-header');
    if (header) ro.observe(header);
    // El buscador, al abrirse, también empuja el banner hacia abajo.
    const search = document.getElementById('r5-search-panel');
    if (search) ro.observe(search);
    addEventListener('resize', layout);
    return () => { ro.disconnect(); removeEventListener('resize', layout); };
  }, []);
  return (
    <section ref={hero} className="rpm-shop-hero" aria-labelledby="rpm-shop-title">
      <div className="rpm-shop-hero-bg" aria-hidden="true"><img src={imageSrc(img)} alt="" width={1600} height={900} /></div>
      <div className="rpm-shop-hero-copy">
        <nav className="rpm-shop-crumbs" aria-label="Ruta">
          <Link className="rpm-link" href="/">Inicio</Link><span aria-hidden="true">›</span>
          {crumb ? <><Link className="rpm-link" href={routes.shop}>Tienda</Link><span aria-hidden="true">›</span><b>{crumb}</b></> : <b>Tienda</b>}
        </nav>
        <h1 id="rpm-shop-title">{pre ? <>{pre} <span>{word}</span></> : word}</h1>
        <p>{desc}</p>
        <Link className="rpm-shop-cta rpm-link" href={cta.href}>{cta.label} <ArrowRight size={16} aria-hidden /></Link>
      </div>
    </section>
  );
}
