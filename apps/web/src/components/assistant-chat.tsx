'use client';

import { APPROACHES, type Approach, type PersonalEntry } from '@health/evolution';
import { Button, Card, CardHeader, Notice, Switch, TextArea } from '@health/ui';
import Link from 'next/link';
import { useState } from 'react';
import { askAssistant, rememberFrom, type AssistantState } from '@/data/assistant';
import { useHealth } from '@/data/provider';
import { useAssistant, useSaveEntry } from './use-journal';

export function AssistantUnavailable({ state }: { state: AssistantState }) {
  if (state === 'loading' || state.status === 'ready') return null;
  const text = {
    disabled: 'Ce serveur n’a pas d’assistant. Tout le reste fonctionne sans lui.',
    unreachable:
      'Le serveur Ollama que vous hébergez ne répond pas. Démarrez-le, puis rechargez la page.',
    missing: `Le modèle ${state.model} n’est pas installé sur votre serveur Ollama.`,
  }[state.status];
  return <Notice title="Assistant indisponible">{text}</Notice>;
}

/** L'assistant ne lit cet écrit qu'une fois le partage activé, et chaque réponse suit une approche choisie. */
export function AssistantChat({ entry }: { entry: PersonalEntry }) {
  const state = useAssistant();
  const save = useSaveEntry();
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<Approach | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [help, setHelp] = useState<string | null>(null);
  const [remembered, setRemembered] = useState<string[]>([]);
  const { health, settings } = useHealth();
  const isReady = state !== 'loading' && state.status === 'ready';

  const ask = async (approach: Approach) => {
    setPending(approach);
    setError(null);
    setHelp(null);
    setRemembered([]);
    const { data, error: failure } = await askAssistant(entry, approach, message.trim());
    setPending(null);
    setError(failure);
    if (data) {
      setHelp(data.help);
      setMessage('');
      if (settings.isMemoryActive && !data.help) {
        setRemembered(await rememberFrom(entry, health.today));
      }
    }
  };

  return (
    <Card>
      <CardHeader
        title="Réfléchir avec l’assistant"
        description={
          isReady
            ? `Modèle ${state.model}, sur votre serveur. Il peut se tromper et ne remplace pas un professionnel.`
            : undefined
        }
      />
      <AssistantUnavailable state={state} />
      {isReady && (
        <>
          <Switch
            label="Partager cet écrit avec l’assistant"
            description="Il ne lit que les écrits que vous partagez."
            checked={entry.isShared}
            onChange={(isShared) =>
              void save({ ...entry, isShared }, isShared ? 'Partagé' : 'Partage retiré')
            }
          />
          {entry.isShared && (
            <div className="mt-4 space-y-4">
              <TextArea
                label="Ajouter une précision ou une question (facultatif)"
                rows={2}
                className="min-h-16"
                maxLength={4000}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
              <ul className="grid gap-2 sm:grid-cols-2">
                {(Object.keys(APPROACHES) as Approach[]).map((approach) => (
                  <li key={approach}>
                    <Button
                      variant="secondary"
                      className="h-full min-h-14 w-full justify-start py-2 text-left whitespace-normal"
                      disabled={pending !== null}
                      onClick={() => void ask(approach)}
                    >
                      <span>
                        {APPROACHES[approach].label}
                        <span className="block text-xs font-normal text-muted">
                          {APPROACHES[approach].hint}
                        </span>
                      </span>
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div role="status" className="mt-3 text-sm text-muted">
            {pending && 'L’assistant relit votre texte. Cela prend quelques secondes.'}
          </div>
          {remembered.length > 0 && (
            <Notice title="Retenu pour vos prochains échanges">
              <ul className="space-y-1">
                {remembered.map((text) => (
                  <li key={text}>« {text} »</li>
                ))}
              </ul>
              <Link href="/assistant" className="mt-2 block font-semibold hover:underline">
                Voir ou effacer mes souvenirs
              </Link>
            </Notice>
          )}
          {error && <Notice tone="caution">{error}</Notice>}
          {help && (
            <Notice tone="danger" title="Vous n’êtes pas seul face à cela">
              {help}
            </Notice>
          )}
        </>
      )}
    </Card>
  );
}
