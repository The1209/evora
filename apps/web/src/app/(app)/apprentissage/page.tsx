import type { Metadata } from 'next';
import { LearningView } from '@/views/learning';

export const metadata: Metadata = { title: 'Apprentissage' };

export default function Page() {
  return <LearningView />;
}
