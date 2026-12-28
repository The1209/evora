import type { Metadata } from 'next';
import { FitnessView } from '@/views/fitness';

export const metadata: Metadata = { title: 'Ma forme' };

export default function Page() {
  return <FitnessView />;
}
