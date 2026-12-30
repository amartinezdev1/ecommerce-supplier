'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { imageSrc } from '../lib/image';

type Crumb = { label: string; href?: string };
/** Banner de las páginas interiores, unido al header y al degradado de la tienda. */
export function StorePageBanner({ title, breadcrumbs = [], heading = false, photo, description, back }: { title: string; breadcrumbs?: Crumb[]; /** Botón "Regresar", en lugar de la ruta. */ back?: ReactNode; heading?: boolean; /** Foto (clave de /images/rpm) fundida con el degradado, a la derecha del título. */ photo?: string; description?: string }) {
  const banner = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = banner.current, root = document.getElementById('rpm-reference-home');
    const header = root?.querySelector('.r5-header'), bar = root?.querySelector('.r5-utility');
    if (!el || !root || !header) return;
    const layout = () => {
      const top = bar?.getClientRects().length ? bar.getBoundingClientRect().bottom : header.getBoundingClientRect().top;
      const zoom = parseFloat(getComputedStyle(root).zoom) || 1;
      el.style.setProperty('--rpm-detail-lift', `${Math.max(0, (el.getBoundingClientRect().top - top) / zoom)}px`);
    };
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(header);
    // El buscador, al abrirse, también empuja el banner hacia abajo.
    const search = document.getElementById('r5-search-panel');
    if (search) observer.observe(search);
    window.addEventListener('resize', layout);
    return () => { observer.disconnect(); window.removeEventListener('resize', layout); };
  }, []);
  return <section ref={banner} className={`rpm-detail-banner${photo ? ' has-photo' : ''}`} aria-label={title}>
    <div className="rpm-detail-banner-bg" aria-hidden="true">{photo && <img src={imageSrc(photo)} alt="" width={1600} height={900} />}</div>
    <div className="r5-container">
      {heading ? <h1 className="rpm-detail-banner-title">{title}</h1> : <p className="rpm-detail-banner-title">{title}</p>}
      {back || <nav aria-label="Ruta de la página">{breadcrumbs.map((crumb, i) => <span className="rpm-page-crumb" key={`${crumb.label}-${i}`}>
        {i > 0 && <span aria-hidden>›</span>}
        {crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : <span aria-current={i === breadcrumbs.length - 1 ? 'page' : undefined}>{crumb.label}</span>}
      </span>)}</nav>}
      {description && <p className="rpm-page-banner-description">{description}</p>}
    </div>
  </section>;
}
