'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Box, FileText, House, Layers, LayoutGrid, LogOut, PanelLeft, Search, SlidersHorizontal, SquareArrowOutUpRight, ShoppingCart, Star, Warehouse, type LucideIcon } from 'lucide-react';
import { AdminProvider, signOut, useAdmin, type Counts } from '@/entities/admin';
import { searchProducts } from '@/entities/product';
import { adminHref, refOf, statusTag, type SavedQuote } from '@/entities/quote';
import { api } from '@/shared/api';
import { money } from '@/shared/lib/format';
import { shortDay, todayInPanama } from '@/shared/lib/pickup';
import { waiting } from '@/shared/lib/waiting';
import { NoAccess } from '@/widgets/access';
import { toast } from '@/shared/model/toast';
import { Avatar, useCrumbText, usePopover } from '@/shared/ui/panel';

type Item = { href: string; label: string; icon: LucideIcon; count?: (c: Counts) => number; hot?: boolean; end?: boolean; owner?: boolean };
const items: Item[] = [
  { href: '/admin', label: 'Resumen', icon: LayoutGrid },
  { href: '/admin/cotizaciones', label: 'Cotizaciones', icon: FileText, count: c => c.responder + c.especiales, hot: true },
  { href: '/admin/pedidos', label: 'Pedidos', icon: ShoppingCart, count: c => c.pedidos },
  { href: '/admin/productos', label: 'Productos', icon: Box },
  { href: '/admin/categorias', label: 'Categorías', icon: Layers },
  { href: '/admin/existencias', label: 'Existencias', icon: Warehouse },
  { href: '/admin/opiniones', label: 'Opiniones', icon: Star },
  { href: '/admin/inicio', label: 'Página de inicio', icon: House, owner: true },
  { href: '/admin/configuracion', label: 'Ajustes', icon: SlidersHorizontal, end: true, owner: true },
];
/** Páginas que se abren desde otra sección del menú. */
const inside: Record<string, [string, string]> = { '/admin/importar': ['/admin/productos', 'Importar Excel'] };

/** Buscador general: productos, pedidos y cotizaciones. Se abre con ⌘K o Ctrl+K. */
function Finder() {
  const { data } = useAdmin();
  const { open, setOpen, ref } = usePopover();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [quotes, setQuotes] = useState<SavedQuote[]>([]);
  const query = text.trim();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); } };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    setQuotes([]);
    if (query.length < 2) return;
    let live = true;
    const timer = setTimeout(() => api<{ items: SavedQuote[] }>(`admin/inbox?view=todas&q=${encodeURIComponent(query)}`).then(r => { if (live) setQuotes(r.items.slice(0, 6)); }).catch(() => {}), 250);
    return () => { live = false; clearTimeout(timer); };
  }, [query]);
  const products = query ? searchProducts(data.products, query).slice(0, 5) : [];
  const close = () => { setOpen(false); setText(''); };
  return (
    <div className="find" ref={ref}>
      <Search aria-hidden />
      <input ref={input} type="search" autoComplete="off" placeholder="Buscar…" aria-label="Buscar productos, pedidos y cotizaciones" value={text} onFocus={() => setOpen(true)} onChange={e => { setText(e.target.value); setOpen(true); }} />
      <kbd aria-hidden>⌘K</kbd>
      {open && query && <div className="pop">
        {products.length > 0 && <><p>Productos</p>{products.map(p => <Link key={p.id} href={`/admin/productos/${p.id}`} onClick={close}>{p.name}<em>{money((Object.values(p.inventory)[0]?.priceCents || 0) / 100)}</em></Link>)}</>}
        {quotes.length > 0 && <><p>Pedidos y cotizaciones</p>{quotes.map(q => <Link key={q.id} href={adminHref(q)} onClick={close}>{refOf(q)} · {q.customer?.name}<em>{statusTag(q)[0]}</em></Link>)}</>}
        {!products.length && !quotes.length && <p>No hay resultados.</p>}
      </div>}
    </div>
  );
}

