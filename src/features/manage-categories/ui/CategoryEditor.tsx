'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SquareArrowOutUpRight } from 'lucide-react';
import { useAdmin } from '@/entities/admin';
import { categoryColors, categoryHref, type Category } from '@/entities/category';
import { api } from '@/shared/api';
import { toast } from '@/shared/model/toast';
import { ColorField, Failure, ImageField, PageHead, plural, SaveButtons, useCrumb, useUnsaved } from '@/shared/ui/panel';
import { useCategoryActions } from '../model';

/** Página para crear o editar una categoría. */
export function CategoryEditor({ id }: { id: string }) {
  const { categories } = useAdmin();
  const found = categories.find(c => c.id === id);
  if (id !== 'nueva' && !found) return <><PageHead title="Categoría" /><Failure>Categoría no encontrada.</Failure></>;
  return <Editor key={found ? JSON.stringify(found) : id} category={found || null} />;
}

function Editor({ category }: { category: Category | null }) {
  const { categories, reload } = useAdmin();
  const { countOf, confirmHide, remove, busy: removing } = useCategoryActions();
  const router = useRouter();
  const [original] = useState(() => category || { name: '', note: '', title: '', tile: '', photo: '', color: categoryColors[categories.length % categoryColors.length], active: true });
  const [d, setDraft] = useState(original);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dirty = JSON.stringify(d) !== JSON.stringify(original), products = category ? countOf(category) : 0;
  useCrumb(category?.name || 'Nueva');
  useUnsaved(dirty && !busy);
  const patch = (next: Partial<typeof d>) => setDraft(x => ({ ...x, ...next }));
  const save = async () => {
    if (category?.active && !d.active && !confirmHide(category)) return;
    setBusy(true); setError('');
    try {
      await api('admin/category', { id: category?.id || null, category: d });
      toast('Categoría guardada.');
      if (!category) router.push('/admin/categorias');
      await reload();
    } catch (e) { setError((e as Error).message); window.scrollTo({ top: 0 }); }
    setBusy(false);
  };
  return (
    <>
      <PageHead title={category?.name || 'Agregar categoría'} sub={category ? `${category.active ? 'Activa' : 'Inhabilitada'} · ${plural(products, 'producto', 'productos')}` : 'Se agrega al final de la lista'}>
        {category?.active && <a className="btn" href={categoryHref(category.name)} target="_blank" rel="noopener"><SquareArrowOutUpRight aria-hidden />Ver en la tienda</a>}
        <SaveButtons dirty={dirty} busy={busy} onDiscard={() => { setDraft(original); setError(''); }} onSave={save} />
      </PageHead>
      <Failure>{error}</Failure>
      <div className="cols">
        <div>
          <section className="box pad">
            <label className="f">Nombre<input className="in" maxLength={80} value={d.name} onChange={e => patch({ name: e.target.value })} />{products > 0 && d.name.trim() !== category!.name && <small>Se actualizará en {plural(products, 'producto', 'productos')}. Los enlaces anteriores seguirán funcionando.</small>}</label>
            <label className="f">Frase corta<input className="in" maxLength={120} placeholder="Opcional" value={d.note} onChange={e => patch({ note: e.target.value })} /></label>
          </section>
          <section className="box pad"><h2>Cuadro de Compra por categoría</h2><ImageField label="Foto" value={d.tile} tone={d.color} onChange={tile => patch({ tile })} /><ColorField label="Color de fondo" value={d.color} onChange={color => patch({ color })} /></section>
          <section className="box pad"><h2>Portada y banner</h2><ImageField wide label="Foto grande" hint="Sale en el carrusel de la portada y en el banner de la categoría. Sin foto, no aparece en el carrusel." value={d.photo} onChange={photo => patch({ photo })} /><label className="f">Título en el carrusel<input className="in" maxLength={80} placeholder={d.name || 'Opcional'} value={d.title} onChange={e => patch({ title: e.target.value })} /></label></section>
        </div>
        <div>
          <section className="box pad"><label className="f">Estado<select className="in" value={d.active ? '1' : '0'} onChange={e => patch({ active: e.target.value === '1' })}><option value="1">Activa</option><option value="0">Inhabilitada</option></select><small>{d.active ? 'Se ve en la tienda con sus productos.' : 'No se ve en la tienda, ni sus productos.'}</small></label></section>
          {category && (products ? <p className="mut">Para eliminarla, cambia primero sus productos de categoría.</p> : <button type="button" className="link red" disabled={removing || busy} onClick={async () => { if (await remove(category)) router.push('/admin/categorias'); }}>Eliminar categoría</button>)}
        </div>
      </div>
    </>
  );
}
