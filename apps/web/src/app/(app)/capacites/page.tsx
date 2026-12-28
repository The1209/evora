import type { Metadata } from 'next';
import { CapacitiesView } from '@/views/capacities';

export const metadata: Metadata = { title: 'Mes capacités' };

export default function Page() {
  return <CapacitiesView />;
}
