'use client';
import { useCallback, useEffect, useState } from 'react';
import { Stars, type AdminReview, type ReviewStatus } from '@/entities/review';
import { api } from '@/shared/api';
import { unitsText } from '@/shared/lib/format';
import { toast } from '@/shared/model/toast';

const statuses: [ReviewStatus, string][] = [['pendiente', 'Pendiente'], ['publicada', 'Publicada'], ['rechazada', 'Rechazada']];

/** Opiniones de clientes: se publican solo después de aprobarlas aquí. */
export function ReviewsPanel() {
  const [list, setList] = useState<AdminReview[] | null>(null);
  const [show, setShow] = useState<ReviewStatus | 'todas'>('pendiente');
  const load = useCallback(async () => { try { setList(await api<AdminReview[]>('admin/reviews')); } catch (e) { toast((e as Error).message); } }, []);
  useEffect(() => { load(); }, [load]);
  const setStatus = async (id: number, status: ReviewStatus) => {
    try { await api('admin/review-status', { id, status }); setList(l => l?.map(r => (r.id === id ? { ...r, status } : r)) || null); toast('Opinión actualizada.'); }
    catch (e) { toast((e as Error).message); }
  };
  const shown = list?.filter(r => show === 'todas' || r.status === show) || [];
  const pending = list?.filter(r => r.status === 'pendiente').length || 0;
  return (
    <>
      <div className="rpm-row"><h2>Opiniones de clientes</h2><button className="rpm-text-btn" onClick={load}>Actualizar</button></div>
      <p className="rpm-muted">Solo pueden opinar clientes con una cotización cerrada que incluya el producto. Nada se publica hasta que lo apruebes.</p>
      <label className="rpm-review-show">Mostrar
        <select value={show} onChange={e => setShow(e.target.value as ReviewStatus | 'todas')}>
          <option value="pendiente">Pendientes ({pending})</option><option value="publicada">Publicadas</option><option value="rechazada">Rechazadas</option><option value="todas">Todas</option>
        </select>
      </label>
      {list === null ? <p className="rpm-muted">Cargando…</p> : shown.length ? shown.map(r => (
        <article key={r.id} className="rpm-history rpm-admin-review">
          <div>
            <b>{r.product}</b>
            <p><Stars value={r.rating} size={14} /> {r.title}</p>
            <p>{r.body}</p>
            <p className="rpm-muted">{r.author}{r.units ? ` · ${unitsText(r.units)}` : ''} · {new Date(r.createdAt).toLocaleString('es-PA')}</p>
          </div>
          <select aria-label={`Estado de la opinión de ${r.author}`} value={r.status} onChange={e => setStatus(r.id, e.target.value as ReviewStatus)}>
            {statuses.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </article>
      )) : <p>No hay opiniones en esta lista.</p>}
    </>
  );
}
