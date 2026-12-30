'use client';
import { useState } from 'react';
import Link from 'next/link';
import { SquareArrowOutUpRight } from 'lucide-react';
import { useAdmin } from '@/entities/admin';
import type { HomeContent } from '@/entities/catalog';
import { searchProducts, type Product } from '@/entities/product';
import { api } from '@/shared/api';
import { toast } from '@/shared/model/toast';
import { ColorField, Failure, ImageField, moved, Movers, PageHead, SaveButtons, Thumb, useFilters, usePopover, useUnsaved } from '@/shared/ui/panel';
import * as home from '../../../../lib/home.mjs';

type Field = { key: string; label: string; value: string; type: string };
type Block = { id: string; name: string; hint: string; fields: Field[] };
const homeSections: Block[] = home.homeSections, siteBlocks: Block[] = home.siteBlocks, homeBlocks: Block[] = home.homeBlocks, homeOf: (config: unknown) => HomeContent = home.homeOf;
const MAX: Record<string, number> = { text: 120, area: 600, long: 6000, url: 500 };
const FEATURED = 20;

/** Página de inicio: textos, fotos, orden y visibilidad de cada sección, y lo que acompaña a toda la tienda. */
export function HomeEditor() {
  const { data } = useAdmin();
  return <Editor key={data.config.version} />;
}

function Editor() {
  const { data, reload } = useAdmin();
  const { get, set } = useFilters();
  const [original] = useState<HomeContent>(() => homeOf(data.config));
  const [d, setDraft] = useState(original);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dirty = JSON.stringify(d) !== JSON.stringify(original);
  useUnsaved(dirty && !busy);
  const block = homeBlocks.find(b => b.id === get('seccion')) || homeBlocks[0], isSection = homeSections.some(b => b.id === block.id), hidden = d.hidden.includes(block.id), text = d.text[block.id];
  const patch = (next: Partial<HomeContent>) => setDraft(x => ({ ...x, ...next }));
  const write = (values: Record<string, string>) => setDraft(x => ({ ...x, text: { ...x.text, [block.id]: { ...x.text[block.id], ...values } } }));
  const changed = block.fields.some(f => text[f.key] !== f.value);
  const save = async () => {
    setBusy(true); setError('');
    try { await api('admin/home', { home: d, version: data.config.version }); await reload(); toast('Página de inicio guardada.'); }
    catch (e) { setError((e as Error).message); window.scrollTo({ top: 0 }); }
    setBusy(false);
  };
  const item = (id: string, name: string, i = -1) => (
    <div key={id} className={block.id === id ? 'on' : undefined}>
      <button type="button" aria-pressed={block.id === id} onClick={() => set({ seccion: id })}><span className={d.hidden.includes(id) ? 'off' : undefined}>{name}</span>{d.hidden.includes(id) && <span className="sr"> (oculta)</span>}</button>
      {i >= 0 && <Movers name={name} first={i === 0} last={i === d.order.length - 1} onMove={by => patch({ order: moved(d.order, i, by) })} />}
    </div>
  );
  const input = (f: Field) => {
    const value = text[f.key], change = (v: string) => write({ [f.key]: v });
    if (f.type === 'image') return <ImageField key={f.key} wide label={f.label} value={value} tone={text[f.key.replace('Photo', 'Color')]} onChange={change} />;
    if (f.type === 'color') return <ColorField key={f.key} label={f.label} value={value} onChange={change} />;
    const props = { className: 'in', maxLength: MAX[f.type], value, onChange: (e: { target: { value: string } }) => change(e.target.value) };
    return <label key={f.key} className="f">{f.label}{f.type === 'area' || f.type === 'long' ? <textarea rows={f.type === 'long' ? 8 : 2} {...props} /> : <input type={f.type === 'url' ? 'url' : 'text'} placeholder={f.type === 'url' ? 'https://' : undefined} {...props} />}</label>;
  };
  return (
    <>
      <PageHead title="Página de inicio" sub="Textos, fotos y orden de lo que ven tus clientes"><a className="btn" href="/" target="_blank" rel="noopener"><SquareArrowOutUpRight aria-hidden />Ver inicio</a><SaveButtons dirty={dirty} busy={busy} onDiscard={() => { setDraft(original); setError(''); }} onSave={save} /></PageHead>
      <Failure>{error}</Failure>
      <div className="set home">
        <nav className="box home-nav" aria-label="Partes de la página"><p>Secciones, en su orden</p>{d.order.map((id, i) => item(id, homeSections.find(b => b.id === id)!.name, i))}<p>En toda la tienda</p>{siteBlocks.map(b => item(b.id, b.name))}</nav>
        <div>
          <section className="box pad">
            <div className="bar"><div><h2 style={{ marginBottom: 4 }}>{block.name}</h2>{block.hint && <p className="mut">{block.hint}{block.id === 'deal' && <> <Link className="link" href="/admin/configuracion?seccion=descuentos">Abrir descuentos</Link></>}{(block.id === 'categories' || block.id === 'hero') && <> <Link className="link" href="/admin/categorias">Abrir categorías</Link></>}</p>}</div>
              {isSection && <label className="chk" style={{ padding: 0, whiteSpace: 'nowrap' }}><input className="ck" type="checkbox" checked={!hidden} onChange={e => patch({ hidden: e.target.checked ? d.hidden.filter(x => x !== block.id) : [...d.hidden, block.id] })} />Mostrar</label>}</div>
          </section>
          {block.id === 'popular' && <Featured ids={d.featured} onChange={featured => patch({ featured })} />}
          <section className="box pad">
            {block.id === 'popular' && !d.featured && <p className="mut" style={{ marginBottom: 18 }}>Cuando hay al menos 4 productos cotizados en la semana, los textos cambian solos a “Más cotizados” y “Populares de la semana”.</p>}
            {block.fields.map(input)}
            {changed && <button type="button" className="link" onClick={() => write(Object.fromEntries(block.fields.map(f => [f.key, f.value])))}>Volver al contenido original</button>}
          </section>
        </div>
      </div>
    </>
  );
}

