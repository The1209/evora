import type { Metadata } from 'next';
import { ActivityView } from '@/views/activity';

export const metadata: Metadata = { title: 'Activité' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ActivityView id={(await params).id} />;
}
