'use client';
import { useEffect, useRef, useState, type InputHTMLAttributes, type MouseEvent, type ReactNode, type SelectHTMLAttributes } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronUp, Ellipsis, Plus, Search } from 'lucide-react';
import { api } from '@/shared/api';
import { imageSrc } from '@/shared/lib/image';
import { toast } from '@/shared/model/toast';
import { Photo } from '../Photo';

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Título de la página con su resumen y sus acciones. */
export function PageHead({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return <div className="head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children}</div>;
}
export function SaveButtons({ dirty, busy, onDiscard, onSave }: { dirty: boolean; busy?: boolean; onDiscard: () => void; onSave: () => void }) {
  return <><button type="button" className="btn ds" disabled={!dirty || busy} onClick={onDiscard}>Descartar</button><button type="button" className="btn main ds" disabled={!dirty || busy} onClick={onSave}>{busy ? 'Guardando…' : 'Guardar cambios'}</button></>;
}
/** Anterior y siguiente de la lista de donde se viene. */
export function Neighbors({ hrefs, current }: { hrefs: string[]; current: string }) {
  const i = hrefs.indexOf(current), to = (j: number, label: string, icon: ReactNode) => (i < 0 || !hrefs[j]
    ? <button type="button" className="btn sq" disabled aria-label={label}>{icon}</button> : <Link className="btn sq" href={hrefs[j]} aria-label={label}>{icon}</Link>);
  return <>{to(i - 1, 'Anterior', <ChevronUp aria-hidden />)}{to(i + 1, 'Siguiente', <ChevronDown aria-hidden />)}</>;
}
export function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (text: string) => void }) {
  return <label><Search aria-hidden /><input className="in" type="search" placeholder={label} aria-label={label} value={value} onChange={e => onChange(e.target.value)} /></label>;
}
export function Pick({ label, options, value, onChange, ...props }: { label: string; options: [string, string][]; value: string; onChange: (value: string) => void } & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'>) {
  return <select className="in" aria-label={label} value={value} onChange={e => onChange(e.target.value)} {...props}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>;
}
/** Pestañas con conteo que filtran la lista. */
export function Tabs({ options, value, onChange }: { options: [string, string, number | undefined][]; value: string; onChange: (value: string) => void }) {
  return <div className="seg" role="group" aria-label="Mostrar">{options.map(([v, label, n]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{label}{n !== undefined && <i>{n}</i>}</button>)}</div>;
}
export type Tone = 'y' | 'r' | 'g' | 'b' | 'k';
/** Estado: con color solo si pide atención; sin tono, texto simple. */
export const Tag = ({ tone, children }: { tone?: Tone; children: ReactNode }) => <span className={tone ? `tag ${tone}` : 'mut'}>{children}</span>;
export const Thumb = ({ src, label = '' }: { src?: string; label?: string }) => (src ? <Photo src={src} label={label} className="ph" /> : <span className="ph" />);
export const Avatar = ({ name }: { name: string }) => <span className="av" aria-hidden>{name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '·'}</span>;
export const Person = ({ name, detail }: { name: string; detail?: string }) => <span className="pp"><Avatar name={name} /><span><b>{name}</b>{detail && <small>{detail}</small>}</span></span>;
export const Failure = ({ children }: { children: ReactNode }) => (children ? <p className="error" role="alert">{children}</p> : null);
export const Loading = () => <p className="wait" role="status">Cargando…</p>;

/** Casilla que también muestra el estado intermedio ("algunos seleccionados"). */
export function Check({ some, ...props }: { some?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = !!some && !props.checked; }, [some, props.checked]);
  return <input ref={ref} type="checkbox" className="ck" {...props} />;
}
export function MoneyInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <span className="money"><input type="number" inputMode="decimal" step={0.01} min={0} {...props} /></span>;
}
/** Encabezado que ordena la tabla. `value`: "campo" o "-campo" (de mayor a menor). */
export function SortButton({ field, value, onChange, children }: { field: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  const on = value.replace('-', '') === field, down = value.startsWith('-'), Icon = !on ? ArrowUpDown : down ? ArrowDown : ArrowUp;
  return <button type="button" className={on ? 'on' : undefined} title="Ordenar" onClick={() => onChange(value === field ? `-${field}` : field)}>{children}<Icon aria-hidden /></button>;
}
export function Pager({ page, size, total, words, onPage }: { page: number; size: number; total: number; words: [string, string]; onPage: (page: number) => void }) {
  if (!total) return null;
  const pages = Math.ceil(total / size), near = [...new Set([0, page - 1, page, page + 1, pages - 1])].filter(p => p >= 0 && p < pages);
  const go = (p: number) => { onPage(p); window.scrollTo({ top: 0 }); };
  return (
    <div className="pager">
      <span>Mostrando {page * size + 1}–{Math.min((page + 1) * size, total)} de {plural(total, ...words)}</span>
      {pages > 1 && <>
        <button type="button" className="btn" disabled={page === 0} onClick={() => go(page - 1)}>Anterior</button>
        {near.map((p, i) => <span key={p} style={{ display: 'contents' }}>{i > 0 && p - near[i - 1] > 1 && '…'}<button type="button" className="btn sq" aria-label={`Página ${p + 1}`} aria-current={p === page ? 'page' : undefined} onClick={() => go(p)}>{p + 1}</button></span>)}
        <button type="button" className="btn" disabled={page >= pages - 1} onClick={() => go(page + 1)}>Siguiente</button>
      </>}
    </div>
  );
}
/** Fila de tabla que abre su página, sin interferir con sus casillas, botones y enlaces. */
export function RowLink({ href, selected, children }: { href: string; selected?: boolean; children: ReactNode }) {
  const router = useRouter();
  const open = (e: MouseEvent) => {
    const cell = (e.target as Element).closest('td');
    if ((e.target as Element).closest('a,button,input,label,select') || cell?.querySelector('.ck,.dots') || window.getSelection()?.toString()) return;
    router.push(href);
  };
  return <tr className={selected ? 'sel' : undefined} onClick={open}>{children}</tr>;
}
/** Ventanita que se cierra al hacer clic fuera o con Escape. */
export function usePopover() {
  const [open, setOpen] = useState(false), ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key); };
  }, [open]);
  return { open, setOpen, ref };
}
export type MenuAction = { label: string; href?: string; onClick?: () => void } | false | null | undefined;
export function RowMenu({ label, actions }: { label: string; actions: MenuAction[] }) {
  const { open, setOpen, ref } = usePopover(), [at, setAt] = useState({ left: 0, top: 0 });
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true); return () => window.removeEventListener('scroll', close, true);
  }, [open, setOpen]);
  const shown = actions.filter(a => !!a);
  return (
    <div className="menu" ref={ref}>
      <button type="button" className="dots" aria-label={label} aria-expanded={open} onClick={e => { const r = e.currentTarget.getBoundingClientRect(); setAt({ left: Math.max(8, r.right - 240), top: Math.min(r.bottom + 4, innerHeight - shown.length * 46 - 24) }); setOpen(!open); }}><Ellipsis aria-hidden /></button>
      {open && <div className="pop" style={at}>{shown.map(a => (a.href ? <Link key={a.label} href={a.href}>{a.label}</Link> : <button key={a.label} type="button" onClick={() => { setOpen(false); a.onClick?.(); }}>{a.label}</button>))}</div>}
    </div>
  );
}
export type Pair = { a: string; b: string };
/** Lista editable de dato y valor, o pregunta y respuesta. Las filas vacías se ignoran al guardar. */
export function Pairs({ title, hint, labels, limits, max, rows, onChange }: { title: string; hint: string; labels: [string, string]; limits: [number, number]; max: number; rows: Pair[]; onChange: (rows: Pair[]) => void }) {
  const patch = (i: number, next: Partial<Pair>) => onChange(rows.map((r, k) => (k === i ? { ...r, ...next } : r)));
  return (
    <section className="box pad">
      <h2 style={{ marginBottom: 4 }}>{title}</h2><p className="mut" style={{ marginBottom: 14 }}>{hint}</p>
      {rows.map((r, i) => <div key={i} className="opt"><input className="in" placeholder={labels[0]} aria-label={`${labels[0]} ${i + 1}`} maxLength={limits[0]} value={r.a} onChange={e => patch(i, { a: e.target.value })} />{limits[1] > 200 ? <textarea className="in" rows={2} placeholder={labels[1]} aria-label={`${labels[1]} ${i + 1}`} maxLength={limits[1]} value={r.b} onChange={e => patch(i, { b: e.target.value })} /> : <input className="in" placeholder={labels[1]} aria-label={`${labels[1]} ${i + 1}`} maxLength={limits[1]} value={r.b} onChange={e => patch(i, { b: e.target.value })} />}<button type="button" className="link" aria-label={`Quitar fila ${i + 1} de ${title.toLowerCase()}`} onClick={() => onChange(rows.filter((_, k) => k !== i))}>Quitar</button></div>)}
      <button type="button" className="btn" disabled={rows.length >= max} onClick={() => onChange([...rows, { a: '', b: '' }])}><Plus aria-hidden />Agregar</button>
    </section>
  );
}

