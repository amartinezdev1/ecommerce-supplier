'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BadgeCheck, ChevronDown, MessagesSquare, Search, ShoppingCart, Truck, UserRound } from 'lucide-react';
import { useCatalog } from '@/entities/catalog';
import { useCartCount } from '@/entities/cart';
import { BranchPanel } from '@/features/change-branch';
import { SearchPanel } from '@/features/search-products';
import { routes } from '@/shared/config/routes';
import { useStore } from '@/shared/lib/store';
import { branchPanelStore, openOverlay } from '@/shared/model/overlay';
import { Logo } from '@/shared/ui';

/** Barra superior, encabezado con menús, búsqueda y panel de sucursales. */
export function Header() {
  const pathname = usePathname();
  const { branch } = useCatalog();
  const count = useCartCount();
  const branchOpen = useStore(branchPanelStore);
  const [searchOpen, setSearchOpen] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const closeMenus = () => nav.current?.querySelectorAll('details[open]').forEach(d => d.removeAttribute('open'));

  useEffect(() => { closeMenus(); setSearchOpen(false); }, [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { closeMenus(); setSearchOpen(false); } };
    const onClick = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.r5-primary-nav details')) closeMenus(); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('click', onClick); };
  }, []);

  const menu = (label: string, items: React.ReactNode) => (
    <details name="r5-header-menu"><summary>{label} <ChevronDown size={16} aria-hidden /></summary><div className="r5-nav-dropdown" onClick={closeMenus}>{items}</div></details>
  );

  return (
    <>
      <div className="r5-utility">
        <div className="r5-container r5-utility-inner">
          <span><Truck size={16} aria-hidden /> Al por mayor y al detal</span>
          <span><BadgeCheck size={16} aria-hidden /> Cotiza y retira en tienda</span>
          <span><MessagesSquare size={16} aria-hidden /> Atención por WhatsApp</span>
        </div>
      </div>
      <header className="r5-header r5-container">
        <Logo />
        <nav ref={nav} className="r5-primary-nav" aria-label="Navegación de la tienda">
          <Link href="/" className="r5-nav-home rpm-link" aria-current={pathname === '/' ? 'page' : undefined}>Inicio</Link>
          {menu('Tienda', <>
            <Link className="rpm-link" href={routes.shop}>Ver todos los productos</Link>
            <Link className="rpm-link" href={routes.offers}>Ofertas</Link>
            <button onClick={() => openOverlay({ kind: 'quote' })}>Mi cotización</button>
          </>)}
          {menu('Colecciones', <>
            <Link className="rpm-link" href={routes.shop}>Recomendados para ti</Link>
            <Link className="rpm-link" href={routes.news}>Recién llegados</Link>
            <Link className="rpm-link" href={routes.best}>Favoritos de nuestros clientes</Link>
          </>)}
          <Link className="rpm-link" href={routes.best}>Más vendidos</Link>
          <Link className="rpm-link" href={routes.news}>Novedades</Link>
          {menu('Ayuda', <>
            <button onClick={() => openOverlay({ kind: 'help' })}>Cómo comprar</button>
            <button onClick={() => openOverlay({ kind: 'about' })}>Sobre RPM</button>
            <button id="r5-branch-trigger" aria-expanded={branchOpen} aria-controls="r5-branch-panel" onClick={() => branchPanelStore.set(o => !o)}>{branch?.name}</button>
          </>)}
        </nav>
        <div className="r5-header-actions">
          <button aria-label="Buscar productos" aria-expanded={searchOpen} aria-controls="r5-search-panel" onClick={() => setSearchOpen(o => !o)}><Search size={16} aria-hidden /></button>
          <button aria-label="Mi cuenta" onClick={() => openOverlay({ kind: 'account' })}><UserRound size={16} aria-hidden /></button>
          <button aria-label="Mi cotización" onClick={() => openOverlay({ kind: 'quote' })}><span className="r5-cart-icon"><ShoppingCart size={16} aria-hidden /><b id="r5-cart-count">{count}</b></span></button>
        </div>
      </header>
      <SearchPanel open={searchOpen} onClose={() => setSearchOpen(false)} />
      <BranchPanel />
    </>
  );
}
