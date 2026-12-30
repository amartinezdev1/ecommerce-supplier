import { Suspense } from 'react';
import { TeamPanel } from '@/features/manage-team';
import { SettingsForm } from '@/features/store-settings';

export default function Page() {
  return <Suspense><SettingsForm team={<TeamPanel />} /></Suspense>;
}
