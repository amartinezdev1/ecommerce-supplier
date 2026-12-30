import { redirect } from 'next/navigation';

/** El equipo ahora es una sección de Ajustes. */
export default function Page() {
  redirect('/admin/configuracion?seccion=equipo');
}
