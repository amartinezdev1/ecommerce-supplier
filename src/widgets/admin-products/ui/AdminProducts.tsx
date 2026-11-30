'use client';
import { useState } from 'react';
import { useAdmin } from '@/entities/admin';
import { ProductEditor } from '@/features/edit-product';
import { toast } from '@/shared/model/toast';

const PAGE = 30;

/** Lista de artículos con búsqueda, paginación y editor. */
export function AdminProducts() {
  const { data, reload } = useAdmin();
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const list = data.products.filter(p => `${p.sku} ${p.name}`.toLowerCase().includes(query.toLowerCase()));
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const search = () => { setQuery(draft); setPage(0); };
  return (
    <>
      <div className="rpm-row">
        <label className="rpm-grow">Buscar por nombre o código<input value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') search(); }} /></label>
        <button className="rpm-btn" onClick={search}>Buscar</button>
        <button className="rpm-btn" onClick={() => setEditing('new')}>Nuevo artículo</button>
        <button className="rpm-text-btn" onClick={() => reload().catch(e => toast(e.message))}>Actualizar</button>
      </div>
      <p>{list.length} artículos · Los cambios se comparten entre equipos.</p>
      <div className="rpm-table-wrap">
        <table className="rpm-table">
          <thead><tr><th>Código</th><th>Artículo</th><th>Categoría</th><th>Estado</th><th /></tr></thead>
          <tbody>
            {list.slice(page * PAGE, page * PAGE + PAGE).map(p => (
              <tr key={p.id}><td>{p.sku}</td><td>{p.name}</td><td>{p.cat}</td><td>{p.active ? 'Activo' : 'Archivado'}</td>
                <td><button className="rpm-text-btn" onClick={() => setEditing(p.id)}>Editar</button></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rpm-pagination">
        <button disabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</button>
        <span>{page + 1} / {pages}</span>
        <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Siguiente</button>
      </div>
      {editing !== null && <ProductEditor key={String(editing)} id={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
