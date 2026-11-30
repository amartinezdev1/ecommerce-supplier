'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

type Props = {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  narrow?: boolean;
  /** Panel lateral (cotización y detalle de producto). */
  drawer?: boolean;
  /** Variante de detalle de producto; `eyebrow` muestra la categoría. */
  product?: boolean;
  eyebrow?: string;
  busy?: boolean;
};

/** Ventana modal nativa (<dialog>) con el aspecto de la tienda. */
export function Dialog({ title, subtitle, onClose, children, footer, narrow, drawer, product, eyebrow, busy }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const layer = ref.current!;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    layer.showModal();
    layer.querySelector<HTMLElement>('.r5-dialog')?.focus({ preventScroll: true });
    return () => {
      if (layer.open) layer.close();
      document.documentElement.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`r5-dialog-shade${drawer ? ' rpm-drawer-layer' : ''}${product ? ' rpm-product-layer' : ''}`}
      aria-labelledby="r5-dialog-title"
      aria-busy={busy || undefined}
      onCancel={e => { e.preventDefault(); close.current(); }}
      onClick={e => { if (e.target === e.currentTarget) close.current(); }}
    >
      <section className={`r5-dialog${narrow ? ' narrow' : ''}${drawer ? ' rpm-quote-drawer' : ''}${product ? ' rpm-product-drawer' : ''}`} tabIndex={-1} aria-labelledby="r5-dialog-title">
        <header>
          <div>
            {drawer && <span className="rpm-drawer-eyebrow">{eyebrow ?? (product ? undefined : 'TU PRÓXIMA COMPRA')}</span>}
            <h2 id="r5-dialog-title">{title}</h2>
            {(subtitle || drawer) && <p>{subtitle}</p>}
          </div>
          <button className="r5-close" aria-label="Cerrar" onClick={() => close.current()}><X size={16} aria-hidden /></button>
        </header>
        <div className="rpm-modal-content">{children}</div>
        {footer && <footer className="rpm-drawer-footer">{footer}</footer>}
      </section>
    </dialog>
  );
}
