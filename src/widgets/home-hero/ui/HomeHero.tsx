'use client';
import Link from 'next/link';
import { ArrowRight, Boxes, Store, Truck } from 'lucide-react';
import { useCategories, useHome } from '@/entities/catalog';
import { categoryHref, type Category } from '@/entities/category';
import { routes } from '@/shared/config/routes';
import { imageSrc } from '@/shared/lib/image';
import { openOverlay } from '@/shared/model/overlay';

function Card({ s, clone }: { s: Category; clone?: boolean }) {
  return (
    <Link className="r7-hero-card rpm-link" href={categoryHref(s.name)} aria-label={`Ver ${s.name}`} tabIndex={clone ? -1 : undefined}>
      <img src={imageSrc(s.photo)} alt="" width={900} height={1200} loading="lazy" decoding="async" />
      <span className="r7-hero-card-copy"><small>{s.name}</small><span>{s.title || s.name}</span></span>
    </Link>
  );
}

/** Hero del inicio: titular centrado, acciones y carrusel continuo de categorías. */
export function HomeHero() {
  const t = useHome().text.hero, scenes = useCategories().filter(c => c.photo);
  const duration = Math.max(24, scenes.length * 6);
  return (
    <section className="r7-hero r7-hero-enter" aria-labelledby="r7-hero-title">
      <div className="r7-hero-copy">
        <p className="r7-hero-kicker">{t.kicker}</p>
        <h1 id="r7-hero-title">{t.title}{t.accent && <><br /><span>{t.accent}</span></>}</h1>
        <p className="r7-hero-subtitle">{t.text}</p>
        <div className="r7-hero-actions">
          <Link className="r7-hero-primary rpm-link" href={routes.shop}>{t.primary} <ArrowRight size={16} aria-hidden /></Link>
          <button className="r7-hero-secondary" onClick={() => openOverlay({ kind: 'help' })}>{t.secondary}</button>
        </div>
        <p className="r7-hero-note">{t.note}</p>
        <div className="r7-hero-proof">
          <span className="r7-hero-badges" aria-hidden="true"><span><Store size={16} /></span><span><Boxes size={16} /></span><span><Truck size={16} /></span></span>
          <span>{t.proof}</span>
        </div>
      </div>
      {scenes.length > 0 && <div className="r7-hero-track-wrap">
        <div className="r7-hero-track" style={{ ['--r7-duration' as string]: `${duration}s` }}>
          <div className="r7-hero-set">{scenes.map(s => <Card key={s.id} s={s} />)}</div>
          <div className="r7-hero-set" aria-hidden="true">{scenes.map(s => <Card key={s.id} s={s} clone />)}</div>
        </div>
      </div>}
    </section>
  );
}
