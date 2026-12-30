'use client';
import { useState } from 'react';
import { useAdmin } from '@/entities/admin';
import { api, downloadBlob } from '@/shared/api';
import { moneyCents } from '@/shared/lib/format';
import { toast } from '@/shared/model/toast';
import { Failure, PageHead, plural } from '@/shared/ui/panel';
import { readWorkbook, type Workbook } from '../lib/readWorkbook';
import { buildRows, columns, guessMapping, type ImportRow, type Mapping } from '../model/importRows';

/** Importar artículos desde Excel o CSV: relacionar columnas, revisar y confirmar. */
export function ImportPanel() {
  const { data, store, reload } = useAdmin();
  const branch = store.id;
  const [book, setBook] = useState<Workbook | null>(null);
  const [sheet, setSheet] = useState(0);
  const [map, setMap] = useState<Mapping>({});
  const [preview, setPreview] = useState<{ result: ImportRow[]; errors: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const headers = book?.sheets[sheet]?.rows[0] || [];

  const open = async (file?: File) => {
    if (!file) return;
    try { const b = await readWorkbook(file); setBook(b); setSheet(0); setMap(guessMapping(b.sheets[0]?.rows[0] || [])); setPreview(null); }
    catch (e) { toast((e as Error).message); }
  };
  const review = () => {
    try { setPreview(buildRows(book!, sheet, map, branch, data.products, data.config.branches)); }
    catch (e) { toast((e as Error).message); }
  };
  const commit = async () => {
    if (!preview?.result.length) return;
    setBusy(true);
    try {
      const rows = preview.result.map(r => ({ ...r }));
      for (const p of rows) {
        if (p._image) p.photo = (await api<{ url: string }>('admin/upload', undefined, { method: 'POST', body: p._image.bytes, headers: { 'Content-Type': p._image.type } })).url;
        delete p._image;
      }
      const r = await api<{ count: number }>('admin/import', { products: rows });
      setPreview(null); setBook(null); await reload(); toast(`${r.count} artículos importados.`);
    } catch (e) { toast((e as Error).message); }
    finally { setBusy(false); }
  };
  const template = () => downloadBlob(new Blob(['﻿Código,Nombre,Categoría,Precio,Existencias,Color,Talla,Descripción,Foto\r\nRPM-001,Artículo de ejemplo,Hogar,10.00,20,,,Descripción del artículo,\r\nRPM-002,Camiseta de ejemplo,Ropa y boutique,8.00,12,Negro,M,Una fila por cada color y talla,\r\nRPM-002,Camiseta de ejemplo,Ropa y boutique,8.00,6,Negro,L,Una fila por cada color y talla,\r\n'], { type: 'text/csv;charset=utf-8' }), 'RPM-plantilla.csv');

  const picker = (label: string, value: string | number, options: [string | number, string][], change: (value: string) => void) => <label key={label} className="f">{label}<select className="in" value={value} onChange={e => change(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
  return (
    <>
      <PageHead title="Importar Excel" sub="Crea o actualiza productos desde un archivo .xlsx o .csv"><button type="button" className="btn" onClick={template}>Descargar plantilla</button></PageHead>
      <section className="box pad">
        <label className="drop"><b>{book ? 'Elegir otro archivo' : 'Elegir archivo'}</b><span className="mut">Hasta 500 filas y 5 MB</span><input type="file" accept=".xlsx,.csv" disabled={busy} onChange={e => open(e.target.files?.[0])} /></label>
        {book && <>
          <h2 className="gt" style={{ marginBottom: 0 }}>Relaciona las columnas</h2>
          <div className="map">
            {book.sheets.length > 1 && picker('Hoja', sheet, book.sheets.map((s, i) => [i, s.name]), v => { const i = Number(v); setSheet(i); setMap(guessMapping(book.sheets[i].rows[0] || [])); setPreview(null); })}
            {columns.map(([key, label]) => picker(label, map[key] ?? '', [['', 'No importar'], ...headers.map((h, i): [string, string] => [String(i), h || `Columna ${i + 1}`])], v => { setMap(m => ({ ...m, [key]: v })); setPreview(null); }))}
          </div>
          <p className="mut" style={{ marginBottom: 18 }}>Las existencias vacías quedan por confirmar. Los códigos que ya existen se actualizan. Si relacionas el precio al por mayor, reemplaza los precios por cantidad; con la celda vacía se conservan. Para colores y tallas usa una fila por combinación, con el mismo código, nombre y precio. Las fotos incrustadas se detectan por fila.</p>
          <button type="button" className="btn main" disabled={busy} onClick={review}>Revisar importación</button>
        </>}
      </section>
      <div aria-live="polite">{preview && <>
        <div className="head" style={{ position: 'static' }}><div><h2>{plural(preview.result.length, 'producto listo', 'productos listos')}</h2><p>{preview.errors.length ? `${plural(preview.errors.length, 'error', 'errores')} por corregir en el archivo` : 'Revisa y confirma para guardarlos'}</p></div><button type="button" className="btn main" disabled={busy || !!preview.errors.length || !preview.result.length} onClick={commit}>{busy ? 'Importando…' : 'Confirmar importación'}</button></div>
        {preview.errors.map(e => <Failure key={e}>{e}</Failure>)}
        {preview.result.length > 0 && <div className="box"><table>
          <thead><tr><th>Código</th><th>Nombre</th><th className="n">Por unidad</th><th>Por cantidad</th><th>Acción</th></tr></thead>
          <tbody>{preview.result.slice(0, 50).map(p => <tr key={p.sku}><td>{p.sku}</td><td>{p.name}{p.inventory[branch].stocks && <small>{plural(Object.keys(p.inventory[branch].stocks!).length, 'variante', 'variantes')}</small>}</td><td className="n">{moneyCents(p.inventory[branch].priceCents)}</td><td>{p.inventory[branch].tiers.map(t => `${moneyCents(t.priceCents)} desde ${t.min}`).join(' · ') || <span className="mut">—</span>}</td><td>{p.id ? 'Actualizar' : 'Crear'}</td></tr>)}</tbody>
        </table></div>}
        {preview.result.length > 50 && <p className="mut">Vista previa de las primeras 50 filas.</p>}
      </>}</div>
    </>
  );
}
