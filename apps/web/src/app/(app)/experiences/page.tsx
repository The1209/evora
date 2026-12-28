import type { Metadata } from 'next';
import { ExperiencesView } from '@/views/experiences';

export const metadata: Metadata = { title: 'Expériences' };

export default function Page() {
  return <ExperiencesView />;
}
