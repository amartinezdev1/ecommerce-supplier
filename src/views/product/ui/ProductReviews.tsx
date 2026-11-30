'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Stars, type ProductReviews as Data, type ReviewViewer } from '@/entities/review';
import { ReviewForm } from '@/features/write-review';
import { api } from '@/shared/api';
import { routes } from '@/shared/config/routes';
import { unitsText } from '@/shared/lib/format';

const STATUS_TEXT = { pendiente: 'Tu opinión está en revisión.', publicada: 'Tu opinión está publicada.', rechazada: 'Tu opinión no se publicó. Puedes editarla y enviarla de nuevo.' };
type Filter = 'recent' | 'volume' | 'critical';
const date = (iso: string) => new Date(iso).toLocaleDateString('es-PA', { day: 'numeric', month: 'short', year: 'numeric' });

/** Resumen de calificaciones, opiniones publicadas y acceso para que opinen quienes compraron el producto. */
export function ProductReviews({ productId, productName, volumeFrom, initial }: { productId: number; productName: string; volumeFrom: number | null; initial: Data }) {
  const pathname = usePathname();
  const [data, setData] = useState(initial);
  const [viewer, setViewer] = useState<ReviewViewer | null>(null);
  const [filter, setFilter] = useState<Filter>('recent');
  const [expanded, setExpanded] = useState(false);
  const [writing, setWriting] = useState(false);
  const load = useCallback(async () => {
    try { const r = await api<Data & { viewer: ReviewViewer }>(`products/${productId}/reviews`); setData({ summary: r.summary, reviews: r.reviews }); setViewer(r.viewer); }
    catch { setViewer({ signedIn: false, eligible: false, units: null, mine: null }); }
  }, [productId]);
  useEffect(() => { load(); }, [load]);

  const { summary } = data;
  const filters: [Filter, string][] = [['recent', 'Más recientes'], ...(volumeFrom ? [['volume', 'Compras por volumen'] as [Filter, string]] : []), ['critical', 'Críticas']];
  const list = data.reviews.filter(r => filter === 'recent' || (filter === 'critical' ? r.rating <= 3 : volumeFrom !== null && (r.units || 0) >= volumeFrom));
  const shown = expanded ? list : list.slice(0, 3);

  const action = !viewer ? null
    : !viewer.signedIn ? <Link className="rpm-detail-outline-btn" href={routes.access(pathname + '#opiniones')}>Inicia sesión para opinar</Link>
    : viewer.eligible ? <button type="button" className="rpm-detail-dark-btn" onClick={() => setWriting(true)}>{viewer.mine ? 'Editar mi opinión' : 'Escribir una opinión'}</button>
    : <p className="rpm-detail-muted">Podrás opinar cuando completes una compra de este producto.</p>;

  return (
    <section id="opiniones" className="rpm-detail-section rpm-detail-split" aria-labelledby="rpm-reviews-title">
      <div className="rpm-detail-aside">
        <h2 id="rpm-reviews-title">Opiniones de compradores</h2>
        {summary.count > 0 ? <>
          <div className="rpm-review-score"><strong>{summary.average.toLocaleString('es-PA', { minimumFractionDigits: 1 })}</strong><Stars value={summary.average} size={18} /></div>
          <p className="rpm-detail-muted">{summary.count} {summary.count === 1 ? 'opinión' : 'opiniones'} de compras confirmadas</p>
          <ul className="rpm-review-dist" aria-label="Opiniones por calificación">
            {summary.dist.map((n, i) => (
              <li key={i}><span>{5 - i} ★</span><span className="rpm-review-bar" aria-hidden><span style={{ width: `${Math.round((n / summary.count) * 100)}%` }} /></span><span>{n}</span></li>
            ))}
          </ul>
        </> : <p className="rpm-detail-muted">Aún no hay opiniones de este producto.</p>}
        {action}
        {viewer?.mine && <p className="rpm-detail-muted">{STATUS_TEXT[viewer.mine.status]}</p>}
      </div>

      {summary.count > 0 && (
        <div className="rpm-review-list">
          <div className="rpm-review-filters" role="group" aria-label="Filtrar opiniones">
            {filters.map(([key, label]) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); setExpanded(false); }}>{label}</button>)}
          </div>
          {shown.length ? shown.map(r => (
            <article key={r.id} className="rpm-review">
              <div><Stars value={r.rating} size={14} /><time dateTime={r.createdAt}>{date(r.createdAt)}</time></div>
              <h3>{r.title}</h3>
              <p>{r.body}</p>
              <p className="rpm-review-meta">{r.author}{r.units ? <> · <span>Compra confirmada · {unitsText(r.units)}</span></> : null}</p>
            </article>
          )) : <p className="rpm-detail-muted">No hay opiniones con este filtro.</p>}
          {!expanded && list.length > 3 && <button type="button" className="rpm-detail-inline-link" onClick={() => setExpanded(true)}>Ver {list.length === data.reviews.length && summary.count > list.length ? `las ${list.length} más recientes` : `las ${list.length} opiniones`}</button>}
        </div>
      )}

      {writing && viewer && <ReviewForm productId={productId} productName={productName} initial={viewer.mine} onClose={() => setWriting(false)} onSaved={load} />}
    </section>
  );
}
