import type { Metadata } from 'next';
import { CatalogView } from '@/views/catalog';

export const metadata: Metadata = { title: 'Ajouter une source' };

export default function Page() {
  return <CatalogView />;
}
