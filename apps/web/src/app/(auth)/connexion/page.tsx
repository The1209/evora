import type { Metadata } from 'next';
import { LoginView } from '@/views/auth';

export const metadata: Metadata = { title: 'Se connecter' };

export default function Page() {
  return <LoginView />;
}
