import type { Metadata } from 'next';
import { CoachView } from '@/views/coach';

export const metadata: Metadata = { title: 'Coach sportif' };

export default function Page() {
  return <CoachView />;
}
