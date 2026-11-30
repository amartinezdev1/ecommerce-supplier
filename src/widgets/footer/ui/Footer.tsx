'use client';
import Link from 'next/link';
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

export function Footer() {
  return (
    <footer id="r5-footer" className="r5-footer">
      <div className="r5-container r5-footer-main">
        <div className="r5-footer-brand">
          <Logo label="RPM, ir al inicio" />
          <p>Variedad y buenos precios para cada parte de tu vida.<br />Compra a tu ritmo. Compra RPM.</p>
          <div className="r5-socials">
            {/* Lucide ya no incluye íconos de marcas: Facebook, Instagram y YouTube quedan sin ícono (igual que antes). */}
            <button aria-label="Facebook" onClick={soon} />
            <button aria-label="Instagram" onClick={soon} />
            <button aria-label="X" onClick={soon}>𝕏</button>
            <button aria-label="Pinterest" onClick={soon}>p</button>
            <button aria-label="YouTube" onClick={soon} />
          </div>
        </div>
        <Links title="Tienda" items={[['Todas las categorías', routes.shop], ['Ofertas', routes.offers], ['Novedades', routes.news], ['Más vendidos', routes.best], ['Liquidación', routes.offers]]}
          extra={<Link className="rpm-link" href={routes.admin}>Administración</Link>} />
        <Links title="Servicio al cliente" items={[['Centro de ayuda', { kind: 'help' }], ['Mi cotización', { kind: 'quote' }], ['Cambios y devoluciones', { kind: 'help' }], ['Cómo comprar', { kind: 'help' }], ['Contáctanos', { kind: 'help' }]]} />
        <Links title="Sobre RPM" items={[['Quiénes somos', { kind: 'about' }], ['Sucursales', 'branches'], ['Mayoristas', { kind: 'help' }], ['Métodos de pago', { kind: 'help' }], ['Trabaja con nosotros', { kind: 'about' }]]} />
        <div className="r5-download">
          <h3>Descarga nuestra app</h3>
          <p>Compra desde tu dispositivo móvil</p>
          <button aria-label="Descargar desde Google Play" onClick={soon}><Photo src="google" label="Google Play" /></button>
          <button aria-label="Descargar desde App Store" onClick={soon}><Photo src="apple" label="App Store" /></button>
        </div>
      </div>
      <div className="r5-container r5-footer-bottom">
        <span>© 2026 RPM Rebajas por Minuto. Todos los derechos reservados.</span>
        <div><button onClick={soon}>Privacidad</button><span>|</span><button onClick={soon}>Términos de uso</button><span>|</span><button onClick={soon}>Cookies</button></div>
      </div>
    </footer>
  );
}
