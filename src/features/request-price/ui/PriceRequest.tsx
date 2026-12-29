'use client';
import { useState, type FormEvent } from 'react';
import { ChevronRight } from 'lucide-react';
import { hasVariants, type Product } from '@/entities/product';
import { api } from '@/shared/api';
import { Dialog, Field } from '@/shared/ui';

/** Enlace "Pide un precio especial" del producto: abre una solicitud corta que llega a administración. */
export function PriceRequest({ product: p }: { product: Product }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const show = () => { setError(''); setSentTo(''); setOpen(true); };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), v = (n: string) => String(f.get(n) || '').trim();
    setBusy(true); setError('');
    try {
      await api(`products/${p.id}/price-request`, {
        qty: Number(v('qty')), targetCents: v('target') ? Math.round(Number(v('target')) * 100) : null, details: v('details'), contact: v('contact'),
      });
      setSentTo(v('contact'));
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <>
      <button type="button" className="rpm-buy-request" aria-haspopup="dialog" onClick={show}>
        <span>¿Necesitas más cantidad? <u>Pide un precio especial</u></span><ChevronRight aria-hidden />
      </button>
      {open && (
        <Dialog title={sentTo ? 'Solicitud enviada' : 'Pide un precio especial'} subtitle={p.name} busy={busy} onClose={() => { if (!busy) setOpen(false); }}>
          {sentTo ? (
            <div className="rpm-price-request" role="status">
              <p>RPM revisará tu solicitud y te responderá a <b>{sentTo}</b>.</p>
              <button type="button" className="rpm-buy-cta" onClick={() => setOpen(false)}>Entendido</button>
            </div>
          ) : (
            <form className="rpm-price-request" onSubmit={submit}>
              <p>Cuéntanos qué necesitas y RPM te responde con su mejor oferta.</p>
              <div>
                <Field label="Cantidad" name="qty" type="number" inputMode="numeric" required min={1} max={999999} step={1} />
                <Field label="Precio por unidad (opcional)" name="target" type="number" inputMode="decimal" min={0.01} max={999999} step={0.01} placeholder="$" />
              </div>
              <label>Detalles (opcional)<textarea name="details" rows={3} maxLength={2000} placeholder={hasVariants(p) ? 'Colores, tallas, fecha en que lo necesitas…' : 'Fecha en que lo necesitas, uso, entrega…'} /></label>
              <Field label="Celular o correo" name="contact" required maxLength={254} />
              {error && <p className="rpm-error" role="alert">{error}</p>}
              <button type="submit" className="rpm-buy-cta" disabled={busy}>{busy ? 'Enviando…' : 'Enviar solicitud'}</button>
            </form>
          )}
        </Dialog>
      )}
    </>
  );
}
