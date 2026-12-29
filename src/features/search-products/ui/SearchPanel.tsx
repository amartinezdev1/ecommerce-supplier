'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, LayoutGrid, Search, X } from 'lucide-react';
import { useCatalog, useListedProducts } from '@/entities/catalog';
import { categoryHref } from '@/entities/category';
import { baseCents, bestSaving, searchProducts } from '@/entities/product';
import { routes } from '@/shared/config/routes';
import { moneyCents, normalize } from '@/shared/lib/format';
import { Photo } from '@/shared/ui';

const MAX_PRODUCTS = 6, MAX_CATEGORIES = 2;

/** Búsqueda de productos del encabezado, con sugerencias mientras se escribe (flechas, Enter y Escape). */
export function SearchPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { branchId } = useCatalog();
  const products = useListedProducts();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  const [show, setShow] = useState(false);
  const [active, setActive] = useState(-1);
  useEffect(() => { if (open) input.current?.focus(); else { setShow(false); setActive(-1); } }, [open]);

  const text = q.trim().slice(0, 80);
  const results = useMemo(() => searchProducts(products, text), [products, text]);
  const cats = useMemo(() => {
    const t = normalize(text);
    return t ? [...new Set(products.map(p => p.cat))].filter(c => normalize(c).split(/\s+/).some(w => w.startsWith(t)) || normalize(c).startsWith(t))
      .sort((a, b) => Number(normalize(b).startsWith(t)) - Number(normalize(a).startsWith(t))).slice(0, MAX_CATEGORIES) : [];
  }, [products, text]);
  const shown = results.slice(0, MAX_PRODUCTS);
  // Mismo orden que en pantalla: categorías, productos y "ver todos".
  const hrefs = [...cats.map(categoryHref), ...shown.map(routes.product), ...(results.length ? [routes.search(text)] : [])];
  const expanded = open && show && !!text;
  useEffect(() => { list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const go = (href: string) => { onClose(); router.push(href); };
  const submit = () => { if (text) go(routes.search(text)); else input.current?.focus(); };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); if (expanded && hrefs[active]) go(hrefs[active]); else submit(); }
    else if (e.key === 'Escape') onClose();
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && text && hrefs.length) {
      e.preventDefault(); setShow(true);
      // -1 es el campo de texto: las flechas recorren la lista y vuelven a él.
      const size = hrefs.length + 1;
      setActive(i => ((i + 1 + (e.key === 'ArrowDown' ? 1 : -1) + size) % size) - 1);
    }
  };
  const option = (i: number) => ({ id: `r5-search-option-${i}`, role: 'option', 'aria-selected': i === active, tabIndex: -1, href: hrefs[i], onClick: onClose, onMouseMove: () => { if (active !== i) setActive(i); } });

  return (
    <section className="r5-search-panel r5-container" id="r5-search-panel" aria-label="Búsqueda de productos" hidden={!open}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setShow(false); }}>
      <div className="r5-search" role="search">
        <Search size={16} aria-hidden />
        <input ref={input} id="r5-search-input" type="search" aria-label="Buscar productos" placeholder="Busca por producto, categoría o código" autoComplete="off" maxLength={80}
          role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls="r5-search-list" aria-activedescendant={expanded && active >= 0 ? `r5-search-option-${active}` : undefined}
          value={q} onFocus={() => setShow(true)} onChange={e => { setQ(e.target.value); setShow(true); setActive(-1); }} onKeyDown={onKeyDown} />
        <button onClick={submit}>Buscar</button>
        {expanded && (
          // Evita que el campo pierda el foco al tocar una sugerencia.
          <div ref={list} className="r5-suggest" onMouseDown={e => e.preventDefault()}>
            <div id="r5-search-list" role="listbox" aria-label="Sugerencias">
              {cats.map((c, i) => <Link key={c} {...option(i)} className="r5-suggest-cat"><LayoutGrid aria-hidden /><span><Mark text={c} query={text} /><small>Categoría</small></span></Link>)}
              {shown.map((p, i) => {
                const saving = bestSaving(p, branchId);
                return (
                  <Link key={p.id} {...option(cats.length + i)}>
                    <Photo src={p.photo} label="" />
                    <span><Mark text={p.name} query={text} /><small>{p.cat}</small></span>
                    <b>{moneyCents(baseCents(p, branchId))}{saving > 0 && <small>Hasta −{saving} %</small>}</b>
                  </Link>
                );
              })}
              {results.length > 0 && <Link {...option(hrefs.length - 1)} className="r5-suggest-all">Ver {results.length === 1 ? 'el resultado' : `los ${results.length} resultados`} de “{text}”<ArrowRight aria-hidden /></Link>}
            </div>
            {!hrefs.length && <p>No encontramos “{text}”. Prueba con otra palabra o <Link href={routes.shop} onClick={onClose}>mira todo el catálogo</Link>.</p>}
          </div>
        )}
        <span className="r5-suggest-status" role="status">{expanded ? `${results.length} ${results.length === 1 ? 'producto' : 'productos'}` : ''}</span>
      </div>
      <button className="r5-search-close" aria-label="Cerrar búsqueda" onClick={onClose}><X size={16} aria-hidden /></button>
    </section>
  );
}

/** Resalta en el texto la primera coincidencia con lo escrito, sin importar acentos ni mayúsculas. */
function Mark({ text, query }: { text: string; query: string }) {
  const plain = [...text].map(c => normalize(c)[0] ?? c).join('');
  const word = normalize(query).split(/\s+/).find(w => plain.includes(w));
  const at = word ? plain.indexOf(word) : -1;
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<mark>{text.slice(at, at + word!.length)}</mark>{text.slice(at + word!.length)}</>;
}
