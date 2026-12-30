'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BadgeCheck, ChevronDown, Menu, MessagesSquare, Search, ShoppingCart, Truck, UserRound, X } from 'lucide-react';
import { useCatalog, useHome } from '@/entities/catalog';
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
  const { branch } = useCatalog(), t = useHome().text.top;
  const count = useCartCount();
  const branchOpen = useStore(branchPanelStore);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);
  const closeMenus = () => nav.current?.querySelectorAll('details[open]').forEach(d => d.removeAttribute('open'));

  useEffect(() => { closeMenus(); setSearchOpen(false); setMobileOpen(false); }, [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { closeMenus(); setSearchOpen(false); setMobileOpen(false); if (header.current?.contains(document.activeElement)) menuToggle.current?.focus(); } };
    const onClick = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest('.r5-primary-nav details')) closeMenus(); if (!header.current?.contains(e.target as Node)) setMobileOpen(false); };
    const desktop = window.matchMedia('(min-width: 1001px)');
    const onResize = () => { if (desktop.matches) setMobileOpen(false); };
    desktop.addEventListener('change', onResize);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onClick);
    return () => { desktop.removeEventListener('change', onResize); document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onClick); };
  }, []);

  const menu = (label: string, items: React.ReactNode) => (
    <details name="r5-header-menu"><summary>{label} <ChevronDown size={16} aria-hidden /></summary><div className="r5-nav-dropdown" onClick={closeMenus}>{items}</div></details>
  );

  return (
    <>
      <div className="r5-utility">
        <div className="r5-container r5-utility-inner">
          {t.one && <span><Truck size={16} aria-hidden /> {t.one}</span>}
          {t.two && <span><BadgeCheck size={16} aria-hidden /> {t.two}</span>}
          {t.three && <span><MessagesSquare size={16} aria-hidden /> {t.three}</span>}
        </div>
      </div>
      <header ref={header} className="r5-header r5-container">
        <button ref={menuToggle} className="r5-mobile-toggle" aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={mobileOpen} aria-controls="r5-store-navigation" onClick={() => { closeMenus(); setSearchOpen(false); setMobileOpen(o => !o); }}>
          {mobileOpen ? <X size={24} aria-hidden /> : <Menu size={24} aria-hidden />}
        </button>
        <Logo />
        <nav ref={nav} id="r5-store-navigation" className={`r5-primary-nav${mobileOpen ? ' is-mobile-open' : ''}`} aria-label="Navegación de la tienda" onClick={e => { if ((e.target as HTMLElement).closest('a,button')) setMobileOpen(false); }}>
          <Link href={routes.home} className="r5-nav-home rpm-link" aria-current={pathname === routes.home ? 'page' : undefined}>Inicio</Link>
          <Link href={routes.shop} className="rpm-link" aria-current={pathname === routes.shop || pathname.startsWith('/tienda/') || pathname.startsWith('/producto/') || /^\/[^/]+\/[^/]+\/[1-9]\d*$/.test(pathname) ? 'page' : undefined}>Producto</Link>
          <Link href={routes.quote} className="rpm-link" aria-current={pathname === routes.quote ? 'page' : undefined}>Cotización</Link>
          <Link href={routes.news} className="rpm-link" aria-current={pathname === routes.news ? 'page' : undefined}>Novedades</Link>
          {menu('Ayuda', <>
            <button onClick={() => openOverlay({ kind: 'help' })}>Cómo comprar</button>
            <button onClick={() => openOverlay({ kind: 'about' })}>Sobre RPM</button>
            <button id="r5-branch-trigger" aria-expanded={branchOpen} aria-controls="r5-branch-panel" onClick={() => branchPanelStore.set(o => !o)}>{branch?.name}</button>
          </>)}
        </nav>
        <div className="r5-header-actions">
          <button aria-label="Buscar productos" aria-expanded={searchOpen} aria-controls="r5-search-panel" onClick={() => { setMobileOpen(false); setSearchOpen(o => !o); }}><Search size={16} aria-hidden /></button>
          <button aria-label="Mi cuenta" onClick={() => openOverlay({ kind: 'account' })}><UserRound size={16} aria-hidden /></button>
          <Link href={routes.quote} aria-label="Mi cotización"><span className="r5-cart-icon"><ShoppingCart size={16} aria-hidden /><b id="r5-cart-count">{count}</b></span></Link>
        </div>
      </header>
      <SearchPanel open={searchOpen} onClose={() => setSearchOpen(false)} />
      <BranchPanel />
    </>
  );
}
