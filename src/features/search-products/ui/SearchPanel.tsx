'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { routes } from '@/shared/config/routes';

/** Búsqueda de productos del encabezado. */
export function SearchPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  const submit = () => { onClose(); router.push(routes.search(q.trim().slice(0, 80))); };
  return (
    <section className="r5-search-panel r5-container" id="r5-search-panel" aria-label="Búsqueda de productos" hidden={!open}>
      <div className="r5-search" role="search">
        <Search size={16} aria-hidden />
        <input ref={input} id="r5-search-input" type="search" aria-label="Buscar productos" placeholder="Busca un producto o una marca"
          value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } if (e.key === 'Escape') onClose(); }} />
        <button onClick={submit}>Buscar</button>
      </div>
      <button className="r5-search-close" aria-label="Cerrar búsqueda" onClick={onClose}><X size={16} aria-hidden /></button>
    </section>
  );
}
