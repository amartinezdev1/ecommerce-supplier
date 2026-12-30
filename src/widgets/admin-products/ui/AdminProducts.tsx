'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileUp, Plus } from 'lucide-react';
import { useAdmin } from '@/entities/admin';
import { baseCents, inventoryOf, isListed, isLow, stockRows, tiersOf, variantLabel, type Product } from '@/entities/product';
import { api } from '@/shared/api';
import { routes } from '@/shared/config/routes';
import { moneyCents, normalize } from '@/shared/lib/format';
import { toast } from '@/shared/model/toast';
import { Check, PageHead, Pager, Pick, plural, RowLink, RowMenu, SearchBox, SortButton, Tabs, Tag, Thumb, useFilters, useSearchText } from '@/shared/ui/panel';

const PAGE = 25;

/** Existencias en la lista: el total y qué combinación está por agotarse. */
function Stock({ product: p, branchId }: { product: Product; branchId: string }) {
  const total = inventoryOf(p, branchId)?.stock ?? null, low = stockRows([p], branchId).filter(isLow);
  if (total === 0) return <Tag tone="r">Agotado</Tag>;
  const first = low.find(r => r.variant !== undefined);
  return <>{total === null ? <span className="mut">Por confirmar</span> : `${total} en tienda`}{first ? <small className="red">{variantLabel(first.variant)} {first.stock ? `quedan ${first.stock}` : 'agotado'}{low.length > 1 && ` y ${low.length - 1} más`}</small> : low.length > 0 && <small className="red">Por agotarse</small>}</>;
}

