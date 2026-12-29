'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react';
import { photosOf, type Product } from '@/entities/product';
import { Photo } from '@/shared/ui';

/**
 * Fotos del producto. Se deslizan de lado (con el dedo en móvil), con flechas y miniaturas.
 * "Ampliar" abre la foto a pantalla completa.
 */
export function ProductGallery({ product: p }: { product: Product }) {
  const photos = photosOf(p);
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const many = photos.length > 1;

  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: i * el.clientWidth, behavior: reduce ? 'instant' : 'smooth' });
    setIndex(i);
  };
  const onScroll = () => {
    const el = track.current;
    if (el) setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  };
  // Al cerrar la ampliación, la galería queda en la última foto vista.
  const closeZoom = (last: number) => { setZoom(false); goTo(last); };

  return (
    <div className="rpm-detail-gallery">
      <div className="rpm-detail-visual">
        <div ref={track} className="rpm-gallery-track" onScroll={onScroll} aria-roledescription="carrusel" aria-label={`Fotos de ${p.name}`}>
          {photos.map((src, i) => (
            <div key={i} className="rpm-gallery-slide" aria-roledescription="foto" aria-label={`${i + 1} de ${photos.length}`} inert={i !== index}>
              <Photo src={src} label={many ? `${p.name}, foto ${i + 1} de ${photos.length}` : p.name} className="rpm-detail-image" />
            </div>
          ))}
        </div>
        {many && <>
          <button type="button" className="rpm-gallery-arrow is-prev" aria-label="Foto anterior" disabled={index === 0} onClick={() => goTo(index - 1)}><ChevronLeft aria-hidden /></button>
          <button type="button" className="rpm-gallery-arrow is-next" aria-label="Foto siguiente" disabled={index === photos.length - 1} onClick={() => goTo(index + 1)}><ChevronRight aria-hidden /></button>
        </>}
        {many && <span className="rpm-gallery-count" aria-hidden>{index + 1} de {photos.length}</span>}
        <button type="button" className="rpm-gallery-zoom" onClick={() => setZoom(true)}><ZoomIn size={16} aria-hidden />Ampliar</button>
      </div>
      {many && <>
        <div className="rpm-gallery-thumbs" role="group" aria-label="Elegir foto">
          {photos.map((src, i) => (
            <button key={i} type="button" aria-label={`Ver foto ${i + 1} de ${photos.length}`} aria-current={i === index ? 'true' : undefined} onClick={() => goTo(i)}>
              <Photo src={src} label="" />
            </button>
          ))}
        </div>
      </>}
      {zoom && <Lightbox name={p.name} photos={photos} start={index} onClose={closeZoom} />}
    </div>
  );
}

/** Foto a pantalla completa con anterior / siguiente (flechas del teclado) y Escape para cerrar. */
function Lightbox({ name, photos, start, onClose }: { name: string; photos: string[]; start: number; onClose: (last: number) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(start);
  const last = useRef(start);
  last.current = i;
  const close = useRef(onClose);
  close.current = onClose;
  const many = photos.length > 1;
  const step = (d: number) => setI(n => (n + d + photos.length) % photos.length);

  useEffect(() => {
    const dialog = ref.current!;
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); document.documentElement.style.overflow = overflow; };
  }, []);

  return (
    <dialog ref={ref} className="rpm-lightbox" aria-label={`Fotos de ${name}`}
      onCancel={e => { e.preventDefault(); close.current(last.current); }}
      onKeyDown={e => { if (many && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); } }}>
      <Photo src={photos[i]} label={many ? `${name}, foto ${i + 1} de ${photos.length}` : name} className="rpm-lightbox-image" />
      {many && <>
        <button type="button" className="rpm-lightbox-prev" aria-label="Foto anterior" onClick={() => step(-1)}><ChevronLeft size={22} aria-hidden /></button>
        <button type="button" className="rpm-lightbox-next" aria-label="Foto siguiente" onClick={() => step(1)}><ChevronRight size={22} aria-hidden /></button>
        <p className="rpm-lightbox-count" aria-live="polite">{i + 1} de {photos.length}</p>
      </>}
      <button type="button" className="rpm-lightbox-close" aria-label="Cerrar" autoFocus onClick={() => close.current(last.current)}><X size={22} aria-hidden /></button>
    </dialog>
  );
}
