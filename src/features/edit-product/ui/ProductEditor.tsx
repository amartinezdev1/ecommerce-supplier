'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Plus, SquareArrowOutUpRight, X } from 'lucide-react';
import { useAdmin } from '@/entities/admin';
import { choicesOf, hasVariants, isListed, LOW_VARIANT, variantKey, type Color, type Inventory, type PriceLabel, type Product } from '@/entities/product';
import { api } from '@/shared/api';
import { routes } from '@/shared/config/routes';
import { toCents } from '@/shared/lib/cents';
import { toast } from '@/shared/model/toast';
import { Failure, MoneyInput, PageHead, Pairs, plural, SaveButtons, Thumb, useCrumb, useUnsaved, type Pair } from '@/shared/ui/panel';

const PHOTOS = 9, OTHER = ' otra';
type Draft = {
  name: string; sku: string; cat: string; description: string; active: boolean; photos: string[]; colors: Color[]; sizes: string[]; stock: string; stocks: Record<string, string>;
  price: string; priceLabel: PriceLabel; tiers: { min: string; price: string }[]; minQty: string; mix: boolean; specs: Pair[]; faq: Pair[];
};
const text = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n)), price = (cents: number) => (cents / 100).toFixed(2);
const count = (s: string | undefined) => (s === undefined || s.trim() === '' ? null : Number(s));
function draftOf(p: Product | null, branchId: string): Draft {
  const v = p?.inventory[branchId];
  return {
    name: p?.name || '', sku: p?.sku || '', cat: p?.cat || '', description: p?.description || '', active: p ? isListed(p, branchId) : true, photos: p ? [p.photo, ...(p.photos || [])].filter(Boolean) : [],
    colors: p?.colors || [], sizes: p?.sizes || [], stock: text(v?.stock), stocks: Object.fromEntries(Object.entries(v?.stocks || {}).map(([k, n]) => [k, text(n)])),
    price: v ? price(v.priceCents) : '', priceLabel: p?.priceLabel || 'mayorista', tiers: (v?.tiers || []).map(t => ({ min: String(t.min), price: price(t.priceCents) })), minQty: text(p?.minQty), mix: p?.mixCategory !== false,
    specs: (p?.specs || []).map(s => ({ a: s.label, b: s.value })), faq: (p?.faq || []).map(f => ({ a: f.q, b: f.a })),
  };
}

/** Página para crear o editar un producto. Los cambios se guardan juntos. */
export function ProductEditor({ id }: { id: number | 'nuevo' }) {
  const { data } = useAdmin();
  const product = id === 'nuevo' ? null : data.products.find(p => p.id === id);
  if (product === undefined) return <><PageHead title="Producto" /><Failure>Producto no encontrado.</Failure></>;
  return <Editor key={`${id}-${product?.version ?? 0}`} product={product} />;
}

