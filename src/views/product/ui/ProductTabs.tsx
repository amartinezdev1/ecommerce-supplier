'use client';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export type ProductTab = { id: string; label: string; content: ReactNode };

/**
 * Pestañas de información del producto. Al elegir una, su contenido entra deslizándose de lado
 * (en móvil también se puede deslizar con el dedo). Solo la pestaña activa ocupa altura.
 */
export function ProductTabs({ tabs }: { tabs: ProductTab[] }) {
  const [index, setIndex] = useState(0);
  // Pestaña que sale mientras dura la animación: se mantiene visible hasta que termina el deslizamiento.
  const [leaving, setLeaving] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const ids = tabs.map(t => t.id).join();

  const select = (next: number, focus = false) => {
    if (next < 0 || next >= tabs.length || next === index) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setLeaving(reduce ? null : index);
    setIndex(next);
    if (focus) document.getElementById(`rpm-tab-${tabs[next].id}`)?.focus();
    // Si la lista de pestañas quedó fija arriba, vuelve al inicio del contenido nuevo.
    const top = root.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) root.current?.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' });
  };

  // Abre la pestaña indicada en la dirección, por ejemplo #opiniones al volver de iniciar sesión.
  useEffect(() => {
    const open = () => {
      const i = ids.split(',').indexOf(location.hash.slice(1));
      if (i >= 0) { setLeaving(null); setIndex(i); root.current?.scrollIntoView({ block: 'start' }); }
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, [ids]);

  // En móvil la fila de pestañas se desplaza para que la pestaña activa siempre quede a la vista.
  useEffect(() => {
    const list = root.current?.querySelector<HTMLElement>('.rpm-detail-tablist');
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !tab) return;
    const left = tab.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft, right = left + tab.offsetWidth;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (left < list.scrollLeft || right > list.scrollLeft + list.clientWidth) list.scrollTo({ left: Math.max(0, left - 16), behavior: reduce ? 'instant' : 'smooth' });
  }, [index]);

  const onKeyDown = (e: KeyboardEvent) => {
    const last = tabs.length - 1;
    const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(next, true);
  };

  return (
    <div ref={root} className="rpm-detail-tabs">
      <div className="rpm-detail-tablist" role="tablist" aria-label="Información del producto" onKeyDown={onKeyDown}>
        {tabs.map((t, i) => (
          <button key={t.id} type="button" role="tab" id={`rpm-tab-${t.id}`} aria-selected={i === index} aria-controls={`rpm-panel-${t.id}`} tabIndex={i === index ? 0 : -1} onClick={() => select(i)}>
            {t.label}
          </button>
        ))}
      </div>
      <div
        className="rpm-detail-slider"
        // Deslizar dentro de un carrusel (productos relacionados) mueve el carrusel, no cambia de pestaña.
        onTouchStart={e => { touch.current = (e.target as Element).closest('.r7-row-scroller') ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={e => {
          const start = touch.current; touch.current = null;
          if (!start) return;
          const dx = e.changedTouches[0].clientX - start.x, dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) select(index + (dx < 0 ? 1 : -1));
        }}
      >
        <div className="rpm-detail-track" style={{ transform: `translateX(-${index * 100}%)` }} onTransitionEnd={e => { if (e.target === e.currentTarget) setLeaving(null); }}>
          {tabs.map((t, i) => (
            <div key={t.id} role="tabpanel" id={`rpm-panel-${t.id}`} aria-labelledby={`rpm-tab-${t.id}`} inert={i !== index}
              className={`rpm-detail-panel${i !== index && i !== leaving ? ' is-collapsed' : ''}`}>
              {t.content}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
