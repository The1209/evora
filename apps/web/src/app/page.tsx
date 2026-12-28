import type { Metadata } from 'next';
import { DashboardView } from '@/views/dashboard';

export const metadata: Metadata = { title: 'Tableau de bord' };

export default function Page() {
  return <DashboardView />;
}
