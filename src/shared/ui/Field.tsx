import type { InputHTMLAttributes } from 'react';

/** Campo de formulario con etiqueta (estilos de administración). */
export function Field({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <label>{label}<input {...props} /></label>;
}
