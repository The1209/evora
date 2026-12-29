'use client';

import { addDays } from '@health/analytics';
import { Card, CardHeader, DataTable, Notice } from '@health/ui';
import { MetricChart } from './metric-chart';
import { useHealth } from '@/data/provider';
import { METRICS, metricSource } from '@/features/metrics';
import {
  REPORT_RULES_VERSION,
  type DayReport,
  hasComparison,
  NO_COMPARISON,
} from '@/features/reports';
import { formatDay } from '@/lib/format';

const STATUS_TEXT = {
  better: 'Mieux que d’habitude',
  worse: 'À surveiller',
  different: 'Inhabituel',
  usual: 'Habituel',
  unknown: 'Non comparable',
};

function TextList({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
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

export function ReportView({ report, title }: { report: DayReport; title: string }) {
  const { health, format } = useHealth();
  const charted = report.facts.filter(({ value }) => value !== null);
  const canCompare = hasComparison(report);
  return (
    <Card>
      <CardHeader title={title} description={formatDay.long(report.date)} />
      <p className="mb-6 text-2xl font-semibold text-balance text-forest-deep">{report.headline}</p>
      <div className="grid gap-6 text-sm @2xl:grid-cols-3">
        <TextList
          title="Points positifs"
          items={report.positives}
          empty={canCompare ? 'Rien de notable par rapport à vos habitudes.' : NO_COMPARISON}
        />
        <TextList
          title="Points de vigilance"
          items={report.cautions}
          empty={canCompare ? 'Aucun point de vigilance détecté.' : NO_COMPARISON}
        />
        <TextList title="Conseils" items={report.advice} empty="Aucun conseil particulier." />
      </div>
      {report.missing.length > 0 && (
        <Notice className="mt-5" title="Données manquantes">
          {report.missing.join(', ')}. Ces éléments ne sont pas pris en compte.
        </Notice>
      )}
      {charted.length > 0 && (
        <div className="mt-6 grid gap-x-10 gap-y-6 border-t border-line pt-4 @2xl:grid-cols-2">
          {charted.map(({ metric }) => (
            <div key={metric} className="min-w-0">
              <h3 className="text-sm text-muted">{METRICS[metric].label}, 14 jours</h3>
              <MetricChart
                metric={metric}
                from={addDays(report.date, -13)}
                to={report.date}
                height={150}
              />
            </div>
          ))}
        </div>
      )}
      <details className="mt-6 border-t border-line pt-4">
        <summary className="text-sm font-semibold pointer-coarse:-my-2 pointer-coarse:py-3">
          Mesures utilisées
        </summary>
        <div className="mt-3">
          <DataTable
            caption="Mesures utilisées pour ce bilan"
            rows={report.facts}
            rowKey={(fact) => fact.metric}
            columns={[
              { key: 'label', header: 'Mesure', cell: (fact) => METRICS[fact.metric].label },
              {
                key: 'value',
                header: 'Valeur',
                align: 'right',
                cell: (fact) =>
                  fact.value === null
                    ? 'Absente'
                    : format.text(METRICS[fact.metric].quantity, fact.value),
              },
              {
                key: 'usual',
                header: 'Habitude (42 jours)',
                align: 'right',
                cell: (fact) =>
                  fact.baseline
                    ? format.text(METRICS[fact.metric].quantity, fact.baseline.mean)
                    : 'Non établie',
              },
              { key: 'status', header: 'Lecture', cell: (fact) => STATUS_TEXT[fact.status] },
              {
                key: 'source',
                header: 'Source',
                cell: (fact) => metricSource(health, fact.metric),
              },
            ]}
          />
          <p className="mt-3 text-xs text-muted">
            Bilan produit par des règles de calcul explicites ({REPORT_RULES_VERSION}), sans modèle
            d’IA. Il ne constitue pas un avis médical.
          </p>
        </div>
      </details>
    </Card>
  );
}