/** Avisos: quién espera respuesta y quién no pasó a retirar. */
function Notices() {
  const { counts } = useAdmin();
  const { open, setOpen, ref } = usePopover();
  const [list, setList] = useState<{ href: string; text: string; when: string }[] | null>(null);
  const pending = counts ? counts.responder + counts.especiales : 0;
  const show = async () => {
    setOpen(!open);
    if (open) return;
    try {
      const [summary, orders] = await Promise.all([api<{ waiting: SavedQuote[] }>('admin/summary'), api<{ orders: SavedQuote[] }>('admin/orders')]), today = todayInPanama();
      setList([
        ...summary.waiting.map(q => ({ href: adminHref(q), text: `${q.customer?.name || 'Un cliente'} espera respuesta`, when: `Hace ${waiting(q.createdAt)}` })),
        ...(counts?.especiales ? [{ href: '/admin/cotizaciones', text: 'Piden precio especial', when: String(counts.especiales) }] : []),
        ...orders.orders.filter(o => o.status === 'lista para retirar' && !!o.pickupDate && o.pickupDate < today).slice(0, 4).map(o => ({ href: adminHref(o), text: `${o.customer?.name} no pasó a retirar`, when: shortDay(o.pickupDate) })),
      ]);
    } catch { setList([]); }
  };
  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button type="button" className="btn sq bell" aria-label={pending ? `Avisos: ${pending} por responder` : 'Avisos'} aria-expanded={open} onClick={show}><Bell aria-hidden />{pending > 0 && <i />}</button>
      {open && <div className="pop"><p>Avisos</p>{!list ? <p>Cargando…</p> : list.length ? list.map((n, i) => <Link key={i} href={n.href} onClick={() => setOpen(false)}>{n.text}<em>{n.when}</em></Link>) : <p>Estás al día.</p>}</div>}
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { session, counts } = useAdmin();
  const pathname = usePathname(), detail = useCrumbText();
  // En pantallas anchas el botón oculta el menú; en angostas lo muestra.
  const [toggled, setToggled] = useState(false);
  useEffect(() => { if (window.innerWidth <= 1060) setToggled(false); }, [pathname]);
  const owner = session.role === 'owner', child = inside[pathname];
  const current = items.find(i => i.href === (child?.[0] || pathname)) || items.filter(i => i.href !== '/admin').find(i => pathname.startsWith(i.href + '/')) || items[0];
  const deep = child?.[1] || (pathname !== current.href ? detail || '…' : '');
  const name = session.user.displayName || session.user.email;
  return (
    <div className={`app${toggled ? ' min' : ''}`}>
      <aside className="side" id="pn-menu">
        <div className="brand"><b>RPM</b><span>Rebajas por Minuto<small>Administración</small></span><Link href="/" target="_blank" aria-label="Ver la tienda"><SquareArrowOutUpRight aria-hidden /></Link></div>
        <p>Tienda</p>
        <nav aria-label="Administración">{items.filter(i => owner || !i.owner).map(({ href, label, icon: Icon, count, hot, end }) => {
          const n = counts && count ? count(counts) : 0;
          return <Link key={href} href={href} className={end ? 'end' : undefined} aria-current={current.href === href ? 'page' : undefined}><Icon aria-hidden />{label}{n > 0 && <em className={hot ? 'hot' : undefined}>{n > 99 ? '99+' : n}</em>}</Link>;
        })}</nav>
        <div className="user"><Avatar name={name} /><span>{owner ? 'Administrador' : 'Personal'}<small title={session.user.email}>{session.user.email}</small></span><button type="button" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={() => signOut().catch(e => toast((e as Error).message))}><LogOut aria-hidden /></button></div>
      </aside>
      <div className="body">
        <header className="top">
          <button type="button" aria-label="Mostrar u ocultar el menú" aria-controls="pn-menu" onClick={() => setToggled(!toggled)}><PanelLeft aria-hidden /></button>
          <div className="crumb">{deep ? <Link href={current.href}>{current.label}</Link> : 'Tienda'}<span> / </span><b>{deep || current.label}</b></div>
          <Finder /><Notices />
        </header>
        <main onClick={() => { if (toggled && window.innerWidth <= 1060) setToggled(false); }}><div className="wrap">{current.owner && !owner ? <p className="wait">Esta sección es solo para el administrador principal.</p> : children}</div></main>
      </div>
    </div>
  );
}

/** Panel de administración: solo para cuentas autorizadas. */
export function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminProvider denied={email => <NoAccess email={email} onSwitch={signOut} />}>
      <Frame>{children}</Frame>
    </AdminProvider>
  );
}
