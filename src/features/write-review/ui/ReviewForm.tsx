'use client';
import { useState, type FormEvent } from 'react';
import { Star } from 'lucide-react';
import type { ReviewDraft } from '@/entities/review';
import { api } from '@/shared/api';
import { toast } from '@/shared/model/toast';
import { Dialog, Field } from '@/shared/ui';

/** Escribir o editar la opinión del cliente sobre un producto. Se publica después de la revisión del equipo. */
export function ReviewForm({ productId, productName, initial, onClose, onSaved }: {
  productId: number; productName: string; initial: ReviewDraft | null; onClose: () => void; onSaved: () => void;
}) {
  const [rating, setRating] = useState(initial?.rating || 0);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!rating) { setStatus('Elige una calificación de 1 a 5 estrellas.'); return; }
    const f = new FormData(e.currentTarget), v = (n: string) => String(f.get(n) || '');
    setBusy(true); setStatus('Enviando…');
    try {
      await api(`products/${productId}/reviews`, { rating, author: v('author'), title: v('title'), body: v('body') });
      toast('Gracias. Publicaremos tu opinión después de revisarla.');
      onSaved(); onClose();
    } catch (err) { setStatus((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <Dialog title={initial ? 'Editar mi opinión' : 'Escribir una opinión'} subtitle={productName} onClose={onClose} narrow busy={busy}>
      <form className="rpm-form rpm-review-form" onSubmit={submit}>
        <fieldset className="rpm-review-rating">
          <legend>Calificación</legend>
          {[1, 2, 3, 4, 5].map(n => (
            <label key={n} className={n <= rating ? 'is-on' : undefined}>
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} />
              <Star size={28} aria-hidden fill={n <= rating ? 'currentColor' : 'none'} />
              <span className="rpm-sr-only">{n} {n === 1 ? 'estrella' : 'estrellas'}</span>
            </label>
          ))}
        </fieldset>
        <Field label="Nombre visible (persona o negocio)" name="author" required minLength={2} maxLength={60} defaultValue={initial?.author || ''} autoComplete="organization" />
        <Field label="Título" name="title" required minLength={3} maxLength={120} defaultValue={initial?.title || ''} />
        <label>Tu opinión<textarea name="body" required minLength={10} maxLength={2000} rows={5} defaultValue={initial?.body || ''} /></label>
        <p className="rpm-muted">No incluyas datos de contacto. Revisamos cada opinión antes de publicarla.</p>
        <p className="rpm-form-status" role="status">{status}</p>
        <button className="rpm-btn" type="submit" disabled={busy}>{initial ? 'Enviar cambios' : 'Enviar opinión'}</button>
      </form>
    </Dialog>
  );
}
