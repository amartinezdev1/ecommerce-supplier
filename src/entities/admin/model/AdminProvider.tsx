'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Branch } from '@/entities/branch';
import { useCatalog, type StoreConfig } from '@/entities/catalog';
import { categoriesOf, type Category } from '@/entities/category';
import { isListed, type Product } from '@/entities/product';
import { api } from '@/shared/api';
import { routes } from '@/shared/config/routes';

export type Role = 'owner' | 'staff';
export type Member = { email: string; role: Role; active: boolean };
export type Session = { user: { email: string; displayName: string } | null; role: Role | null };
export type AdminData = { config: StoreConfig; products: Product[]; initialized: boolean; members: Member[]; ownerEmail: string };

/** Lo pendiente en el panel, para el menú y el resumen. */
export type Counts = { responder: number; enviadas: number; todas: number; pedidos: number; especiales: number };

type Value = { /** Todas las categorías, también las inhabilitadas. */ categories: Category[]; /** Se ve en la tienda: activo y con su categoría activa. */ isVisible: (p: Product) => boolean; /** Tienda activa: la única que maneja el panel. */ store: Branch; session: Session & { user: NonNullable<Session['user']>; role: Role }; data: AdminData; reload: () => Promise<void>; counts: Counts | null; setCounts: (counts: Counts) => void; refreshCounts: () => Promise<void> };
const Ctx = createContext<Value | null>(null);

/** Cierra la sesión y vuelve al acceso del equipo. */
export async function signOut() {
  const r = await fetch('/auth/signout', { method: 'POST' });
  if (!r.ok) throw new Error('No fue posible cerrar la sesión.');
  location.assign('/admin/acceso');
}

/** Sesión del personal y catálogo completo (incluye artículos archivados). Solo para cuentas autorizadas. */
export function AdminProvider({ children, denied }: { children: ReactNode; denied: (email: string) => ReactNode }) {
  const { refresh, branch } = useCatalog();
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState('');
  const [counts, setCounts] = useState<Counts | null>(null);

  const reload = useCallback(async () => { await refresh(); setData(await api<AdminData>('admin/catalog')); }, [refresh]);
  useEffect(() => {
    (async () => {
      try {
        const s = await api<Session>('session');
        if (!s.user) { location.replace(routes.adminAccess(location.pathname + location.search)); return; }
        setSession(s);
        if (s.role) setData(await api<AdminData>('admin/catalog'));
      } catch (e) { setError((e as Error).message); }
    })();
  }, []);

  const refreshCounts = useCallback(async () => { setCounts((await api<{ counts: Counts }>('admin/inbox')).counts); }, []);
  // Lo nuevo aparece solo mientras el panel está a la vista.
  const allowed = !!session?.role;
  useEffect(() => {
    if (!allowed) return;
    const load = () => { if (!document.hidden) refreshCounts().catch(() => {}); };
    load();
    const timer = setInterval(load, 45000);
    document.addEventListener('visibilitychange', load);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', load); };
  }, [allowed, refreshCounts]);

  const categories = useMemo<Category[]>(() => (data ? categoriesOf(data.config, data.products.map(p => p.cat)) : []), [data]);
  const off = useMemo(() => new Set(categories.filter(c => !c.active).map(c => c.name)), [categories]);

  if (error) return <div className="wait" role="alert"><p>{error}</p></div>;
  if (!session) return <div className="wait" role="status">Cargando…</div>;
  if (!session.role) return <>{denied(session.user!.email)}</>;
  if (!data) return <div className="wait" role="status">Cargando…</div>;
  const store = data.config.branches.find(b => b.id === branch?.id) || data.config.branches[0];
  return <Ctx.Provider value={{ store, categories, isVisible: p => isListed(p, store.id) && !off.has(p.cat), session: session as Value['session'], data, reload, counts, setCounts, refreshCounts }}>{children}</Ctx.Provider>;
}
export function useAdmin() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAdmin debe usarse dentro de <AdminProvider>.');
  return v;
}
