'use client';

import { Button, Card, CardHeader, DataTable, EmptyState, MoreDetails, Notice } from '@health/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useHealth } from '@/data/provider';
import { METRICS } from '@/features/metrics';
import {
  MIN_MONTH_DAYS,
  monthReview,
  monthToReview,
  type ReviewRow,
} from '@/features/month-review';
import { formatDay, ofMonth } from '@/lib/format';
import { MetricChart } from './metric-chart';

const VERDICTS: Record<ReviewRow['verdict'], string> = {
  better: 'Mieux',
  worse: 'Moins bien',
  different: 'Changé',
  stable: 'Stable',
  unknown: 'Trop peu de mesures',
};

function Points({ title, items, empty }: { title: string; items: string[]; empty?: string }) {
  if (!items.length && !empty) return null;
  return (
    <div>
      <h3 className="mb-2 font-semibold">{title}</h3>
      {items.length ? (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">{empty}</p>
      )}
    </div>
  );
}

/** Ce qui a bien été, moins bien été, et quoi essayer le mois suivant. */
export function MonthReviewTab() {
  const { health, format } = useHealth();
  const [offset, setOffset] = useState<number>(() => monthToReview(health.today) ?? -1);
  const review = monthReview(health, offset, format);
  const changed = review?.rows.filter(({ verdict }) => verdict === 'better' || verdict === 'worse');
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" size="sm" onClick={() => setOffset(offset - 1)}>
          <ChevronLeft className="size-4" aria-hidden />
          Mois précédent
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={offset === 0}
          onClick={() => setOffset(offset + 1)}
        >
          Mois suivant
          <ChevronRight className="size-4" aria-hidden />
        </Button>
      </div>
      {!review ? (
        <Card>
          <EmptyState title="Aucune mesure ce mois-là">
            Ce mois précède vos premières données, ou vient de commencer.
          </EmptyState>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader
              title={`Récapitulatif ${ofMonth(review.from)}`}
              description={`Comparé à ${formatDay.month(review.previous.from)}`}
            />
            {review.isOngoing && (
              <Notice className="mb-5">
                Le mois n’est pas terminé : ce récapitulatif peut encore changer.
              </Notice>
            )}
            {review.hasContent ? (
              <div className="space-y-6">
                <div className="grid gap-x-10 gap-y-6 @2xl:grid-cols-2">
                  <Points
                    title="Ce qui a bien été"
                    items={review.wentWell}
                    empty="Pas de progrès net par rapport au mois précédent."
                  />
                  <Points
                    title="Ce qui a moins bien été"
                    items={review.wentLessWell}
                    empty="Aucun recul net."
                  />
                </div>
                <Points title="Pour le mois prochain" items={review.nextSteps} />
                <Points title="Autres changements" items={review.otherChanges} />
              </div>
            ) : (
              <EmptyState title="Trop peu de mesures pour comparer">
                Il faut au moins {MIN_MONTH_DAYS} jours mesurés dans chacun des deux mois.
              </EmptyState>
            )}
            <MoreDetails title="Toutes les mesures du mois">
              <DataTable
                caption={`Mesures ${ofMonth(review.from)}`}
                rows={review.rows}
                rowKey={(row) => row.metric}
                columns={[
                  { key: 'label', header: 'Mesure', cell: (row) => METRICS[row.metric].label },
                  ...(['current', 'previous'] as const).map((key) => ({
                    key,
                    header: key === 'current' ? 'Ce mois' : 'Mois précédent',
                    align: 'right' as const,
                    cell: (row: ReviewRow) =>
                      row[key] === null
                        ? 'Non mesuré'
                        : format.text(METRICS[row.metric].quantity, row[key]),
                  })),
                  {
                    key: 'days',
                    header: 'Jours mesurés',
                    align: 'right',
                    cell: (row) => `${row.counts.current} et ${row.counts.previous}`,
                  },
                  { key: 'verdict', header: 'Lecture', cell: (row) => VERDICTS[row.verdict] },
                ]}
              />
              <p className="mt-3 text-xs text-muted">
                Moyennes par jour mesuré. Un écart n’est retenu que s’il dépasse les variations
                habituelles d’un jour à l’autre. Règles de calcul fixes, sans modèle d’IA ni valeur
                médicale.
              </p>
            </MoreDetails>
          </Card>
          {changed && changed.length > 0 && (
            <Card>
              <CardHeader title="Les courbes des deux mois" />
              <div className="grid gap-x-10 gap-y-6 @2xl:grid-cols-2">
                {changed.map(({ metric }) => (
                  <div key={metric} className="min-w-0">
                    <h3 className="text-sm text-muted">{METRICS[metric].label}</h3>
                    <MetricChart
                      metric={metric}
                      from={review.previous.from}
                      to={review.to < health.today ? review.to : health.today}
                      isSmoothed={!METRICS[metric].isCumulative}
                      height={170}
                    />
                  </div>
                ))}
              </div>
            </Card>
          )}
          <p className="text-sm text-muted">
            Ce que vous avez écrit ce mois-ci se relit dans{' '}
            <Link href="/journal" className="text-forest underline underline-offset-4">
              votre Journal
            </Link>
            .
          </p>
        </>
      )}
    </div>
  );
}

/** Rappel du tableau de bord, en fin de mois et la première semaine du suivant. */
export function MonthReviewCard() {
  const { health, format } = useHealth();
  const offset = monthToReview(health.today);
  const review = offset === null ? null : monthReview(health, offset, format);
  if (!review?.hasContent) return null;
  return (
    <Card>
      <CardHeader
        title={`Récapitulatif ${ofMonth(review.from)}`}
        description={review.isOngoing ? 'Provisoire, le mois n’est pas terminé' : undefined}
        action={
          <Link
            href="/bilan?vue=mois"
            className="flex shrink-0 items-center text-sm text-forest hover:underline pointer-coarse:min-h-11"
          >
            Tout lire
          </Link>
        }
      />
      <div className="grid gap-x-10 gap-y-5 @2xl:grid-cols-3">
        <Points title="Bien" items={review.wentWell.slice(0, 2)} empty="Pas de progrès net." />
        <Points
          title="Moins bien"
          items={review.wentLessWell.slice(0, 2)}
          empty="Aucun recul net."
        />
        <Points title="À essayer" items={review.nextSteps.slice(0, 2)} />
      </div>
    </Card>
  );
}
