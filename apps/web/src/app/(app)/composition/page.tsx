import type { Metadata } from 'next';
import { BodyView } from '@/views/body';

export const metadata: Metadata = { title: 'Composition corporelle' };

export default function Page() {
  return <BodyView />;
}
