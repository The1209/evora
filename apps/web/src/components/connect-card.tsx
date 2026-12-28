import { buttonClass, Card, EmptyState } from '@health/ui';
import Link from 'next/link';

/** Première étape d'un compte sans mesure. */
export function ConnectCard() {
  return (
    <Card>
      <EmptyState
        title="Importez vos premières mesures"
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/sources" className={buttonClass()}>
              Connecter une application
            </Link>
            <Link href="/sources/ajouter" className={buttonClass({ variant: 'secondary' })}>
              Importer mes données
            </Link>
          </div>
        }
      >
        Garmin, Apple Santé, RENPHO ou Strava : déposez un export et ce tableau se remplit. Vous
        pouvez aussi tout saisir à la main.
      </EmptyState>
    </Card>
  );
}
