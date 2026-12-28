import type { Metadata } from 'next';
import { ActivitiesView } from '@/views/activities';

export const metadata: Metadata = { title: 'Activité & Sport' };

export default function Page() {
  return <ActivitiesView />;
}
