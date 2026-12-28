import type { Metadata } from 'next';
import { GoalsView } from '@/views/goals';

export const metadata: Metadata = { title: 'Objectifs' };

export default function Page() {
  return <GoalsView />;
}
