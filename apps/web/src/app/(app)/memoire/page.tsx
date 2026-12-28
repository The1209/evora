import type { Metadata } from 'next';
import { MemoryView } from '@/views/memory';

export const metadata: Metadata = { title: 'Ma mémoire' };

export default function Page() {
  return <MemoryView />;
}
