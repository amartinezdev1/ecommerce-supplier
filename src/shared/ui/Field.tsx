import type { InputHTMLAttributes, SelectHTMLAttributes } from 'react';

/** Campo de formulario con etiqueta (estilos de administración). */
export function Field({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <label>{label}<input {...props} /></label>;
}
/** Selector con etiqueta. `options` = [valor, texto]. */
export function Select({ label, options, ...props }: { label: string; options: [string | number, string][] } & SelectHTMLAttributes<HTMLSelectElement>) {
  return <label>{label}<select {...props}>{options.map(([v, t]) => <option key={String(v)} value={v}>{t}</option>)}</select></label>;
}
