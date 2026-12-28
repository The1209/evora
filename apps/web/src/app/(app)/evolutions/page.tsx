import type { Metadata } from 'next';
import { TrendsView } from '@/views/trends';

export const metadata: Metadata = { title: 'Évolutions' };

export default function Page() {
  return <TrendsView />;
}
