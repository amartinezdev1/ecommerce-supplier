'use client';
import { useState } from 'react';
import { useAdmin } from '@/entities/admin';
import { useCatalog } from '@/entities/catalog';
import { api, downloadBlob } from '@/shared/api';
import { moneyCents } from '@/shared/lib/format';
import { toast } from '@/shared/model/toast';
import { Select } from '@/shared/ui';
import { readWorkbook, type Workbook } from '../lib/readWorkbook';
import { buildRows, columns, guessMapping, type ImportRow, type Mapping } from '../model/importRows';

/** Importar artículos desde Excel o CSV: relacionar columnas, revisar y confirmar. */
export function ImportPanel() {
  const { data, reload } = useAdmin();
  const { branchId } = useCatalog();
  const [book, setBook] = useState<Workbook | null>(null);
  const [sheet, setSheet] = useState(0);
  const [branch, setBranch] = useState(branchId);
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

  return (
    <>
      <h2>Importar artículos desde Excel</h2>
      <p>Sube un archivo .xlsx o .csv, relaciona las columnas y revisa los cambios antes de guardarlos. Hasta 500 filas y 5 MB por archivo.</p>
      <button className="rpm-text-btn" onClick={template}>Descargar plantilla para Excel</button>
      <label className="rpm-upload">Elegir archivo<input type="file" accept=".xlsx,.csv" disabled={!data.initialized} onChange={e => open(e.target.files?.[0])} /></label>
      {book && (
        <div>
          <div className="rpm-form-grid">
            <Select label="Hoja" value={sheet} options={book.sheets.map((s, i) => [i, s.name])} onChange={e => { const i = Number(e.target.value); setSheet(i); setMap(guessMapping(book.sheets[i].rows[0] || [])); setPreview(null); }} />
            <Select label="Sucursal" value={branch} options={data.config.branches.map(b => [b.id, b.name])} onChange={e => { setBranch(e.target.value); setPreview(null); }} />
          </div>
          <div className="rpm-form-grid">
            {columns.map(([key, label]) => (
              <Select key={key} label={label} value={map[key] ?? ''} options={[['', 'No importar'], ...headers.map((h, i): [string, string] => [String(i), h || `Columna ${i + 1}`])]}
                onChange={e => { setMap(m => ({ ...m, [key]: e.target.value })); setPreview(null); }} />
            ))}
          </div>
          <p className="rpm-muted">Las existencias vacías quedan por confirmar. Si relacionas el precio al por mayor, reemplaza las escalas de esa sucursal; si la celda está vacía, se conservan. Los códigos existentes se actualizan solo en la sucursal elegida. Las demás sucursales conservan sus datos. Para colores y tallas usa una fila por combinación, con el mismo código, nombre y precio. Las fotos incrustadas se detectan por fila.</p>
          <button className="rpm-btn" onClick={review}>Revisar importación</button>
        </div>
      )}
      <div aria-live="polite">
        {preview && (
          <>
            <h3>{preview.result.length} artículos listos · {preview.errors.length} errores</h3>
            {preview.errors.map(e => <p key={e} className="rpm-error">{e}</p>)}
            <div className="rpm-table-wrap">
              <table className="rpm-table">
                <thead><tr><th>Código</th><th>Nombre</th><th>Por unidad</th><th>Al por mayor</th><th>Acción</th></tr></thead>
                <tbody>{preview.result.slice(0, 50).map(p => (
                  <tr key={p.sku}><td>{p.sku}</td><td>{p.name}{p.inventory[branch].stocks ? ` · ${Object.keys(p.inventory[branch].stocks!).length} combinaciones` : ''}</td><td>{moneyCents(p.inventory[branch].priceCents)}</td>
                    <td>{p.inventory[branch].tiers.length ? p.inventory[branch].tiers.map(t => `${moneyCents(t.priceCents)} desde ${t.min}`).join(' · ') : '—'}</td>
                    <td>{p.id ? 'Actualizar' : 'Crear'}</td></tr>
                ))}</tbody>
              </table>
            </div>
            {preview.result.length > 50 && <p>Vista previa de las primeras 50 filas.</p>}
            <button className="rpm-btn" disabled={busy || !!preview.errors.length || !preview.result.length} onClick={commit}>Confirmar importación de {preview.result.length} artículos</button>
          </>
        )}
      </div>
    </>
  );
}
