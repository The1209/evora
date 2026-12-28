'use client';

import { Button, Card, EmptyState } from '@health/ui';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Card>
      <EmptyState
        title="Cette page n'a pas pu s'afficher"
        action={<Button onClick={reset}>Réessayer</Button>}
      >
        Vos saisies ne sont pas perdues. Si le problème revient, exportez-les depuis les paramètres.
      </EmptyState>
    </Card>
  );
}