function Editor({ product }: { product: Product | null }) {
  const { data, store, categories, isVisible, reload } = useAdmin();
  const router = useRouter();
  const [original] = useState(() => draftOf(product, store.id));
  const [d, setDraft] = useState(original);
  const [options, setOptions] = useState(false);
  const [otherCat, setOtherCat] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dirty = JSON.stringify(d) !== JSON.stringify(original), variants = hasVariants(d as unknown as Product);
  useCrumb(product?.name || 'Nuevo');
  useUnsaved(dirty && !busy);
  const patch = (next: Partial<Draft>) => setDraft(x => ({ ...x, ...next }));

  const upload = async (files: FileList | null) => {
    const list = Array.from(files || []).slice(0, PHOTOS - d.photos.length);
    if (files && files.length > list.length) toast(`Máximo ${PHOTOS} fotos.`);
    setUploading(true);
    for (const file of list) {
      try { const r = await api<{ url: string }>('admin/upload', undefined, { method: 'POST', headers: { 'Content-Type': file.type }, body: file }); setDraft(x => ({ ...x, photos: [...x.photos, r.url].slice(0, PHOTOS) })); }
      catch (e) { toast((e as Error).message); break; }
    }
    setUploading(false);
  };
  const movePhoto = (i: number, by: number) => setDraft(x => { const n = [...x.photos], j = i + by; if (j < 0 || j >= n.length) return x; [n[i], n[j]] = [n[j], n[i]]; return { ...x, photos: n }; });

  const save = async () => {
    setBusy(true); setError('');
    try {
      const name = d.name.trim(), sku = d.sku.trim(), cat = d.cat.trim();
      if (!name || !sku || !cat) throw new Error('Completa el nombre, el código y la categoría.');
      const colors = d.colors.map(c => ({ ...c, name: c.name.trim() })), keyed = choicesOf({ colors, sizes: d.sizes } as Product).map(variantKey), priceCents = toCents(d.price);
      const tiers = d.tiers.filter(t => t.min || t.price).map(t => { if (!t.min || !t.price) throw new Error('Completa la cantidad y el precio de cada precio por cantidad.'); return { min: Number(t.min), priceCents: toCents(t.price) }; });
      if (tiers.some(t => t.priceCents >= priceCents)) throw new Error('Cada precio por cantidad debe ser menor que el precio por unidad.');
      const { stocks: _, ...before } = product?.inventory[store.id] || {} as Partial<Inventory>;
      const inventory: Inventory = { ...before, priceCents, tiers, enabled: d.active || !!before.enabled, stock: variants ? null : count(d.stock), ...(variants ? { stocks: Object.fromEntries(keyed.map(k => [k, count(d.stocks[k])])) } : {}) };
      // Las sucursales que no maneja el panel conservan lo suyo.
      const others = Object.fromEntries(data.config.branches.filter(b => b.id !== store.id).map(b => [b.id, product?.inventory[b.id] || { priceCents: 0, stock: null, enabled: false, tiers: [] }]));
      const next = {
        ...product, name, sku, cat, description: d.description, active: d.active, photo: d.photos[0] || '', photos: d.photos.slice(1), priceLabel: d.priceLabel, minQty: d.minQty ? Number(d.minQty) : undefined, mixCategory: d.mix,
        colors, sizes: d.sizes, specs: d.specs.map(r => ({ label: r.a, value: r.b })), faq: d.faq.map(r => ({ q: r.a, a: r.b })), inventory: { ...others, [store.id]: inventory },
      };
      await api('admin/product', { product: next, version: product?.version });
      toast('Producto guardado.');
      if (!product) router.push('/admin/productos');
      await reload();
    } catch (e) { setError((e as Error).message); window.scrollTo({ top: 0 }); }
    setBusy(false);
  };

  const cats = [...new Set([...categories.map(c => c.name), ...(d.cat && !otherCat ? [d.cat] : [])])], offCat = categories.some(c => c.name === d.cat && !c.active), stock = product?.inventory[store.id]?.stock ?? null;
  const rows = d.colors.length ? d.colors : [null], cols = d.sizes.length ? d.sizes : [''];
  return (
    <>
      <PageHead title={product?.name || 'Agregar producto'} sub={product ? [isListed(product, store.id) ? 'Activo' : 'Archivado', product.inventory[store.id]?.stocks && plural(Object.keys(product.inventory[store.id].stocks!).length, 'variante', 'variantes'), stock === null ? 'Existencias por confirmar' : `${stock} en tienda`].filter(Boolean).join(' · ') : 'Se publica al guardar'}>
        {product && isVisible(product) && <a className="btn" href={routes.product(product)} target="_blank" rel="noopener"><SquareArrowOutUpRight aria-hidden />Ver en la tienda</a>}
        <SaveButtons dirty={dirty} busy={busy || uploading} onDiscard={() => { setDraft(original); setError(''); setOptions(false); setOtherCat(false); }} onSave={save} />
      </PageHead>
      <Failure>{error}</Failure>
      <div className="cols">
        <div>
          <section className="box pad">
            <label className="f">Nombre<input className="in" maxLength={160} value={d.name} onChange={e => patch({ name: e.target.value })} /></label>
            <label className="f">Descripción<textarea className="in" rows={4} maxLength={4000} value={d.description} onChange={e => patch({ description: e.target.value })} /></label>
          </section>
          <section className="box pad">
            <div className="bar"><h2>Fotos</h2><span className="mut">{d.photos.length} de {PHOTOS}</span></div>
            <div className="pics">
              {d.photos.map((src, i) => <figure key={src}><Thumb src={src} label={i ? `Foto ${i + 1}` : 'Foto principal'} /><figcaption><button type="button" disabled={!i} aria-label={`Mover foto ${i + 1} antes`} onClick={() => movePhoto(i, -1)}><ArrowLeft aria-hidden /></button><button type="button" aria-label={`Quitar foto ${i + 1}`} onClick={() => patch({ photos: d.photos.filter((_, k) => k !== i) })}><X aria-hidden /></button><button type="button" disabled={i === d.photos.length - 1} aria-label={`Mover foto ${i + 1} después`} onClick={() => movePhoto(i, 1)}><ArrowRight aria-hidden /></button></figcaption></figure>)}
              {d.photos.length < PHOTOS && <label className="add"><Plus aria-hidden />{uploading ? 'Subiendo…' : 'Agregar'}<input type="file" multiple disabled={uploading} accept="image/jpeg,image/png,image/webp" onChange={e => { upload(e.target.files); e.target.value = ''; }} /></label>}
            </div>
            <p className="mut sm" style={{ marginTop: 12 }}>La primera es la principal. JPG, PNG o WEBP de hasta 4 MB.</p>
          </section>
          <section className="box pad">
            <div className="bar"><h2>{variants ? 'Variantes' : 'Existencias'}</h2><button type="button" className="btn" onClick={() => setOptions(!options)}>{options ? 'Listo' : variants ? 'Editar opciones' : 'Agregar colores y tallas'}</button></div>
            {options && <Options draft={d} onChange={patch} />}
            {variants ? <>
              <div className="sub"><table>
                <thead><tr><th>{d.colors.length && d.sizes.length ? 'Color / Talla' : d.colors.length ? 'Color' : 'Talla'}</th>{cols.map(s => <th key={s}>{s || 'Unidades'}</th>)}<th className="n">Total</th></tr></thead>
                <tbody>{rows.map((c, i) => <tr key={i}>
                  <td>{c ? <span className="pp" style={{ gap: 10 }}><i className="dye" style={{ background: c.hex }} />{c.name}</span> : 'Unidades'}</td>
                  {cols.map(s => { const key = variantKey({ color: c?.name, size: s }), v = d.stocks[key] ?? ''; return <td key={s}><input className={`in${v !== '' && Number(v) <= LOW_VARIANT ? ' low' : ''}`} type="number" min={0} max={999999} aria-label={`Existencias ${c?.name || ''} ${s}`} value={v} onChange={e => patch({ stocks: { ...d.stocks, [key]: e.target.value } })} /></td>; })}
                  <td className="n">{cols.reduce((sum, s) => sum + (Number(d.stocks[variantKey({ color: c?.name, size: s })]) || 0), 0)}</td></tr>)}</tbody>
              </table></div>
              <p className="mut sm" style={{ marginTop: 12 }}>En rojo, {LOW_VARIANT} unidades o menos. Vacío es por confirmar.</p>
            </> : <label className="f">Unidades en tienda<input className="in" type="number" min={0} max={999999} placeholder="Por confirmar" value={d.stock} onChange={e => patch({ stock: e.target.value })} /></label>}
          </section>
          <section className="box pad">
            <h2>Precio</h2>
            <div className="two"><label className="f">Precio por unidad<MoneyInput value={d.price} onChange={e => patch({ price: e.target.value })} /></label><label className="f">Nombre del precio por cantidad<select className="in" value={d.priceLabel} onChange={e => patch({ priceLabel: e.target.value as PriceLabel })}><option value="mayorista">Precio mayorista</option><option value="emprendedor">Precio emprendedor</option></select></label></div>
            {d.tiers.length > 0 && <div className="sub"><table>
              <thead><tr><th>Desde (unidades)</th><th>Precio por unidad</th><th>Descuento</th><th><span className="sr">Quitar</span></th></tr></thead>
              <tbody>{d.tiers.map((t, i) => { const set = (next: Partial<typeof t>) => patch({ tiers: d.tiers.map((x, k) => (k === i ? { ...x, ...next } : x)) }), off = Math.round((1 - Number(t.price) / Number(d.price)) * 100); return <tr key={i}>
                <td><input className="in" type="number" min={2} aria-label={`Desde, fila ${i + 1}`} value={t.min} onChange={e => set({ min: e.target.value })} /></td><td><MoneyInput aria-label={`Precio, fila ${i + 1}`} value={t.price} onChange={e => set({ price: e.target.value })} /></td>
                <td>{t.price && Number.isFinite(off) ? `${off} %` : '—'}</td><td className="n"><button type="button" className="link" aria-label={`Quitar precio por cantidad ${i + 1}`} onClick={() => patch({ tiers: d.tiers.filter((_, k) => k !== i) })}>Quitar</button></td></tr>; })}</tbody>
            </table></div>}
            <button type="button" className="btn" style={{ marginTop: 14 }} disabled={d.tiers.length >= 30} onClick={() => patch({ tiers: [...d.tiers, { min: '', price: '' }] })}><Plus aria-hidden />Agregar precio por cantidad</button>
          </section>
          <Pairs title="Ficha técnica" hint="Un dato por fila, por ejemplo: Contenido neto y 5 L." labels={['Dato', 'Valor']} limits={[60, 200]} max={30} rows={d.specs} onChange={specs => patch({ specs })} />
          <Pairs title="Preguntas de este producto" hint="Salen antes de las preguntas generales de la tienda." labels={['Pregunta', 'Respuesta']} limits={[200, 1000]} max={20} rows={d.faq} onChange={faq => patch({ faq })} />
        </div>
        <div>
          <section className="box pad"><label className="f">Estado<select className="in" value={d.active ? '1' : '0'} onChange={e => patch({ active: e.target.value === '1' })}><option value="1">Activo</option><option value="0">Archivado</option></select><small>{!d.active ? 'No se ve en la tienda.' : offCat ? 'No se ve: su categoría está inhabilitada.' : 'Se ve en la tienda.'}</small></label></section>
          <section className="box pad">
            <label className="f">Categoría<select className="in" value={otherCat ? OTHER : d.cat} onChange={e => { const other = e.target.value === OTHER; setOtherCat(other); patch({ cat: other ? '' : e.target.value }); }}><option value="" disabled>Elige una categoría</option>{cats.map(c => <option key={c} value={c}>{c}{categories.some(x => x.name === c && !x.active) ? ' (inhabilitada)' : ''}</option>)}<option value={OTHER}>Otra categoría…</option></select>{otherCat && <input className="in" autoFocus maxLength={80} placeholder="Nombre de la categoría" aria-label="Nombre de la categoría" value={d.cat} onChange={e => patch({ cat: e.target.value })} />}</label>
            <label className="f">Código<input className="in" maxLength={60} value={d.sku} onChange={e => patch({ sku: e.target.value })} /></label>
          </section>
          <section className="box pad"><label className="f">Compra mínima<input className="in" type="number" min={1} max={999999} placeholder="1" value={d.minQty} onChange={e => patch({ minQty: e.target.value })} /></label>
            <label className="chk"><input className="ck" type="checkbox" checked={d.mix} onChange={e => patch({ mix: e.target.checked })} /><span>Sumar con su categoría<br /><span className="mut sm">Otros productos de la categoría cuentan para el precio por cantidad.</span></span></label></section>
        </div>
      </div>
    </>
  );
}

