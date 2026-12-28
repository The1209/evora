import type { Metadata } from 'next';
import { SleepView } from '@/views/sleep';

export const metadata: Metadata = { title: 'Sommeil' };

export default function Page() {
  return <SleepView />;
}
