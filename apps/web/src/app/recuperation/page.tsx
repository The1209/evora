import type { Metadata } from 'next';
import { RecoveryView } from '@/views/recovery';

export const metadata: Metadata = { title: 'Récupération' };

export default function Page() {
  return <RecoveryView />;
}
