import type { Metadata } from 'next';
import { SourceView } from '@/views/source';

export const metadata: Metadata = { title: 'Source' };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ connexion?: string | string[] }>;
}) {
  const [{ id }, { connexion }] = await Promise.all([params, searchParams]);
  return <SourceView id={id} result={typeof connexion === 'string' ? connexion : null} />;
}
