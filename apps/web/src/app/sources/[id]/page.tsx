import type { Metadata } from 'next';
import { SourceView } from '@/views/source';

export const metadata: Metadata = { title: 'Source' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <SourceView id={(await params).id} />;
}
