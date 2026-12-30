import type { ReactNode } from 'react';
import { AdminLayout } from '@/views/admin';

export const metadata = { title: 'Administración · RPM', robots: { index: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return <AdminLayout>{children}</AdminLayout>;
}