/** Colores y tallas. Al renombrar un color conserva sus existencias. */
function Options({ draft: d, onChange }: { draft: Draft; onChange: (next: Partial<Draft>) => void }) {
  const [sizes, setSizes] = useState(d.sizes.join(', '));
  useEffect(() => { setSizes(d.sizes.join(', ')); }, [d.sizes]);
  // Al pasar de "sin colores" a tener uno (o al revés) las existencias se guardan bajo otra clave: se trasladan al primero.
  const setColors = (colors: Color[]) => {
    const stocks = { ...d.stocks }, was = d.colors[0]?.name || '', is = colors[0]?.name || '';
    if (!d.colors.length !== !colors.length) for (const s of d.sizes.length ? d.sizes : ['']) if (stocks[`${was}|${s}`] !== undefined) stocks[`${is}|${s}`] = stocks[`${was}|${s}`];
    onChange({ colors, stocks });
  };
  const rename = (i: number, name: string) => {
    const old = d.colors[i].name, next = name.trim();
    if (next === old) return true;
    if (!next || /[|:]/.test(next) || d.colors.some((c, k) => k !== i && c.name.toLowerCase() === next.toLowerCase())) { toast('Escribe un color distinto, sin | ni :.'); return false; }
    const stocks = Object.fromEntries(Object.entries(d.stocks).map(([k, v]) => [k.startsWith(old + '|') ? next + k.slice(old.length) : k, v]));
    onChange({ colors: d.colors.map((c, k) => (k === i ? { ...c, name: next } : c)), stocks });
    return true;
  };
  const add = () => { let n = d.colors.length + 1; while (d.colors.some(c => c.name === `Color ${n}`)) n++; setColors([...d.colors, { name: `Color ${n}`, hex: '#888888' }]); };
  return (
    <div style={{ marginBottom: 20 }}>
      <p style={{ marginBottom: 8, fontWeight: 500 }}>Colores</p>
      {d.colors.map((c, i) => <div key={c.name} className="opt"><input type="color" aria-label={`Tono de ${c.name}`} value={c.hex} onChange={e => onChange({ colors: d.colors.map((x, k) => (k === i ? { ...x, hex: e.target.value } : x)) })} /><input className="in" maxLength={40} aria-label={`Color ${i + 1}`} defaultValue={c.name} onBlur={e => { if (!rename(i, e.target.value)) e.target.value = c.name; }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} /><button type="button" className="link" aria-label={`Quitar color ${c.name}`} onClick={() => setColors(d.colors.filter((_, k) => k !== i))}>Quitar</button></div>)}
      <button type="button" className="btn" disabled={d.colors.length >= 12} onClick={add}><Plus aria-hidden />Agregar color</button>
      <label className="f gt">Tallas, separadas por comas<input className="in" placeholder="S, M, L, XL" value={sizes} onChange={e => setSizes(e.target.value)} onBlur={() => { const next = [...new Set(sizes.split(',').map(s => s.trim()).filter(Boolean))]; if (next.join() !== d.sizes.join()) onChange({ sizes: next }); }} /></label>
    </div>
  );
}
