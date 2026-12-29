'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCatalog } from '@/entities/catalog';
import { cart } from '@/entities/cart';
import { lineKeyOf, type SavedQuote } from '@/entities/quote';
import { api, downloadBlob } from '@/shared/api';
import { routes } from '@/shared/config/routes';
import { moneyCents } from '@/shared/lib/format';
import { openOverlay } from '@/shared/model/overlay';
import { toast } from '@/shared/model/toast';
import { Dialog } from '@/shared/ui';

type Session = { user: { email: string; displayName: string } | null; role: 'owner' | 'staff' | null };

/** "Mi cuenta": historial de cotizaciones del cliente, o invitación a iniciar sesión. */
export function AccountDialog({ onClose }: { onClose: () => void }) {
  const { config, setBranchIndex } = useCatalog();
  const [session, setSession] = useState<Session | null>(null);
  const [history, setHistory] = useState<SavedQuote[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const s = await api<Session>('session');
        if (s.user) setHistory(await api<SavedQuote[]>('history'));
        setSession(s);
      } catch (e) { toast((e as Error).message); onClose(); }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const repeat = async (id: string) => {
    try {
      const q = await api<SavedQuote>(`quotes/${id}`);
      cart.replace(Object.fromEntries(q.lines.map(l => [lineKeyOf(l), l.qty])));
      const index = config.branches.findIndex(b => b.id === q.branch.id);
      if (index >= 0) setBranchIndex(index);
      openOverlay({ kind: 'quote' });
    } catch (e) { toast((e as Error).message); }
  };
  const pdf = async (id: string) => {
    try { const r = await api<Response>(`quotes/${id}/pdf`, undefined, { method: 'POST', raw: true }); downloadBlob(await r.blob(), 'RPM-cotizacion.pdf'); }
    catch (e) { toast((e as Error).message); }
  };
  const logout = async () => {
    const r = await fetch('/auth/signout', { method: 'POST' });
    if (!r.ok) { toast('No fue posible cerrar la sesión.'); return; }
    location.href = '/';
  };

  if (!session) return <Dialog narrow title="Mi cuenta" onClose={onClose}><p className="rpm-muted">Cargando…</p></Dialog>;
  if (!session.user) {
    return (
      <Dialog narrow title="Tu cuenta RPM" subtitle="Tu próxima compra, organizada." onClose={onClose}>
        <p className="r5-detail-description">Inicia sesión para consultar tus cotizaciones desde cualquier dispositivo.</p>
        <a className="rpm-btn" href={routes.access('/?cuenta=1')}>Iniciar sesión</a>
      </Dialog>
    );
  }
  return (
    <Dialog title="Mi cuenta" onClose={onClose}>
      <p>{session.user.displayName}</p>
      {session.role && <Link className="rpm-btn rpm-link" href={routes.admin} onClick={onClose}>Administración</Link>}
      <h3>Mis cotizaciones</h3>
      {history.length ? history.map(q => (
        <div key={q.id} className="rpm-history">
          <b>{q.branch.name}</b>
          <span>{new Date(q.createdAt).toLocaleDateString('es-PA')} · {moneyCents(q.totalCents)} · {q.status}</span>
          <button className="rpm-text-btn" onClick={() => repeat(q.id)}>Repetir selección</button>
          <button className="rpm-text-btn" onClick={() => pdf(q.id)}>PDF</button>
        </div>
      )) : <p className="rpm-muted">Tus próximas cotizaciones guardadas aparecerán aquí.</p>}
      <button className="rpm-text-btn" onClick={logout}>Cerrar sesión</button>
    </Dialog>
  );
}