/** Productos: buscar, filtrar, ordenar y cambiar varios a la vez. */
export function AdminProducts() {
  const { data, store, categories: all, isVisible, reload } = useAdmin();
  const { get, set, page } = useFilters();
  const [text, setText, query] = useSearchText();
  const [chosen, setChosen] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const view = ['atencion', 'archivados'].includes(get('ver')) ? get('ver') : 'todos', cat = get('categoria'), level = get('existencias'), sort = get('orden');
  useEffect(() => { setChosen([]); }, [view, cat, level, query, page]);
  const stockOf = (p: Product) => inventoryOf(p, store.id)?.stock ?? null;
  const inView = (p: Product, v: string) => v === 'todos' || (v === 'archivados' ? !isListed(p, store.id) : isVisible(p) && stockRows([p], store.id).some(isLow));
  const count = (v: string) => data.products.filter(p => inView(p, v)).length, q = normalize(query);
  const keys: Record<string, (p: Product) => string | number> = { nombre: p => normalize(p.name), existencias: p => stockOf(p) ?? -1, precio: p => baseCents(p, store.id) }, key = keys[sort.replace('-', '')], way = sort.startsWith('-') ? -1 : 1;
  const list = data.products.filter(p => inView(p, view) && (!cat || p.cat === cat) && (!level || (level === 'si' ? (stockOf(p) ?? 0) > 0 : level === 'no' ? stockOf(p) === 0 : stockOf(p) === null)) && normalize(`${p.sku} ${p.name}`).includes(q));
  if (key) list.sort((a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * way; });
  const current = Math.min(page, Math.max(0, Math.ceil(list.length / PAGE) - 1)), rows = list.slice(current * PAGE, (current + 1) * PAGE), attention = count('atencion');
  const categories = all.map(c => c.name);

  const change = async (ids: number[], next: { active?: boolean; cat?: string }, done: string) => {
    setBusy(true);
    try { await api('admin/products-bulk', { ids, ...next }); await reload(); setChosen([]); toast(done); } catch (e) { toast((e as Error).message); }
    finally { setBusy(false); }
  };
  const onSort = (orden: string) => set({ orden, pagina: 0 });
  return (
    <>
      <PageHead title="Productos" sub={`${plural(data.products.length, 'producto', 'productos')}${attention ? ` · ${plural(attention, 'necesita', 'necesitan')} atención` : ''}`}>
        <Link className="btn" href="/admin/importar"><FileUp aria-hidden />Importar Excel</Link><Link className="btn main" href="/admin/productos/nuevo"><Plus aria-hidden />Agregar producto</Link>
      </PageHead>
      <div className="tools">
        <SearchBox label="Buscar nombre o código" value={text} onChange={setText} />
        <Pick label="Categoría" value={cat} onChange={v => set({ categoria: v, pagina: 0 })} options={[['', 'Todas las categorías'], ...categories.map((c): [string, string] => [c, c])]} />
        <Pick label="Existencias" value={level} onChange={v => set({ existencias: v, pagina: 0 })} options={[['', 'Cualquier existencia'], ['si', 'Con existencias'], ['no', 'Agotados'], ['confirmar', 'Por confirmar']]} />
        <Tabs value={view} onChange={v => set({ ver: v === 'todos' ? '' : v, pagina: 0 })} options={[['todos', 'Todos', data.products.length], ['atencion', 'Atención', attention], ['archivados', 'Archivados', count('archivados')]]} />
      </div>
      {chosen.length > 0 && <div className="bulk"><b>{plural(chosen.length, 'seleccionado', 'seleccionados')}</b>
        <button type="button" className="btn" disabled={busy} onClick={() => change(chosen, { active: true }, 'Productos activados.')}>Activar</button><button type="button" className="btn" disabled={busy} onClick={() => change(chosen, { active: false }, 'Productos archivados.')}>Archivar</button>
        <Pick label="Cambiar categoría" style={{ width: 'auto' }} disabled={busy} value="" onChange={v => v && change(chosen, { cat: v }, 'Categoría cambiada.')} options={[['', 'Cambiar categoría…'], ...categories.map((c): [string, string] => [c, c])]} /></div>}
      <div className="box">{rows.length ? (
        <table className="list">
          <thead><tr>
            <th style={{ width: 50 }}><Check aria-label="Seleccionar todos" checked={chosen.length === rows.length} some={chosen.length > 0} onChange={e => setChosen(e.target.checked ? rows.map(p => p.id) : [])} /></th>
            <th><SortButton field="nombre" value={sort} onChange={onSort}>Producto</SortButton></th><th>Estado</th><th><SortButton field="existencias" value={sort} onChange={onSort}>Existencias</SortButton></th><th className="n"><SortButton field="precio" value={sort} onChange={onSort}>Precio</SortButton></th><th className="n">Por cantidad</th><th><span className="sr">Acciones</span></th>
          </tr></thead>
          <tbody>{rows.map(p => {
            const href = `/admin/productos/${p.id}`, tiers = tiersOf(p, store.id), variants = Object.keys(inventoryOf(p, store.id)?.stocks || {}).length, on = isListed(p, store.id);
            return <RowLink key={p.id} href={href} selected={chosen.includes(p.id)}>
              <td><Check aria-label={`Seleccionar ${p.name}`} checked={chosen.includes(p.id)} onChange={e => setChosen(c => (e.target.checked ? [...c, p.id] : c.filter(x => x !== p.id)))} /></td>
              <td><span className="pp"><Thumb src={p.photo} /><span><Link href={href}><b>{p.name}</b></Link><small>{variants ? plural(variants, 'variante', 'variantes') : p.cat}</small></span></span></td>
              <td><Tag tone={isVisible(p) ? undefined : 'k'}>{!on ? 'Archivado' : isVisible(p) ? 'Activo' : 'Categoría inhabilitada'}</Tag></td><td><Stock product={p} branchId={store.id} /></td><td className="n"><b>{moneyCents(baseCents(p, store.id))}</b></td>
              <td className="n">{tiers.length ? `desde ${moneyCents(tiers.at(-1)!.priceCents)}` : <span className="mut">—</span>}</td>
              <td className="n"><RowMenu label={`Acciones de ${p.name}`} actions={[{ label: 'Editar', href }, isVisible(p) && { label: 'Ver en la tienda', onClick: () => { window.open(routes.product(p), '_blank', 'noopener'); } }, { label: on ? 'Archivar' : 'Activar', onClick: () => change([p.id], { active: !on }, on ? 'Producto archivado.' : 'Producto activado.') }]} /></td>
            </RowLink>;
          })}</tbody>
        </table>
      ) : <p className="empty">No hay resultados.</p>}</div>
      <Pager page={current} size={PAGE} total={list.length} words={['producto', 'productos']} onPage={p => set({ pagina: p })} />
    </>
  );
}