/** Foto con vista previa sobre su color de fondo: subir, cambiar o quitar. */
export function ImageField({ label, hint, value, tone, wide, onChange }: { label: string; hint?: string; value: string; tone?: string; wide?: boolean; onChange: (value: string) => void }) {
  const [busy, setBusy] = useState(false);
  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try { onChange((await api<{ url: string }>('admin/upload', undefined, { method: 'POST', headers: { 'Content-Type': file.type }, body: file })).url); } catch (e) { toast((e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="f" role="group" aria-label={label}>{label}
      <div className="photo">
        <span className={`shot${wide ? ' wide' : ''}`} style={{ background: tone }}>{value ? <img src={imageSrc(value)} alt="" /> : 'Sin foto'}</span>
        <span className="acts"><label className="btn">{busy ? 'Subiendo…' : value ? 'Cambiar foto' : 'Subir foto'}<input type="file" className="sr" disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }} /></label>{value && <button type="button" className="link" onClick={() => onChange('')}>Quitar</button>}<small>{hint || 'JPG, PNG o WEBP de hasta 4 MB.'}</small></span>
      </div>
    </div>
  );
}
export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="f">{label}<span className="tone"><input type="color" value={value} onChange={e => onChange(e.target.value)} />{value}</span></label>;
}
/** Subir y bajar un elemento de una lista ordenada. */
export function Movers({ name, first, last, disabled, onMove }: { name: string; first: boolean; last: boolean; disabled?: boolean; onMove: (by: -1 | 1) => void }) {
  return <span className="movers"><button type="button" disabled={first || disabled} aria-label={`Subir ${name}`} onClick={() => onMove(-1)}><ChevronUp aria-hidden /></button><button type="button" disabled={last || disabled} aria-label={`Bajar ${name}`} onClick={() => onMove(1)}><ChevronDown aria-hidden /></button></span>;
}
/** Copia de la lista con el elemento `i` movido un lugar. */
export function moved<T>(list: T[], i: number, by: -1 | 1) { const next = [...list], j = i + by; if (j < 0 || j >= list.length) return list; [next[i], next[j]] = [next[j], next[i]]; return next; }
