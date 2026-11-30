'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AdminProvider, useAdmin } from '@/entities/admin';
import { api } from '@/shared/api';
import { toast } from '@/shared/model/toast';

const tabs: [string, string, boolean][] = [
  ['/admin', 'Artículos', false], ['/admin/importar', 'Importar Excel', false], ['/admin/cotizaciones', 'Cotizaciones', false], ['/admin/opiniones', 'Opiniones', false],
  ['/admin/configuracion', 'Sucursales y precios', true], ['/admin/equipo', 'Personal', true],
];

function Frame({ children }: { children: ReactNode }) {
  const { session, data, reload } = useAdmin();
  const pathname = usePathname();
  const owner = session.role === 'owner';
  const initialize = async () => {
    try { await api('admin/initialize', {}); await reload(); toast('Catálogo compartido activado.'); } catch (e) { toast((e as Error).message); }
  };
  const ownerOnly = tabs.find(([href]) => href === pathname)?.[2];
  return (
    <div className="r5-container rpm-admin">
      <div className="rpm-page-heading">
        <div><p className="rpm-eyebrow">RPM · Administración</p><h1>Tu negocio, al día.</h1><p>{session.user.email} · {owner ? 'Administrador' : 'Personal'}</p></div>
        <Link className="rpm-btn rpm-outline rpm-link" href="/">Ver tienda</Link>
      </div>
      {!data.initialized && (
        <div className="rpm-notice">
          <h2>Prepara el catálogo compartido</h2>
          <p>Activa los diez artículos de muestra para probar el flujo. Luego podrás importar el Excel real. Los precios seguirán identificados como muestra.</p>
          {owner ? <button className="rpm-btn" onClick={initialize}>Activar catálogo de muestra</button> : <p>El administrador principal debe activarlo.</p>}
        </div>
      )}
      <nav className="rpm-admin-tabs" aria-label="Administración">
        {tabs.filter(([, , o]) => owner || !o).map(([href, label]) => (
          <Link key={href} href={href} className={`rpm-link${pathname === href ? ' active' : ''}`} aria-current={pathname === href ? 'page' : undefined}>{label}</Link>
        ))}
      </nav>
      <div id="rpm-admin-content">{ownerOnly && !owner ? <p>Esta sección es solo para el administrador principal.</p> : children}</div>
    </div>
  );
}

/** Panel de administración: solo para cuentas autorizadas. */
export function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminProvider denied={
      <div className="r5-container rpm-admin"><h1>Acceso al personal</h1><p>Tu cuenta no tiene permiso de administración. Solicita acceso al administrador de RPM.</p></div>
    }>
      <Frame>{children}</Frame>
    </AdminProvider>
  );
}
