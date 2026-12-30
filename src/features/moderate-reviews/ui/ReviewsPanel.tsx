'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAdmin } from '@/entities/admin';
import { Stars, type AdminReview, type ReviewStatus } from '@/entities/review';
import { api } from '@/shared/api';
import { unitsText } from '@/shared/lib/format';
import { dateTime } from '@/shared/lib/pickup';
import { toast } from '@/shared/model/toast';
import { Failure, Loading, PageHead, Tabs, Thumb, useFilters } from '@/shared/ui/panel';

const views: [ReviewStatus, string][] = [['pendiente', 'Por revisar'], ['publicada', 'Publicadas'], ['rechazada', 'Rechazadas']];

/** Opiniones de clientes: se publican solo después de aprobarlas aquí. */
export function ReviewsPanel() {
  const { data } = useAdmin();
  const { get, set } = useFilters(), view = views.find(([v]) => v === get('ver'))?.[0] || 'pendiente';
  const [list, setList] = useState<AdminReview[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => { try { setList(await api<AdminReview[]>('admin/reviews')); } catch (e) { setError((e as Error).message); } }, []);
  useEffect(() => { load(); }, [load]);
  const change = async (id: number, status: ReviewStatus, done: string) => {
    try { await api('admin/review-status', { id, status }); setList(l => l?.map(r => (r.id === id ? { ...r, status } : r)) || null); toast(done); }
    catch (e) { toast((e as Error).message); }
  };
  const shown = list?.filter(r => r.status === view) || [];
  return (
    <>
      <PageHead title="Opiniones" sub="Revisa lo que escriben los clientes antes de publicarlo. Solo opina quien compró el producto." />
      <div className="tools"><Tabs value={view} onChange={v => set({ ver: v === 'pendiente' ? '' : v })} options={views.map(([v, label]) => [v, label, list?.filter(r => r.status === v).length])} /></div>
      <Failure>{error}</Failure>
      {!list ? !error && <Loading /> : <div className="box">{shown.length ? <table>
        <thead><tr><th>Producto</th><th>Opinión</th><th><span className="sr">Acciones</span></th></tr></thead>
        <tbody>{shown.map(r => <tr key={r.id}>
          <td><span className="pp"><Thumb src={data.products.find(p => p.id === r.productId)?.photo} /><span><Link href={`/admin/productos/${r.productId}`}><b>{r.product}</b></Link><small>{r.author}{r.units ? ` · ${unitsText(r.units)}` : ''}</small></span></span></td>
          <td><div className="rev"><Stars value={r.rating} /><b>{r.title}</b><span>{r.body}</span><small>{dateTime(r.createdAt)}</small></div></td>
          <td className="n">{r.status !== 'publicada' && <button type="button" className="btn" onClick={() => change(r.id, 'publicada', 'Opinión publicada.')}>Publicar</button>} {r.status !== 'rechazada' && <button type="button" className="btn" onClick={() => change(r.id, 'rechazada', r.status === 'publicada' ? 'Opinión retirada.' : 'Opinión rechazada.')}>{r.status === 'publicada' ? 'Retirar' : 'Rechazar'}</button>}</td>
        </tr>)}</tbody>
      </table> : <p className="empty">{view === 'pendiente' ? 'No hay opiniones por revisar.' : 'Nada por aquí.'}</p>}</div>}
    </>
  );
}
