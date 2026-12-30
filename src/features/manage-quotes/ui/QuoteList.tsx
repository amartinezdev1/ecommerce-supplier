'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { useAdmin, type Counts } from '@/entities/admin';
import { adminHref, pendingStatuses, refOf, specialHref, statusTag, type SavedQuote, type SpecialRequest } from '@/entities/quote';
import { api } from '@/shared/api';
import { moneyCents, unitsText } from '@/shared/lib/format';
import { shortDay } from '@/shared/lib/pickup';
import { isLate, waiting } from '@/shared/lib/waiting';
import { Failure, Loading, PageHead, Pager, Person, plural, RowLink, SearchBox, Tabs, Tag, useFilters, useSearchText } from '@/shared/ui/panel';

type Result = { items: SavedQuote[]; total: number; page: number; size: number; counts: Counts };

/** Cotizaciones: quién espera respuesta, qué se envió y todo el historial. */
export function QuoteList() {
  const { counts, setCounts } = useAdmin();
  const { get, set, page } = useFilters();
  const [text, setText, query] = useSearchText();
  const view = ['enviadas', 'todas'].includes(get('ver')) ? get('ver') : 'responder';
  const [result, setResult] = useState<Result | null>(null);
  const [specials, setSpecials] = useState<SpecialRequest[]>([]);
  const [error, setError] = useState('');
  // Los contadores se actualizan solos: si cambian, la lista también.
  const pending = counts ? counts.responder + counts.especiales : 0;
  useEffect(() => {
    let live = true;
    Promise.all([
      api<Result>(`admin/inbox?view=${view}&page=${page}&q=${encodeURIComponent(query)}`),
      view === 'responder' && !query && !page ? api<SpecialRequest[]>('admin/price-requests') : Promise.resolve([]),
    ]).then(([r, s]) => { if (live) { setResult(r); setCounts(r.counts); setSpecials(s.filter(x => x.status === 'pendiente')); setError(''); } }).catch(e => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [view, page, query, pending, setCounts]);
  const rows = result?.items || [];
  return (
    <>
      <PageHead title="Cotizaciones" sub={pending ? `${plural(pending, 'cliente espera', 'clientes esperan')} respuesta` : 'Todo respondido'}><Link className="btn main" href="/admin/cotizaciones/nueva"><Plus aria-hidden />Nueva cotización</Link></PageHead>
      <div className="tools">
        <SearchBox label="Buscar cliente o producto" value={text} onChange={setText} />
        <Tabs value={view} onChange={v => { setResult(null); set({ ver: v === 'responder' ? '' : v, pagina: 0 }); }} options={[['responder', 'Por responder', counts ? pending : undefined], ['enviadas', 'Enviadas', counts?.enviadas], ['todas', 'Todas', counts?.todas]]} />
      </div>
      <Failure>{error}</Failure>
      {!result ? !error && <Loading /> : <>
        <div className="box">{rows.length || specials.length ? (
          <table className="list">
            <thead><tr><th>Cotización</th><th>Cliente</th><th>Recibida</th><th>Estado</th><th>Pide</th><th>Quiere retirar</th><th className="n">Total</th></tr></thead>
            <tbody>
              {specials.map(r => <RowLink key={`p${r.id}`} href={specialHref(r)}>
                <td><Link href={specialHref(r)}>Consulta</Link></td><td><Person name={r.contact} /></td><td className={isLate(r.createdAt) ? 'red' : undefined}>Hace {waiting(r.createdAt)}</td><td><Tag tone="b">Precio especial</Tag></td>
                <td>{r.product}<small>{unitsText(r.qty)}</small></td><td><span className="mut">—</span></td><td className="n">{r.targetCents ? <b>{moneyCents(r.targetCents * r.qty)}</b> : <span className="mut">Por definir</span>}</td>
              </RowLink>)}
              {rows.map(q => { const [label, tone] = statusTag(q), late = pendingStatuses.includes(q.status || '') && isLate(q.createdAt); return <RowLink key={q.id} href={adminHref(q)}>
                <td><Link href={adminHref(q)}>{refOf(q)}</Link></td><td><Person name={q.customer?.name || 'Sin nombre'} detail={q.customer?.phone || q.customer?.email} /></td><td className={late ? 'red' : undefined}>Hace {waiting(q.createdAt)}</td><td><Tag tone={tone}>{label}</Tag></td>
                <td>{q.lines[0]?.name}<small>{q.lines.length > 1 && `y ${plural(q.lines.length - 1, 'producto más', 'productos más')} · `}{unitsText(q.lines.reduce((s, l) => s + l.qty, 0))}</small></td><td>{shortDay(q.pickupDate)}</td><td className="n"><b>{moneyCents(q.proposal && q.status === 'oferta disponible' ? q.proposal.calculation.totalCents : q.totalCents)}</b></td>
              </RowLink>; })}
            </tbody>
          </table>
        ) : <p className="empty">{query ? 'No hay resultados.' : view === 'responder' ? 'Todo respondido.' : 'Nada por aquí.'}</p>}</div>
        <Pager page={result.page} size={result.size} total={result.total} words={['cotización', 'cotizaciones']} onPage={p => set({ pagina: p })} />
      </>}
    </>
  );
}
