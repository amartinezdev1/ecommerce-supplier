import { AccessPage } from '@/widgets/access';
import { configuredOrigin, safeReturnTo } from '../../../lib/server/config.mjs';

export const metadata = { title: 'Administración · RPM', robots: { index: false } };

/** Acceso del equipo. Está fuera del panel, que solo se carga con una sesión iniciada. */
export default async function Page({ searchParams }: { searchParams: Promise<{ return_to?: string }> }) {
  const to = safeReturnTo((await searchParams).return_to, '/admin');
  return <AccessPage audience="team" returnTo={/^\/admin(?=[/?#]|$)/.test(to) ? to : '/admin'} origin={configuredOrigin()} />;
}
