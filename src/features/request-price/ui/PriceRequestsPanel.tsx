'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/shared/api';
import { moneyCents, unitsText } from '@/shared/lib/format';
import { toast } from '@/shared/model/toast';

const statuses = ['pendiente', 'respondida', 'cerrada'];
type Request = { id: number; product: string; sku: string; qty: number; targetCents: number | null; details: string; contact: string; status: string; createdAt: string };

/** Solicitudes de precio especial enviadas desde los productos. */
export function PriceRequestsPanel() {
  const [list, setList] = useState<Request[] | null>(null);
  const load = useCallback(async () => { try { setList(await api<Request[]>('admin/price-requests')); } catch (e) { toast((e as Error).message); } }, []);
  useEffect(() => { load(); }, [load]);
  const setStatus = async (id: number, status: string) => {
    try { await api('admin/price-request-status', { id, status }); setList(l => l?.map(r => (r.id === id ? { ...r, status } : r)) || null); toast('Estado actualizado.'); }
    catch (e) { toast((e as Error).message); }
  };
  return (
    <section className="rpm-price-requests">
      <div className="rpm-row"><h2>Precios especiales</h2><button className="rpm-text-btn" onClick={load}>Actualizar</button></div>
      <p className="rpm-muted">Solicitudes enviadas desde la página de un producto. Responde al cliente por el contacto que dejó.</p>
      {list === null ? <p className="rpm-muted">Cargando…</p> : list.length ? list.map(r => (
        <article key={r.id} className="rpm-history">
          <div>
            <b>{r.sku} · {r.product}</b>
            <p>{new Date(r.createdAt).toLocaleString('es-PA')} · {unitsText(r.qty)}{r.targetCents ? ` · busca ${moneyCents(r.targetCents)} c/u` : ''} · {r.contact}</p>
            {r.details && <p>{r.details}</p>}
          </div>
          <select aria-label={`Estado de la solicitud de ${r.product}`} value={r.status} onChange={e => setStatus(r.id, e.target.value)}>{statuses.map(s => <option key={s}>{s}</option>)}</select>
        </article>
      )) : <p>No hay solicitudes de precio especial.</p>}
    </section>
  );
}
