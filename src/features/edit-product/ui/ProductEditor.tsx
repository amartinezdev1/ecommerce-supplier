'use client';
import { useState, type FormEvent } from 'react';
import { useAdmin } from '@/entities/admin';
import { categories } from '@/entities/category';
import { choicesOf, hasVariants, variantKey, variantLabel, type Color, type Product } from '@/entities/product';
import { api } from '@/shared/api';
import { toCents } from '@/shared/lib/cents';
import { toast } from '@/shared/model/toast';
import { Dialog, Field, PairsEditor, Photo, Select } from '@/shared/ui';

type TierRow = { min: string; price: string };
type BranchForm = { enabled: boolean; price: string; stock: string; stocks: Record<string, string>; tiers: TierRow[] };

const emptyRows = (n: number): TierRow[] => Array.from({ length: n }, () => ({ min: '', price: '' }));

/** Crear o editar un artículo: datos, foto y precios/existencias/escalas por sucursal. */
export function ProductEditor({ id, onClose }: { id: number | 'new'; onClose: () => void }) {
  const { data, reload } = useAdmin();
  const branches = data.config.branches;
  const original: Product = id === 'new'
    ? { id: 0, sku: '', name: '', cat: '', description: '', photo: 'p1', active: true, inventory: Object.fromEntries(branches.map(b => [b.id, { priceCents: 0, stock: null, enabled: false, tiers: [] }])) }
    : structuredClone(data.products.find(p => p.id === id)!);
  const [photo, setPhoto] = useState(original.photo);
  const [photos, setPhotos] = useState<string[]>(original.photos || []);
  const [uploadStatus, setUploadStatus] = useState('JPG, PNG o WEBP · Hasta 4 MB');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [specs, setSpecs] = useState(() => (original.specs || []).map(s => ({ a: s.label, b: s.value })));
  const [faq, setFaq] = useState(() => (original.faq || []).map(f => ({ a: f.q, b: f.a })));
  const [colors, setColors] = useState<Color[]>(original.colors || []);
  const [sizeText, setSizeText] = useState((original.sizes || []).join(', '));
  const sizes = [...new Set(sizeText.split(',').map(x => x.trim()).filter(Boolean))];
  const options: Pick<Product, 'colors' | 'sizes'> = { colors: colors.map(c => ({ ...c, name: c.name.trim() })).filter(c => c.name), sizes };
  const variants = hasVariants(options as Product);
  const [inv, setInv] = useState<Record<string, BranchForm>>(() => Object.fromEntries(branches.map(b => {
    const v = original.inventory[b.id] || { priceCents: 0, stock: null, enabled: false, tiers: [] };
    const tiers = v.tiers.map(t => ({ min: String(t.min), price: (t.priceCents / 100).toFixed(2) }));
    return [b.id, { enabled: v.enabled, price: (v.priceCents / 100).toFixed(2), stock: v.stock === null ? '' : String(v.stock), stocks: Object.fromEntries(Object.entries(v.stocks || {}).map(([k, n]) => [k, n === null ? '' : String(n)])), tiers: [...tiers, ...emptyRows(Math.max(1, 4 - tiers.length))] }];
  })));
  const patch = (b: string, next: Partial<BranchForm>) => setInv(s => ({ ...s, [b]: { ...s[b], ...next } }));
  const patchTier = (b: string, i: number, next: Partial<TierRow>) => setInv(s => ({ ...s, [b]: { ...s[b], tiers: s[b].tiers.map((t, k) => (k === i ? { ...t, ...next } : t)) } }));

  const send = (file: File) => api<{ url: string }>('admin/upload', undefined, { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
  const upload = async (file?: File) => {
    if (!file) return;
    try {
      const r = await send(file);
      setPhoto(r.url); setUploadStatus('Fotografía cargada. Guarda el artículo para aplicarla.');
    } catch (e) { toast((e as Error).message); }
  };
  const uploadMore = async (files: FileList | null) => {
    const list = Array.from(files || []).slice(0, 8 - photos.length);
    if (!list.length) { if (files?.length) toast('Máximo 8 fotos adicionales.'); return; }
    for (const file of list) {
      try { const r = await send(file); setPhotos(x => [...x, r.url].slice(0, 8)); }
      catch (e) { toast((e as Error).message); break; }
    }
  };
  const movePhoto = (i: number, d: number) => setPhotos(x => { const n = [...x], j = i + d; if (j < 0 || j >= n.length) return x; [n[i], n[j]] = [n[j], n[i]]; return n; });

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), v = (n: string) => String(f.get(n) || '');
    setBusy(true); setStatus('Guardando…');
    try {
      const p: Product = {
        ...original, photo, photos, minQty: v('minQty') ? Number(v('minQty')) : undefined, mixCategory: f.has('mixCategory'), sku: v('sku').trim(), name: v('name').trim(), cat: v('cat').trim(), description: v('description'),
        specs: specs.map(r => ({ label: r.a, value: r.b })), faq: faq.map(r => ({ q: r.a, a: r.b })),
        colors: options.colors, sizes: options.sizes,
        active: f.has('active'), priceLabel: v('priceLabel') === 'emprendedor' ? 'emprendedor' : 'mayorista',
        inventory: Object.fromEntries(branches.map(b => {
          const x = inv[b.id];
          const tiers = x.tiers.flatMap(t => {
            if (t.min === '' && t.price === '') return [];
            if (!t.min || t.price === '') throw new Error('Completa cantidad y precio de cada escala.');
            return [{ min: Number(t.min), priceCents: toCents(t.price) }];
          });
          const count = (n?: string) => (n === undefined || n === '' ? null : Number(n));
          return [b.id, { enabled: x.enabled, priceCents: toCents(x.price), stock: count(x.stock), tiers, ...(variants ? { stocks: Object.fromEntries(choicesOf(options as Product).map(c => [variantKey(c), count(x.stocks[variantKey(c)])])) } : {}) }];
        })),
      };
      if (id === 'new') delete (p as Partial<Product>).id;
      await api('admin/product', { product: p, version: original.version });
      onClose(); await reload(); toast('Artículo guardado.');
    } catch (err) { setStatus((err as Error).message); toast((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <Dialog title={id === 'new' ? 'Nuevo artículo' : original.name} subtitle="Precios y existencias por sucursal" onClose={onClose}>
      <form id="rpm-product-form" className="rpm-form" onSubmit={submit}>
        <div className="rpm-form-grid">
          <Field label="Código" name="sku" defaultValue={original.sku} required maxLength={60} />
          <Field label="Nombre" name="name" defaultValue={original.name} required maxLength={160} />
          <Field label="Categoría" name="cat" defaultValue={original.cat} required maxLength={80} list="rpm-category-list" />
          <datalist id="rpm-category-list">{categories.map(c => <option key={c} value={c} />)}</datalist>
          <label className="rpm-check"><input name="active" type="checkbox" defaultChecked={original.active} />Visible en el catálogo</label>
        </div>
        <Select label="Nombre del precio por cantidad" name="priceLabel" defaultValue={original.priceLabel || 'mayorista'}
          options={[['mayorista', 'Precio mayorista'], ['emprendedor', 'Precio emprendedor · Ideal para emprendedores']]} />
        <label>Descripción<textarea name="description" maxLength={4000} defaultValue={original.description || ''} /></label>
        <PairsEditor title="Ficha técnica" hint="Un dato por fila, por ejemplo: Contenido neto · 5 L. El código y la categoría se muestran siempre." labels={['Dato', 'Valor']} limits={[60, 200]} max={30} rows={specs} onChange={setSpecs} addLabel="Agregar dato" />
        <PairsEditor title="Preguntas de este producto" hint="Se muestran antes de las preguntas generales de la tienda." labels={['Pregunta', 'Respuesta']} limits={[200, 1000]} max={20} rows={faq} onChange={setFaq} addLabel="Agregar pregunta" long />
        <label>Fotografía<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => upload(e.target.files?.[0])} /></label>
        <p className="rpm-muted">{uploadStatus}</p>
        <Photo src={photo} label={original.name} className="rpm-admin-photo" />
        <fieldset className="rpm-admin-photos">
          <legend>Fotos adicionales ({photos.length} de 8)</legend>
          <p className="rpm-muted">Se muestran después de la principal, en este orden.</p>
          {photos.length > 0 && <ol>
            {photos.map((src, i) => (
              <li key={src + i}>
                <Photo src={src} label={`Foto adicional ${i + 1}`} className="rpm-admin-photo-thumb" />
                <div>
                  <button type="button" className="rpm-text-btn" disabled={i === 0} onClick={() => movePhoto(i, -1)} aria-label={`Mover foto ${i + 1} antes`}>Antes</button>
                  <button type="button" className="rpm-text-btn" disabled={i === photos.length - 1} onClick={() => movePhoto(i, 1)} aria-label={`Mover foto ${i + 1} después`}>Después</button>
                  <button type="button" className="rpm-text-btn" onClick={() => setPhotos(x => x.filter((_, k) => k !== i))} aria-label={`Quitar foto ${i + 1}`}>Quitar</button>
                </div>
              </li>
            ))}
          </ol>}
          {photos.length < 8 && <label>Agregar fotos<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e => { uploadMore(e.target.files); e.target.value = ''; }} /></label>}
        </fieldset>
        <div className="rpm-form-grid">
          <Field label="Compra mínima (unidades)" name="minQty" type="number" min={1} max={999999} step={1} defaultValue={original.minQty ? String(original.minQty) : ''} placeholder="1" />
          <label className="rpm-check"><input name="mixCategory" type="checkbox" defaultChecked={original.mixCategory !== false} />Suma unidades con su categoría para alcanzar los escalones</label>
        </div>
        <p className="rpm-muted">Con la casilla activa, las unidades de otros productos de la misma categoría en la selección cuentan para el escalón de precio de este producto. Desactívala para productos que no deban mezclarse (por ejemplo, de margen bajo).</p>
        <fieldset className="rpm-admin-options">
          <legend>Colores y tallas</legend>
          <p className="rpm-muted">Opcional. El precio es el mismo para todos; las existencias se llevan por cada combinación. Si cambias el nombre de un color o una talla, vuelve a escribir sus existencias.</p>
          {colors.map((c, i) => (
            <div key={i} className="rpm-row">
              <Field label={`Color ${i + 1}`} value={c.name} maxLength={40} required onChange={e => setColors(x => x.map((y, k) => (k === i ? { ...y, name: e.target.value } : y)))} />
              <label>Tono<input type="color" value={c.hex} onChange={e => setColors(x => x.map((y, k) => (k === i ? { ...y, hex: e.target.value } : y)))} /></label>
              <button type="button" className="rpm-text-btn" onClick={() => setColors(x => x.filter((_, k) => k !== i))} aria-label={`Quitar color ${c.name || i + 1}`}>Quitar</button>
            </div>
          ))}
          {colors.length < 12 && <button type="button" className="rpm-text-btn" onClick={() => setColors(x => [...x, { name: '', hex: '#888888' }])}>Agregar color</button>}
          <Field label="Tallas, separadas por comas" value={sizeText} onChange={e => setSizeText(e.target.value)} placeholder="S, M, L, XL" />
        </fieldset>
        <div className="rpm-inventory-grid">
          {branches.map(b => {
            const x = inv[b.id];
            return (
              <fieldset key={b.id}>
                <legend>{b.name}</legend>
                <label className="rpm-check"><input type="checkbox" checked={x.enabled} onChange={e => patch(b.id, { enabled: e.target.checked })} />Disponible en esta sucursal</label>
                <Field label="Precio por unidad ($)" type="number" min={0} step={0.01} required value={x.price} onChange={e => patch(b.id, { price: e.target.value })} />
                {variants ? (
                  <div className="rpm-admin-stocks">
                    <h4>Existencias por combinación</h4>
                    <p className="rpm-muted">Vacío = por confirmar. 0 = agotado.</p>
                    {choicesOf(options as Product).map(c => { const key = variantKey(c); return <Field key={key} label={variantLabel(key)} type="number" min={0} max={999999} step={1} value={x.stocks[key] ?? ''} onChange={e => patch(b.id, { stocks: { ...x.stocks, [key]: e.target.value } })} />; })}
                  </div>
                ) : <Field label="Existencias (vacío = por confirmar)" type="number" min={0} step={1} value={x.stock} onChange={e => patch(b.id, { stock: e.target.value })} />}
                <h4>Precios por cantidad</h4>
                <p className="rpm-muted">Deja las filas vacías si no hay escalas definidas.</p>
                <div className="rpm-tiers">
                  {x.tiers.map((t, i) => (
                    <div key={i} className="rpm-row">
                      <Field label="Desde (unidades)" type="number" min={2} step={1} value={t.min} onChange={e => patchTier(b.id, i, { min: e.target.value })} />
                      <Field label="Precio ($)" type="number" min={0} step={0.01} value={t.price} onChange={e => patchTier(b.id, i, { price: e.target.value })} />
                    </div>
                  ))}
                </div>
                <button type="button" className="rpm-text-btn" onClick={() => (x.tiers.length >= 30 ? toast('Máximo 30 escalas.') : patch(b.id, { tiers: [...x.tiers, ...emptyRows(1)] }))}>Agregar escala</button>
              </fieldset>
            );
          })}
        </div>
        <p className="rpm-form-status" role="status">{status}</p>
        <button className="rpm-btn" type="submit" disabled={busy}>Guardar artículo</button>
      </form>
    </Dialog>
  );
}
