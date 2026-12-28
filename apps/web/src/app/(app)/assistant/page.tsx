import type { Metadata } from 'next';
import { CompanionView } from '@/views/companion';

export const metadata: Metadata = { title: 'Partenaire de réflexion' };

export default function Page() {
  return <CompanionView />;
}
