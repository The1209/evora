import { buttonClass, Card, EmptyState } from '@health/ui';
import Link from 'next/link';

export default function NotFound() {
  return (
    <Card>
      <EmptyState
        title="Page introuvable"
        action={
          <Link href="/" className={buttonClass()}>
            Revenir au tableau de bord
          </Link>
        }
      >
        L&apos;adresse est incorrecte ou l&apos;élément n&apos;existe plus.
      </EmptyState>
    </Card>
  );
}
