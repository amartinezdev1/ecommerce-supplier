'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, X } from 'lucide-react';
import { cart, notes, useNotes } from '@/entities/cart';
import { choicesOf, hasVariants, variantKey, variantLabel, type Choice } from '@/entities/product';
import { routes } from '@/shared/config/routes';
import { moneyCents, unitsText } from '@/shared/lib/format';
import { Photo } from '@/shared/ui';
import { changeRow, openChoices, reachNext, rowKey, type QuoteGroup, type QuoteRow } from '../model/quoteGroups';

/** Un producto de la cotización. Cada color y talla es una fila que se edita aquí mismo. */
export function QuoteItem({ group: g, branchId, disabled, featured, onRemove }: {
  group: QuoteGroup; branchId: string; disabled: boolean;
  /** El encabezado ya ofrece completar el siguiente precio de este producto. */
  featured: boolean; onRemove: (row: QuoteRow, name: string) => void;
}) {
  const p = g.product, both = !!(p.colors?.length && p.sizes?.length);
  const note = useNotes()[p.id];
  const [noting, setNoting] = useState(false);
  const free = hasVariants(p) ? openChoices(g, branchId) : [];
  const change = (row: QuoteRow, choice: Choice) => cart.replace(changeRow(cart.get(), g, row, choice, branchId));
  return (
    <article className="rpm-q-item">
      <Link className="rpm-q-photo" href={routes.product(p)} aria-label={`Ver ${p.name}`}><Photo src={p.photo} label={p.name} /></Link>
      <div className="rpm-q-info">
        <h3><Link href={routes.product(p)}>{p.name}</Link></h3>
        <p>{moneyCents(g.unitCents)} c/u · {unitsText(g.units)}</p>
        {g.next && <p className="rpm-q-next">Con <b>{g.next.missing} más</b>, cada una baja a <b>{moneyCents(g.next.tier.priceCents)}</b></p>}
        {g.next?.reachable && !featured && <button type="button" className="rpm-q-reach" disabled={disabled} aria-label={`Agregar ${g.next.missing} de ${p.name}`} onClick={() => cart.replace(reachNext(cart.get(), g))}>Agregar {g.next.missing}</button>}
      </div>
      <div className="rpm-q-rows">
        <div className="rpm-q-cols" aria-hidden><span>{p.colors?.length ? 'Color' : p.sizes?.length ? 'Talla' : ''}</span><span>{both ? 'Talla' : ''}</span><span>Cantidad</span><span>Importe</span></div>
        {g.rows.map(r => {
          const open = openChoices(g, branchId, r), label = variantLabel(variantKey(r.choice)), name = label ? `${p.name} · ${label}` : p.name;
          const canPick = (c: Choice) => open.some(x => variantKey(x) === variantKey(c));
          return (
            <div key={r.key} className="rpm-q-row">
              {!!p.colors?.length && (
                <span className={`rpm-q-select has-color${both ? '' : ' is-wide'}`}>
                  <i style={{ background: p.colors.find(c => c.name === r.choice.color)?.hex }} aria-hidden />
                  <select aria-label={`Color de ${name}`} disabled={disabled} value={r.choice.color} onChange={e => {
                    // Conserva la talla si queda en el nuevo color; si no, toma la primera disponible.
                    const same = { ...r.choice, color: e.target.value };
                    change(r, canPick(same) ? same : open.find(c => c.color === e.target.value) || r.choice);
                  }}>
                    {p.colors.map(c => <option key={c.name} disabled={c.name !== r.choice.color && !open.some(x => x.color === c.name)}>{c.name}</option>)}
                  </select>
                </span>
              )}
              {!!p.sizes?.length && (
                <span className={`rpm-q-select${both ? '' : ' is-wide'}`}>
                  <select aria-label={`Talla de ${name}`} disabled={disabled} value={r.choice.size} onChange={e => change(r, { ...r.choice, size: e.target.value })}>
                    {p.sizes.map(size => {
                      const c = { ...r.choice, size }, used = g.rows.some(x => x !== r && x.key === rowKey(p, c));
                      const ok = size === r.choice.size || canPick(c);
                      return <option key={size} value={size} disabled={!ok}>{size}{ok ? '' : used ? ' (ya está)' : ' (agotada)'}</option>;
                    })}
                  </select>
                </span>
              )}
              {!hasVariants(p) && <span className="rpm-q-single">Presentación única</span>}
              <span className="rpm-q-step">
                <button type="button" aria-label={`Quitar una unidad de ${name}`} disabled={disabled || r.qty <= 1} onClick={() => cart.set(r.key, r.qty - 1)}><Minus aria-hidden /></button>
                <QtyInput value={r.qty} max={r.stock} label={`Cantidad de ${name}`} disabled={disabled} onCommit={n => cart.set(r.key, n)} />
                <button type="button" aria-label={`Agregar una unidad de ${name}`} disabled={disabled || r.qty >= r.stock} onClick={() => cart.set(r.key, r.qty + 1)}><Plus aria-hidden /></button>
              </span>
              <span className="rpm-q-amount">{moneyCents(g.unitCents * r.qty)}</span>
              <button type="button" className="rpm-q-remove" aria-label={`Quitar ${name}`} disabled={disabled} onClick={() => onRemove(r, name)}><X aria-hidden /></button>
              {r.qty >= r.stock && <p role="status">Son todas las disponibles{label ? ` en ${label}` : ''}: {r.stock}</p>}
            </div>
          );
        })}
        <div className="rpm-q-extra">
          {free.length > 0 && <button type="button" disabled={disabled} onClick={() => cart.set(rowKey(p, free[0]), 1)}>+ Agregar {both ? 'otro color o talla' : p.colors?.length ? 'otro color' : 'otra talla'}</button>}
          {!note && !noting && <button type="button" disabled={disabled} onClick={() => setNoting(true)}>Agregar una nota</button>}
        </div>
        {(note || noting) && <NoteInput id={p.id} value={note || ''} disabled={disabled} onOpen={setNoting} />}
      </div>
    </article>
  );
}

function NoteInput({ id, value, disabled, onOpen }: { id: number; value: string; disabled: boolean; /** Mientras se escribe, el campo sigue abierto aunque quede vacío. */ onOpen: (open: boolean) => void }) {
  return <label className="rpm-q-note">Nota para RPM<textarea rows={2} maxLength={500} autoFocus={!value} onFocus={() => onOpen(true)} disabled={disabled} placeholder="Por ejemplo: empacar por talla" value={value} onChange={e => notes.set(id, e.target.value)} onBlur={e => { const text = e.target.value.trim(); notes.set(id, text); onOpen(false); }} /></label>;
}

/** Cantidad escrita a mano: se aplica al salir o con Enter, entre 1 y las existencias. */
function QtyInput({ value, max, label, disabled, onCommit }: { value: number; max: number; label: string; disabled: boolean; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const n = Math.floor(Number(draft));
    const next = draft.trim() && Number.isFinite(n) ? Math.max(1, Math.min(max, n)) : value;
    setDraft(String(next));
    if (next !== value) onCommit(next);
  };
  return <input type="number" inputMode="numeric" min={1} max={max} step={1} disabled={disabled} aria-label={label} value={draft} onChange={e => setDraft(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }} />;
}
