'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { useAdmin } from '@/entities/admin';
import { categoryHref } from '@/entities/category';
import { imageSrc } from '@/shared/lib/image';
import { moved, Movers, PageHead, plural, RowLink, RowMenu, Tag } from '@/shared/ui/panel';
import { useCategoryActions } from '../model';

/** Categorías de la tienda: orden, estado y productos de cada una. */
export function CategoryList() {
  const { categories } = useAdmin();
  const { busy, countOf, toggle, remove, order } = useCategoryActions();
  // El orden nuevo se ve al momento, mientras se guarda.
  const [draft, setDraft] = useState<string[] | null>(null);
  const list = draft ? draft.map(id => categories.find(c => c.id === id)).filter(c => !!c) : categories, off = categories.filter(c => !c.active).length;
  const move = async (i: number, by: -1 | 1) => { const ids = moved(list.map(c => c.id), i, by); setDraft(ids); await order(ids); setDraft(null); };
  return (
    <>
      <PageHead title="Categorías" sub={`${plural(categories.length, 'categoría', 'categorías')}${off ? ` · ${plural(off, 'inhabilitada', 'inhabilitadas')}` : ''} · Se muestran en la tienda en este orden`}><Link className="btn main" href="/admin/categorias/nueva"><Plus aria-hidden />Agregar categoría</Link></PageHead>
      <div className="box"><table className="list">
        <thead><tr><th style={{ width: 100 }}>Orden</th><th>Categoría</th><th>Estado</th><th className="n">Productos</th><th><span className="sr">Acciones</span></th></tr></thead>
        <tbody>{list.map((c, i) => { const n = countOf(c), href = `/admin/categorias/${c.id}`; return (
          <RowLink key={c.id} href={href}>
            <td><Movers name={c.name} first={i === 0} last={i === list.length - 1} disabled={busy} onMove={by => move(i, by)} /></td>
            <td><span className="pp"><span className="cover" style={{ background: c.color }}>{c.tile && <img src={imageSrc(c.tile)} alt="" />}</span><span><Link href={href}><b>{c.name}</b></Link>{c.note && <small>{c.note}</small>}</span></span></td>
            <td><Tag tone={c.active ? undefined : 'k'}>{c.active ? 'Activa' : 'Inhabilitada'}</Tag></td>
            <td className="n">{n ? <Link href={`/admin/productos?categoria=${encodeURIComponent(c.name)}`}>{n}</Link> : <span className="mut">0</span>}</td>
            <td className="n"><RowMenu label={`Acciones de ${c.name}`} actions={[{ label: 'Editar', href }, c.active && { label: 'Ver en la tienda', onClick: () => { window.open(categoryHref(c.name), '_blank', 'noopener'); } }, { label: c.active ? 'Inhabilitar' : 'Activar', onClick: () => toggle(c) }, !n && { label: 'Eliminar', onClick: () => remove(c) }]} /></td>
          </RowLink>); })}</tbody>
      </table></div>
    </>
  );
}
