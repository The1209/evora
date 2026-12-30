import type { Metadata } from 'next';
import { BudgetView } from '@/views/budget';

export const metadata: Metadata = { title: 'Mon budget' };

export default function Page() {
  return <BudgetView />;
}
