import type { Metadata } from 'next';
import { MedicalView } from '@/views/medical';

export const metadata: Metadata = { title: 'Santé & Analyses' };

export default function Page() {
  return <MedicalView />;
}
