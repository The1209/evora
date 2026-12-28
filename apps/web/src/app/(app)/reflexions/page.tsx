import type { Metadata } from 'next';
import { ReflectionsView } from '@/views/reflections';

export const metadata: Metadata = { title: 'Mes réflexions' };

export default function Page() {
  return <ReflectionsView />;
}
