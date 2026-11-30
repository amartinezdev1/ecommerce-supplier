'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useCatalog, type StoreConfig } from '@/entities/catalog';
import type { Product } from '@/entities/product';
import { api } from '@/shared/api';
import { routes } from '@/shared/config/routes';

export type Role = 'owner' | 'staff';
export type Member = { email: string; role: Role; active: boolean };
export type Session = { user: { email: string; displayName: string } | null; role: Role | null };
export type AdminData = { config: StoreConfig; products: Product[]; initialized: boolean; members: Member[]; ownerEmail: string };

type Value = { session: Session & { user: NonNullable<Session['user']>; role: Role }; data: AdminData; reload: () => Promise<void> };
const Ctx = createContext<Value | null>(null);

/** Sesión del personal y catálogo completo (incluye artículos archivados). Solo para cuentas autorizadas. */
export function AdminProvider({ children, denied }: { children: ReactNode; denied: ReactNode }) {
  const { refresh } = useCatalog();
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => { await refresh(); setData(await api<AdminData>('admin/catalog')); }, [refresh]);
  useEffect(() => {
    (async () => {
      try {
        const s = await api<Session>('session');
        if (!s.user) { location.href = routes.access(location.pathname); return; }
        setSession(s);
        if (s.role) setData(await api<AdminData>('admin/catalog'));
      } catch (e) { setError((e as Error).message); }
    })();
  }, []);

  if (error) return <div className="r5-container rpm-admin"><p className="rpm-error">{error}</p></div>;
  if (!session) return <div className="r5-container rpm-admin"><p className="rpm-muted">Cargando…</p></div>;
  if (!session.role) return <>{denied}</>;
  if (!data) return <div className="r5-container rpm-admin"><p className="rpm-muted">Cargando…</p></div>;
  return <Ctx.Provider value={{ session: session as Value['session'], data, reload }}>{children}</Ctx.Provider>;
}
export function useAdmin() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAdmin debe usarse dentro de <AdminProvider>.');
  return v;
}
