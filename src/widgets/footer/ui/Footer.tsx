'use client';
import { Fragment } from 'react';
import Link from 'next/link';
import { useHome } from '@/entities/catalog';
import { Logo, Photo } from '@/shared/ui';
import { routes } from '@/shared/config/routes';

import { branchPanelStore, openOverlay, type Overlay } from '@/shared/model/overlay';
import { toast } from '@/shared/model/toast';

const soon = () => toast('Esta sección estará disponible próximamente.');
type Item = [string, string | Exclude<Overlay, null> | 'branches'];

function Links({ title, items, extra }: { title: string; items: Item[]; extra?: React.ReactNode }) {
  return (
    <div className="r5-footer-links">
      <h3>{title}</h3>
      {items.map(([label, to]) => typeof to === 'string' && to.startsWith('/')
        ? <Link key={label} className="rpm-link" href={to}>{label}</Link>
        : <button key={label} data-open-branches={to === 'branches' || undefined}
            onClick={() => (to === 'branches' ? branchPanelStore.set(true) : openOverlay(to as Exclude<Overlay, null>))}>{label}</button>)}
      {extra}
    </div>
  );
}

/** Red social o tienda de aplicaciones: enlace si está configurado; si no, avisa que llegará pronto. */
const Outside = ({ label, href, children }: { label: string; href: string; children?: React.ReactNode }) => (href
  ? <a className="rpm-link" aria-label={label} href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <button aria-label={label} onClick={soon}>{children}</button>);

export function Footer() {
  const t = useHome().text.footer;
  const legal = (title: string, body: string) => <button onClick={() => (body ? openOverlay({ kind: 'message', title, body }) : soon())}>{title}</button>;
  return (
    <footer id="r5-footer" className="r5-footer">
      <div className="r5-container r5-footer-main">
        <div className="r5-footer-brand">
          <Logo label="RPM, ir al inicio" />
          <p>{t.text.split('\n').map((s, i) => <Fragment key={i}>{i > 0 && <br />}{s}</Fragment>)}</p>
          <div className="r5-socials">
            {/* Lucide ya no incluye íconos de marcas: Facebook, Instagram y YouTube quedan sin ícono (igual que antes). */}
            <Outside label="Facebook" href={t.facebook} />
            <Outside label="Instagram" href={t.instagram} />
            <Outside label="X" href={t.x}>𝕏</Outside>
            <Outside label="Pinterest" href={t.pinterest}>p</Outside>
            <Outside label="YouTube" href={t.youtube} />
          </div>
        </div>
        <Links title="Tienda" items={[['Todas las categorías', routes.shop], ['Ofertas', routes.offers], ['Novedades', routes.news], ['Más vendidos', routes.best], ['Liquidación', routes.offers]]}
          extra={<Link className="rpm-link" href={routes.admin}>Administración</Link>} />
        <Links title="Servicio al cliente" items={[['Centro de ayuda', { kind: 'help' }], ['Mi cotización', routes.quote], ['Cambios y devoluciones', { kind: 'help' }], ['Cómo comprar', { kind: 'help' }], ['Contáctanos', { kind: 'help' }]]} />
        <Links title="Sobre RPM" items={[['Quiénes somos', { kind: 'about' }], ['Nuestra tienda', 'branches'], ['Mayoristas', { kind: 'help' }], ['Métodos de pago', { kind: 'help' }], ['Trabaja con nosotros', { kind: 'about' }]]} />
        <div className="r5-download">
          <h3>{t.appTitle}</h3>
          <p>{t.appText}</p>
          <Outside label="Descargar desde Google Play" href={t.play}><Photo src="google" label="Google Play" /></Outside>
          <Outside label="Descargar desde App Store" href={t.appstore}><Photo src="apple" label="App Store" /></Outside>
        </div>
      </div>
      <div className="r5-container r5-footer-bottom">
        <span>{t.copyright}</span>
        <div>{legal('Privacidad', t.privacy)}<span>|</span>{legal('Términos de uso', t.terms)}<span>|</span>{legal('Cookies', t.cookies)}</div>
      </div>
    </footer>
  );
}
