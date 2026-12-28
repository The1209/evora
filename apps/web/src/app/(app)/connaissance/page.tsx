import type { Metadata } from 'next';
import { SelfView } from '@/views/self';

export const metadata: Metadata = { title: 'Me connaître' };

export default function Page() {
  return <SelfView />;
}
