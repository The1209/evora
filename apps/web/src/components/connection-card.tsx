import type { CONNECTIONS } from '@health/connectors';
import {
  Button,
  buttonClass,
  Card,
  CardHeader,
  DataList,
  Dialog,
  Notice,
  Skeleton,
  TextField,
  useToast,
} from '@health/ui';
import { Copy, ExternalLink, RefreshCw, Unplug } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { PasswordField } from '@/components/password-field';
import { useConnections } from '@/components/use-connections';
import {
  connect,
  disconnect,
  refreshConnections,
  syncNow,
  type Connection,
  type Credentials,
  type ProviderErrorCode,
} from '@/data/connections';
import { useHealth } from '@/data/provider';
import { formatNumber, SOURCE_LABELS } from '@/lib/format';

type Setup = (typeof CONNECTIONS)[number];

/** Une clé ou un secret ne contient jamais d'espace ; un copier-coller en ajoute parfois. */
const readSecret = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

/** Le mot de passe est repris tel quel : une espace peut en faire partie. */
function readCredentials(form: FormData, kind: Setup['kind']): Credentials {
  if (kind === 'api-key') return { apiKey: readSecret(form, 'apiKey') };
  if (kind === 'password') {
    return { email: readSecret(form, 'email'), password: String(form.get('password') ?? '') };
  }
  return { clientId: readSecret(form, 'clientId'), clientSecret: readSecret(form, 'clientSecret') };
}

const CONNECT_ERRORS: Record<string, string> = {
  invalid_credentials:
    'Identifiants refusés par le service. Vérifiez-les et recopiez-les en entier.',
  invalid_input: 'Identifiants incomplets. Recopiez-les en entier, sans espace.',
  access_denied: 'Vous avez refusé l’accès sur la page du service. Rien n’a été connecté.',
  invalid_state: 'La demande a expiré. Recommencez la connexion.',
  no_request: 'Aucune demande en cours. Recommencez la connexion.',
  forbidden: 'Le service refuse l’accès. Vérifiez les autorisations et l’abonnement demandés.',
  rate_limited: 'Le service limite les demandes. Réessayez dans quelques minutes.',
  too_many_requests: 'Trop d’essais. Réessayez dans quelques minutes.',
  signed_out: 'Votre session a expiré. Rechargez la page et connectez-vous.',
  provider_unavailable: 'Le service ne répond pas. Réessayez plus tard.',
  provider_rate_limited: 'Le service limite les demandes. Réessayez dans quelques minutes.',
  connections_unavailable: 'Les connexions ne sont pas activées sur ce serveur.',
};
const describeError = (code: string) =>
  CONNECT_ERRORS[code] ?? 'La connexion a échoué. Réessayez dans un instant.';

const SYNC_ERRORS: Record<ProviderErrorCode, string> = {
  invalid_credentials: 'identifiants refusés',
  expired: 'accès expiré',
  session_taken: 'session reprise par un autre appareil',
  forbidden: 'accès non autorisé par votre compte',
  rate_limited: 'limite de demandes atteinte',
  unavailable: 'service indisponible',
  unexpected: 'réponse illisible',
};

export function ConnectionCard({ setup, result }: { setup: Setup; result: string | null }) {
  const state = useConnections();
  const connection =
    typeof state === 'string'
      ? undefined
      : state.connections.find((item) => item.source === setup.source);
  return (
    <Card>
      <CardHeader title="Synchronisation automatique" description={setup.data.join(', ')} />
      {state === 'loading' && <Skeleton className="h-40" />}
      {state === 'failed' && (
        <Notice tone="danger" title="Le service ne répond pas">
          <Button size="sm" className="mt-2" onClick={() => void refreshConnections()}>
            Réessayer
          </Button>
        </Notice>
      )}
      {typeof state !== 'string' && !state.isAvailable && (
        <Notice tone="caution" title="Connexions non activées sur ce serveur">
          Il manque la clé de chiffrement SECRETS_KEY. L’import de fichiers reste possible.
        </Notice>
      )}
      {typeof state !== 'string' && state.isAvailable && (
        <div className="space-y-5">
          {result && result !== 'ok' && connection?.status !== 'active' && (
            <Notice tone="danger" title={describeError(result)} />
          )}
          {connection?.status === 'expired' && (
            <Notice tone="caution" title="Connexion interrompue">
              Le service n’accepte plus ces identifiants. Saisissez-en de nouveaux pour reprendre là
              où la synchronisation s’est arrêtée.
            </Notice>
          )}
          {connection?.status === 'active' ? (
            <Status connection={connection} />
          ) : (
            <ConnectForm
              setup={setup}
              redirectUri={`${state.redirectBase}/${setup.source}/callback`}
            />
          )}
          {connection && <Disconnect source={connection.source} />}
        </div>
      )}
    </Card>
  );
}