/** Destacados: automáticos (lo más cotizado de la semana) o elegidos a mano. */
function Featured({ ids, onChange }: { ids: number[] | null; onChange: (ids: number[] | null) => void }) {
  const { data, isVisible } = useAdmin();
  const { open, setOpen, ref } = usePopover();
  const [query, setQuery] = useState('');
  const chosen = (ids || []).map(id => data.products.find(p => p.id === id)).filter((p): p is Product => !!p), visible = data.products.filter(p => isVisible(p) && !ids?.includes(p.id));
  const found = query.trim() ? searchProducts(visible, query) : visible, list = chosen.map(p => p.id);
  return (
    <section className="box pad" style={{ overflow: 'visible' }}>
      <label className="f">Productos que se muestran<select className="in" value={ids ? 'elegidos' : 'auto'} onChange={e => onChange(e.target.value === 'auto' ? null : list)}><option value="auto">Automático: lo más cotizado de la semana</option><option value="elegidos">Los que yo elija</option></select></label>
      {ids && <>
        {list.length < FEATURED && <div className="found" ref={ref}><input className="in" type="search" placeholder="Buscar un producto para agregar" aria-label="Buscar un producto para agregar" value={query} onFocus={() => setOpen(true)} onChange={e => { setQuery(e.target.value); setOpen(true); }} />
          {open && <div className="pop">{found.slice(0, 20).map(p => <button key={p.id} type="button" onClick={() => { onChange([...list, p.id]); setQuery(''); setOpen(false); }}><Thumb src={p.photo} />{p.name}</button>)}{!found.length && <p>No encontramos ese producto.</p>}</div>}</div>}
        {chosen.map((p, i) => <div key={p.id} className="li"><Thumb src={p.photo} /><span><b>{p.name}</b>{!isVisible(p) && <small className="red">No se ve en la tienda</small>}</span><Movers name={p.name} first={i === 0} last={i === chosen.length - 1} onMove={by => onChange(moved(list, i, by))} /><button type="button" className="link n" aria-label={`Quitar ${p.name}`} onClick={() => onChange(list.filter(id => id !== p.id))}>Quitar</button></div>)}
        {!chosen.length && <p className="mut" style={{ marginTop: 14 }}>Mientras no elijas ninguno, se muestran los automáticos.</p>}
      </>}
    </section>
  );
}
