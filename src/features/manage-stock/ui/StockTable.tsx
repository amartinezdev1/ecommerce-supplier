'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAdmin } from '@/entities/admin';
import { isLow, missingOf, stockRows, variantLabel } from '@/entities/product';
import { api } from '@/shared/api';
import { normalize } from '@/shared/lib/format';
import { toast } from '@/shared/model/toast';
import { Failure, PageHead, Pager, plural, SaveButtons, SearchBox, Tabs, Tag, Thumb, useFilters, useSearchText, useUnsaved } from '@/shared/ui/panel';

const PAGE = 25;

/** Existencias: qué reponer y corregir varias cantidades a la vez. */
export function StockTable() {
  const { data, store, isVisible, reload, counts } = useAdmin();
  const { get, set, page } = useFilters();
  const [text, setText, query] = useSearchText();
  const [use, setUse] = useState<{ held: Record<string, number>; asked: Record<string, number> }>({ held: {}, asked: {} });
  /** Cantidad escrita y la que se veía al escribirla. */
  const [edits, setEdits] = useState<Record<string, { value: string; from?: number | null }>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(() => api<typeof use>('admin/stock').then(setUse).catch(e => setError((e as Error).message)), []);
  useEffect(() => { load(); }, [load, counts]);
  const written = Object.entries(edits).filter(([, e]) => e.value.trim() !== ''), dirty = written.length > 0;
  useUnsaved(dirty && !busy);
  const rows = stockRows(data.products.filter(isVisible), store.id), view = ['confirmar', 'todas'].includes(get('ver')) ? get('ver') : 'reponer';
  const inView = (r: (typeof rows)[number], v: string) => v === 'todas' || (v === 'confirmar' ? r.stock === null : isLow(r) || missingOf(r, use.asked) > 0), count = (v: string) => rows.filter(r => inView(r, v)).length;
  const list = rows.filter(r => inView(r, view) && normalize(`${r.product.name} ${r.product.sku} ${variantLabel(r.variant)}`).includes(normalize(query)));
  const current = Math.min(page, Math.max(0, Math.ceil(list.length / PAGE) - 1)), out = rows.filter(r => r.stock === 0).length, low = count('reponer') - out;
  const save = async () => {
    setBusy(true); setError('');
    try {
      const changes = written.map(([key, e]) => { const r = rows.find(x => x.key === key), stock = Number(e.value); if (!r || !Number.isInteger(stock) || stock < 0) throw new Error('Escribe cantidades enteras desde 0.'); return { id: r.product.id, variant: r.variant, from: e.from === undefined ? r.stock : e.from, stock }; });
      await api('admin/stock', { changes }); setEdits({}); toast(plural(changes.length, 'existencia actualizada.', 'existencias actualizadas.'));
    } catch (e) {
      setError((e as Error).message);
      // Si alguien las cambió, se vuelve a partir de lo que se muestre tras actualizar.
      setEdits(x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, { value: v.value }])));
    }
    await Promise.all([reload(), load()]).catch(() => {}); setBusy(false);
  };
  return (
    <>
      <PageHead title="Existencias" sub={`${plural(out, 'agotada', 'agotadas')} · ${low} por reponer`}><SaveButtons dirty={dirty} busy={busy} onDiscard={() => { setEdits({}); setError(''); }} onSave={save} /></PageHead>
      <div className="tools"><SearchBox label="Buscar producto o variante" value={text} onChange={setText} /><Tabs value={view} onChange={v => set({ ver: v === 'reponer' ? '' : v, pagina: 0 })} options={[['reponer', 'Reponer', count('reponer')], ['confirmar', 'Por confirmar', count('confirmar')], ['todas', 'Todas', rows.length]]} /></div>
      <Failure>{error}</Failure>
      <div className="box">{list.length ? (
        <table>
          <thead><tr><th>Variante</th><th>Código</th><th className="n">Apartadas en pedidos</th><th className="n">Disponibles</th><th style={{ width: 170 }}>Nueva cantidad</th></tr></thead>
          <tbody>{list.slice(current * PAGE, (current + 1) * PAGE).map(r => { const missing = missingOf(r, use.asked), name = `${r.product.name} ${variantLabel(r.variant)}`.trim(); return (
            <tr key={r.key}>
              <td><span className="pp"><Thumb src={r.product.photo} /><span><Link href={`/admin/productos/${r.product.id}`}><b>{r.product.name}</b></Link>{r.variant !== undefined && <small>{variantLabel(r.variant)}</small>}</span></span></td><td className="mut">{r.product.sku}</td>
              <td className="n">{use.held[r.key] || <span className="mut">—</span>}</td><td className="n">{r.stock === null ? <span className="mut">Por confirmar</span> : r.stock === 0 ? <Tag tone="r">Agotado</Tag> : <b className={isLow(r) ? 'red' : undefined}>{r.stock}</b>}{missing > 0 && <small className="red">Piden {use.asked[r.key]}, faltan {missing}</small>}</td>
              <td><input className="in" type="number" min={0} max={999999} step={1} placeholder={r.stock === null ? '—' : String(r.stock)} aria-label={`Nueva cantidad de ${name}`} disabled={busy} value={edits[r.key]?.value ?? ''} onChange={e => { const value = e.target.value; setEdits(x => ({ ...x, [r.key]: { value, from: x[r.key]?.value ? x[r.key].from : r.stock } })); }} /></td>
            </tr>); })}</tbody>
        </table>
      ) : <p className="empty">{query ? 'No hay resultados.' : view === 'reponer' ? 'No hay nada por reponer.' : 'Nada por aquí.'}</p>}</div>
      <Pager page={current} size={PAGE} total={list.length} words={['variante', 'variantes']} onPage={p => set({ pagina: p })} />
    </>
  );
}
