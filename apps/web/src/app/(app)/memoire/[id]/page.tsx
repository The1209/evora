import type { Metadata } from 'next';
import { EntryView } from '@/views/entry';

export const metadata: Metadata = { title: 'Mon écrit' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <EntryView id={(await params).id} />;
}
