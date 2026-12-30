'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAdmin } from '@/entities/admin';
import { adminHref, refOf, statusTag, whatsappNumber, whatsappTab, type SavedQuote } from '@/entities/quote';
import { api } from '@/shared/api';
import { moneyCents } from '@/shared/lib/format';
import { shortDay } from '@/shared/lib/pickup';
import { toast } from '@/shared/model/toast';
import { Check, Failure, Loading, PageHead, Pager, Person, Pick, plural, RowLink, RowMenu, SearchBox, SortButton, Tabs, Tag, useFilters, useSearchText } from '@/shared/ui/panel';
import { steps } from '../model';

type Counts = Record<'abiertos' | 'preparar' | 'preparando' | 'listos' | 'entregados' | 'todos', number>;
type Result = { today: string; items: SavedQuote[]; total: number; page: number; size: number; counts: Counts };
const tabs: [keyof Counts, string][] = [['abiertos', 'Abiertos'], ['preparar', 'Por preparar'], ['preparando', 'Preparando'], ['listos', 'Listos'], ['entregados', 'Entregados'], ['todos', 'Todos']];
const sorts: Record<string, string> = { numero: 'antiguo', '-numero': 'reciente', total: 'menor', '-total': 'mayor', retiro: 'retiro' };

/** Pedidos: lo que hay que preparar y entregar, y todo el historial. */
export function OrderList() {
  const { counts: pending, refreshCounts } = useAdmin();
  const { get, set, page } = useFilters();
  const [text, setText, query] = useSearchText();
  const view = tabs.find(([v]) => v === get('ver'))?.[0] || 'abiertos', day = get('retiro'), sort = get('orden');
  const [result, setResult] = useState<Result | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try { setResult(await api<Result>(`admin/order-list?${new URLSearchParams({ view, day, q: query, page: String(page), ...(sorts[sort] ? { sort: sorts[sort] } : {}) })}`)); setError(''); }
    catch (e) { setError((e as Error).message); }
  }, [view, day, query, page, sort]);
  useEffect(() => { load(); }, [load, pending?.pedidos]);
  useEffect(() => { setChosen([]); }, [view, day, query, page]);

  const move = async (orders: SavedQuote[], status: string, done: string) => {
    setBusy(true);
    try { for (const o of orders) await api('admin/quote-status', { id: o.id, status }); toast(done); setChosen([]); }
    catch (e) { toast((e as Error).message); }
    await Promise.all([load(), refreshCounts().catch(() => {})]); setBusy(false);
  };
  const write = (o: SavedQuote) => { whatsappTab().send(o, link => `Hola ${o.customer?.name}, te escribimos de RPM por tu pedido: ${link}`).catch(e => toast((e as Error).message)); };
  const rows = result?.items || [], toPrepare = rows.filter(o => chosen.includes(o.id) && o.status === 'aceptada');
  const onSort = (orden: string) => set({ orden, pagina: 0 });
  return (
    <>
      <PageHead title="Pedidos" sub="Prepara y entrega lo que tus clientes retiran en tienda." />
      <div className="tools">
        <SearchBox label="Buscar pedido o cliente" value={text} onChange={setText} />
        <Pick label="Día de retiro" value={day} onChange={v => set({ retiro: v, pagina: 0 })} options={[['', 'Cualquier día de retiro'], ['hoy', 'Retiran hoy'], ['manana', 'Retiran mañana'], ['atrasados', 'Atrasados'], ['sin-fecha', 'Sin fecha']]} />
        <Tabs value={view} onChange={v => set({ ver: v === 'abiertos' ? '' : v, pagina: 0 })} options={tabs.map(([v, label]) => [v, label, result?.counts[v]])} />
      </div>
      {chosen.length > 0 && <div className="bulk"><b>{plural(chosen.length, 'seleccionado', 'seleccionados')}</b><button type="button" className="btn" disabled={busy || !toPrepare.length} onClick={() => move(toPrepare, 'en preparación', plural(toPrepare.length, 'pedido en preparación.', 'pedidos en preparación.'))}>Empezar a preparar{toPrepare.length ? ` (${toPrepare.length})` : ''}</button></div>}
      <Failure>{error}</Failure>
      {!result ? !error && <Loading /> : <>
        <div className="box">{rows.length ? (
          <table className="list">
            <thead><tr>
              <th style={{ width: 50 }}><Check aria-label="Seleccionar todos" checked={chosen.length === rows.length} some={chosen.length > 0} onChange={e => setChosen(e.target.checked ? rows.map(o => o.id) : [])} /></th>
              <th><SortButton field="numero" value={sort} onChange={onSort}>Pedido</SortButton></th><th>Cliente</th><th>Retiro</th><th>Estado</th><th>Unidades</th><th className="n"><SortButton field="total" value={sort} onChange={onSort}>Total</SortButton></th><th><span className="sr">Acciones</span></th>
            </tr></thead>
            <tbody>{rows.map(o => {
              const [label, tone] = statusTag(o), step = steps[o.status || ''], late = !!step && !!o.pickupDate && o.pickupDate < result.today;
              return <RowLink key={o.id} href={adminHref(o)} selected={chosen.includes(o.id)}>
                <td><Check aria-label={`Seleccionar pedido ${refOf(o)}`} checked={chosen.includes(o.id)} onChange={e => setChosen(c => (e.target.checked ? [...c, o.id] : c.filter(x => x !== o.id)))} /></td>
                <td><Link href={adminHref(o)}>{refOf(o)}</Link></td><td><Person name={o.customer?.name || 'Sin nombre'} detail={o.customer?.phone || o.customer?.email} /></td>
                <td>{o.pickupDate ? shortDay(o.pickupDate, result.today) : o.deliveredOn ? shortDay(o.deliveredOn, result.today) : 'Sin fecha'}{late && <small className="red">Atrasado</small>}</td><td><Tag tone={tone}>{label}</Tag></td><td>{o.lines.reduce((s, l) => s + l.qty, 0)}</td><td className="n"><b>{moneyCents(o.totalCents)}</b></td>
                <td className="n"><RowMenu label={`Acciones del pedido ${refOf(o)}`} actions={[{ label: 'Abrir pedido', href: adminHref(o) }, step && o.status !== 'en preparación' && { label: step.label, onClick: () => move([o], step.next, step.done) }, !!whatsappNumber(o.customer?.phone) && { label: 'Escribir por WhatsApp', onClick: () => write(o) }]} /></td>
              </RowLink>;
            })}</tbody>
          </table>
        ) : <p className="empty">{query || day ? 'No hay resultados.' : view === 'abiertos' ? 'No hay pedidos abiertos.' : 'Nada por aquí.'}</p>}</div>
        <Pager page={result.page} size={result.size} total={result.total} words={['pedido', 'pedidos']} onPage={p => set({ pagina: p })} />
      </>}
    </>
  );
}