function ConnectForm({ setup, redirectUri }: { setup: Setup; redirectUri: string }) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const label = SOURCE_LABELS[setup.source];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsPending(true);
    setError(null);
    const code = await connect(setup.source, readCredentials(form, setup.kind));
    // Un service OAuth prend le relais dans la page : le bouton reste inactif d'ici là.
    if (!code) return;
    setError(code);
    setIsPending(false);
  }

  const copy = () =>
    navigator.clipboard.writeText(redirectUri).then(
      () => toast('Adresse copiée'),
      () => toast('Copie impossible. Sélectionnez l’adresse à la main.'),
    );

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4 text-sm">
        <ol className="list-decimal space-y-2 pl-5">
          {setup.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {setup.createUrl && (
          <a
            href={setup.createUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass({ variant: 'secondary' })}
          >
            <ExternalLink className="size-4" aria-hidden />
            {setup.kind === 'api-key' ? 'Créer ma clé' : 'Créer mon application'} {label}
          </a>
        )}
        {setup.unofficialWarning && (
          <Notice tone="caution" title="Connexion non officielle">
            {setup.unofficialWarning}
          </Notice>
        )}
        {setup.requirement && <p className="text-muted">{setup.requirement}</p>}
      </div>
      {/* method="post" : sans JavaScript, les identifiants n'apparaissent jamais dans l'adresse. */}
      <form method="post" onSubmit={submit} className="space-y-5" noValidate>
        <div role="alert" className="empty:hidden">
          {error && <Notice tone="danger" title={describeError(error)} />}
        </div>
        {setup.kind === 'api-key' ? (
          <PasswordField
            label="Clé personnelle"
            name="apiKey"
            autoComplete="off"
            maxLength={4096}
            showLabel="Afficher la clé"
          />
        ) : setup.kind === 'password' ? (
          <>
            <TextField
              label={`Adresse e-mail ${label}`}
              name="email"
              type="email"
              autoComplete="off"
              required
              maxLength={254}
            />
            <PasswordField label={`Mot de passe ${label}`} name="password" autoComplete="off" />
          </>
        ) : (
          <>
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <TextField label="Adresse de redirection à recopier" value={redirectUri} readOnly />
              </div>
              <Button variant="secondary" onClick={() => void copy()} aria-label="Copier l’adresse">
                <Copy className="size-4" aria-hidden />
              </Button>
            </div>
            <TextField
              label="Identifiant client (Client ID)"
              name="clientId"
              autoComplete="off"
              spellCheck={false}
              required
              maxLength={500}
            />
            <PasswordField
              label="Secret client (Client Secret)"
              name="clientSecret"
              autoComplete="off"
              maxLength={4096}
              showLabel="Afficher le secret"
            />
          </>
        )}
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Connexion…' : 'Connecter'}
        </Button>
        <p className="text-xs text-muted">
          Vos identifiants sont chiffrés avant d’être enregistrés et ne sont plus jamais affichés.
          {setup.kind !== 'password' && ` Ne saisissez pas ici votre mot de passe ${label}.`}
        </p>
      </form>
    </div>
  );
}

function Status({ connection }: { connection: Connection }) {
  const { format } = useHealth();
  const toast = useToast();
  const { source, isSyncing, lastSyncAt, nextSyncAt, error, failures, remainingDetails } =
    connection;
  return (
    <>
      <div role="status">
        {isSyncing ? (
          <Notice title="Synchronisation en cours">
            {lastSyncAt && remainingDetails
              ? `Reste le tracé de ${formatNumber(remainingDetails)} ${remainingDetails > 1 ? 'séances' : 'séance'}.`
              : 'La première peut prendre quelques minutes. Vous pouvez changer de page.'}
          </Notice>
        ) : error === 'session_taken' ? (
          <Notice tone="caution" title="Synchronisation en pause">
            {SOURCE_LABELS[source]} n’accepte qu’une session, et votre téléphone l’a sans doute
            reprise. « Synchroniser maintenant » la rouvre ici et déconnecte l’application du
            téléphone.
          </Notice>
        ) : error ? (
          <Notice tone="caution" title="Synchronisation incomplète">
            Cause : {SYNC_ERRORS[error]}. Elle reprendra seule là où elle s’est arrêtée.
          </Notice>
        ) : (
          <Notice tone="positive" title={`${SOURCE_LABELS[source]} est connecté`} />
        )}
      </div>
      {!isSyncing && failures.length > 0 && !error && (
        <Notice tone="caution" title="Certaines mesures n’ont pas pu être lues">
          <ul>
            {failures.map(({ label, code }) => (
              <li key={label}>
                {label} : {SYNC_ERRORS[code]}
              </li>
            ))}
          </ul>
        </Notice>
      )}
      <DataList
        items={[
          {
            label: 'Dernière synchronisation',
            value: lastSyncAt ? format.dateTime(lastSyncAt) : 'Pas encore terminée',
          },
          ...(nextSyncAt && !isSyncing
            ? [{ label: 'Prochaine', value: format.dateTime(nextSyncAt) }]
            : []),
        ]}
      />
      <Button
        disabled={isSyncing}
        onClick={async () => {
          if (!(await syncNow(source))) toast('Synchronisation impossible. Réessayez plus tard.');
        }}
      >
        <RefreshCw className="size-4" aria-hidden />
        Synchroniser maintenant
      </Button>
    </>
  );
}

function Disconnect({ source }: { source: Connection['source'] }) {
  const toast = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const label = SOURCE_LABELS[source];
  const confirm = async () => {
    setIsPending(true);
    const isDone = await disconnect(source);
    setIsPending(false);
    setIsOpen(false);
    toast(isDone ? `${label} déconnecté` : 'Le service ne répond pas. Rien n’a changé.');
  };
  return (
    <>
      <Button variant="ghost" onClick={() => setIsOpen(true)}>
        <Unplug className="size-4" aria-hidden />
        Déconnecter
      </Button>
      <Dialog title={`Déconnecter ${label} ?`} isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <p className="text-sm">
          Vos identifiants seront effacés et la synchronisation s’arrêtera. Les mesures déjà reçues
          restent dans votre compte.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setIsOpen(false)}>
            Annuler
          </Button>
          <Button variant="danger" disabled={isPending} onClick={() => void confirm()}>
            Déconnecter
          </Button>
        </div>
      </Dialog>
    </>
  );
}
