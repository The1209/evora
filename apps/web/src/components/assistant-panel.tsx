'use client';

import { addDays } from '@health/analytics';
import { Button, Card, DataTable, Notice } from '@health/ui';
import Link from 'next/link';
import { useState } from 'react';
import { MetricChart } from '@/components/metric-chart';
import { useHealth } from '@/data/provider';
import { answerQuestion, QUESTIONS } from '@/features/assistant';
import { METRICS } from '@/features/metrics';

/** Questions préparées, auxquelles répondent des calculs. Aucune donnée ne quitte le navigateur. */
export function AssistantPanel() {
  const { health, settings, format } = useHealth();
  const [asked, setAsked] = useState<string[]>([]);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4 lg:order-1" aria-live="polite">
        {asked.length === 0 && (
          <Card>
            <p className="font-semibold">Choisissez une question</p>
            <p className="mt-1 text-sm text-muted">
              La réponse s’appuie sur vos mesures et indique la période et les sources utilisées.
            </p>
          </Card>
        )}
        {asked.map((id) => {
          const question = QUESTIONS.find((item) => item.id === id)!;
          const answer = answerQuestion(question, { health, settings, format });
          return (
            <Card key={id}>
              <h2 className="mb-3 text-lg font-semibold">{question.text}</h2>
              <div className="max-w-prose space-y-2 text-sm">
                {answer.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              {answer.table.length > 0 && (
                <div className="mt-4">
                  <DataTable
                    caption={`Données : ${question.text}`}
                    rows={answer.table}
                    rowKey={(row) => row.label}
                    columns={[
                      { key: 'label', header: 'Mesure', cell: (row) => row.label },
                      {
                        key: 'current',
                        header: 'Valeur',
                        align: 'right',
                        cell: (row) => row.current,
                      },
                      {
                        key: 'previous',
                        header: 'Comparaison',
                        align: 'right',
                        cell: (row) => row.previous,
                      },
                    ]}
                  />
                </div>
              )}
              {answer.chart && (
                <div className="mt-4">
                  <h3 className="text-sm text-muted">{METRICS[answer.chart.metric].label}</h3>
                  <MetricChart
                    metric={answer.chart.metric}
                    from={addDays(health.today, 1 - answer.chart.days)}
                    to={health.today}
                    height={180}
                  />
                </div>
              )}
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                {answer.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="font-semibold text-forest hover:underline">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
                {answer.period}.{' '}
                {answer.sources.length > 0 && `Sources : ${answer.sources.join(', ')}.`}
              </p>
            </Card>
          );
        })}
      </div>
      <div className="order-first space-y-4 lg:order-2">
        <Card>
          <h2 className="mb-3 font-semibold">Questions</h2>
          <div className="space-y-2">
            {QUESTIONS.map((question) => (
              <Button
                key={question.id}
                variant="secondary"
                className="h-auto w-full justify-start py-2.5 text-left whitespace-normal"
                onClick={() =>
                  setAsked((current) => [
                    question.id,
                    ...current.filter((id) => id !== question.id),
                  ])
                }
              >
                {question.text}
              </Button>
            ))}
          </div>
        </Card>
        <Notice title="Questions libres : pas encore disponibles">
          Elles demanderont un modèle d’IA, prévu en version 0.5. Ces réponses viennent de calculs.
        </Notice>
      </div>
    </div>
  );
}
