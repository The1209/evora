import type { Metadata } from 'next';
import { ReportsView } from '@/views/reports';

export const metadata: Metadata = { title: 'Mon bilan' };

export default function Page() {
  return <ReportsView />;
}
