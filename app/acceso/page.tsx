import { AccessPage } from '@/widgets/access';
import { configuredOrigin, safeReturnTo } from '../../lib/server/config.mjs';

export const metadata = { title: 'Entra a tu cuenta · RPM' };

export default async function Page({ searchParams }: { searchParams: Promise<{ return_to?: string }> }) {
  return <AccessPage audience="customer" returnTo={safeReturnTo((await searchParams).return_to)} origin={configuredOrigin()} />;
}
