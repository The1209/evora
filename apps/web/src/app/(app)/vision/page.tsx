import type { Metadata } from 'next';
import { VisionView } from '@/views/vision';

export const metadata: Metadata = { title: 'Ma vision' };

export default function Page() {
  return <VisionView />;
}
