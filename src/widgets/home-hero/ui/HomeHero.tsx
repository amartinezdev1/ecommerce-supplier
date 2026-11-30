'use client';
import Link from 'next/link';
import { ArrowRight, Boxes, Store, Truck } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { categoryHref, categoryScenes } from '@/entities/category';
import { routes } from '@/shared/config/routes';
import { openOverlay } from '@/shared/model/overlay';

function Card({ s, clone }: { s: (typeof categoryScenes)[number]; clone?: boolean }) {
  return (
    <Link className="r7-hero-card rpm-link" href={categoryHref(s.cat)} aria-label={`Ver ${s.cat}`} tabIndex={clone ? -1 : undefined}>
      <img src={`/images/rpm/${s.img}.webp`} alt="" width={900} height={1200} loading="lazy" decoding="async" />
      <span className="r7-hero-card-copy"><small>{s.cat}</small><span>{s.title}</span></span>
    </Link>
  );
}

/** Hero del inicio: titular centrado, acciones y carrusel continuo de categorías. */
export function HomeHero() {
  const { config } = useCatalog();
  const duration = Math.max(24, categoryScenes.length * 6);
  return (
    <section className="r7-hero r7-hero-enter" aria-labelledby="r7-hero-title">
      <div className="r7-hero-copy">
        <p className="r7-hero-kicker">Bienvenido a Rebajas por Minuto</p>
        <h1 id="r7-hero-title">Todo lo que buscas.<br /><span>A tu manera.</span></h1>
        <p className="r7-hero-subtitle">Descubre artículos para tu casa y tu negocio. Prepara tu cotización y conoce tu inversión.</p>
        <div className="r7-hero-actions">
          <Link className="r7-hero-primary rpm-link" href={routes.shop}>Explorar productos <ArrowRight size={16} aria-hidden /></Link>
          <button className="r7-hero-secondary" onClick={() => openOverlay({ kind: 'help' })}>Cómo comprar</button>
        </div>
        <p className="r7-hero-note">*Precios y existencias según tu sucursal.</p>
        <div className="r7-hero-proof">
          <span className="r7-hero-badges" aria-hidden="true"><span><Store size={16} /></span><span><Boxes size={16} /></span><span><Truck size={16} /></span></span>
          <span>{config.branches.length} sucursales para atenderte</span>
        </div>
      </div>
      <div className="r7-hero-track-wrap">
        <div className="r7-hero-track" style={{ ['--r7-duration' as string]: `${duration}s` }}>
          <div className="r7-hero-set">{categoryScenes.map(s => <Card key={s.cat} s={s} />)}</div>
          <div className="r7-hero-set" aria-hidden="true">{categoryScenes.map(s => <Card key={s.cat} s={s} clone />)}</div>
        </div>
      </div>
    </section>
  );
}
