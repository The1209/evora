import type { Metadata } from 'next';
import { RegisterView } from '@/views/auth';

export const metadata: Metadata = { title: 'Créer un compte' };

export default function Page() {
  return <RegisterView />;
}
