'use client';

import type { CareItem, LabResult } from '@health/types';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  cn,
  DataList,
  Dialog,
  EmptyState,
  IconButton,
  Metric,
  Notice,
  SegmentedControl,
  SelectField,
  SERIES_COLORS,
  TextArea,
  TextField,
  TimeChart,
  useToast,
} from '@health/ui';
import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { PageHeader } from '@/components/page-header';
import { isUserEntry } from '@/data/health';
import { updateEntries, useHealth } from '@/data/provider';
import { createId } from '@/data/user-store';
import { formatDay, formatNumber } from '@/lib/format';
import { parseNumber } from '@/lib/parse';

const CARE_LABELS: Record<CareItem['kind'], string> = {
  treatment: 'Traitement',
  supplement: 'Complément',
  appointment: 'Rendez-vous',
  history: 'Antécédent',
};

const digits = (result: LabResult) => (result.value % 1 === 0 ? 0 : result.value < 2 ? 2 : 1);

function isOutside(result: LabResult) {
  return (
    (result.referenceLow !== null && result.value < result.referenceLow) ||
    (result.referenceHigh !== null && result.value > result.referenceHigh)
  );
}

function referenceText({ referenceLow: low, referenceHigh: high, unit }: LabResult) {
  if (low !== null && high !== null)
    return `${formatNumber(low, low % 1 ? 1 : 0)} à ${formatNumber(high, high % 1 ? 1 : 0)} ${unit}`;
  return high !== null
    ? `Moins de ${formatNumber(high, 1)} ${unit}`
    : `Plus de ${formatNumber(low!, 1)} ${unit}`;
}

function LabsTab() {
  const { health } = useHealth();
  const [selected, setSelected] = useState(health.labResults[0]?.marker);
  const latestDate = health.labResults
    .map((result) => result.date)
    .sort()
    .at(-1);
  const latest = health.labResults.filter((result) => result.date === latestDate);
  const current = latest.find((result) => result.marker === selected);
  if (!current) {
    return (
      <Card>
        <EmptyState title="Aucune analyse">
          L’import de comptes rendus arrivera en version 0.4.
        </EmptyState>
      </Card>
    );
  }
  // Seuls des résultats de même unité sont comparables.
  const history = health.labResults
    .filter((result) => result.marker === selected && result.unit === current.unit)
    .sort((a, b) => a.date.localeCompare(b.date));
  const bound =
    current.referenceHigh !== null &&
    history.some((item) => item.value > current.referenceHigh! * 0.6)
      ? current.referenceHigh
      : current.referenceLow;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader
          title="Derniers résultats"
          description={`Prélèvement du ${formatDay.medium(current.date)}, ${current.laboratory.toLowerCase()}`}
        />
        <ul className="-mx-2">
          {latest.map((result) => (
            <li key={result.marker}>
              <button
                type="button"
                aria-pressed={result.marker === selected}
                onClick={() => setSelected(result.marker)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-control px-2 py-2.5 text-left text-sm hover:bg-canvas',
                  result.marker === selected && 'bg-sage-soft',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{result.label}</span>
                  <span className="block text-xs text-muted">Réf. {referenceText(result)}</span>
                </span>
                {isOutside(result) && <Badge tone="caution">Hors référence</Badge>}
                <span className="font-semibold whitespace-nowrap tabular-nums">
                  {formatNumber(result.value, digits(result))} {result.unit}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader title={current.label} description={current.category} />
        <Metric
          value={formatNumber(current.value, digits(current))}
          unit={current.unit}
          size="lg"
        />
        <p className="mt-3 text-sm">{current.explanation}</p>
        <div className="mt-5">
          <TimeChart
            description={`Historique : ${current.label}`}
            rows={history.map((result) => ({
              label: formatDay.medium(result.date),
              tick: formatDay.monthShort(result.date),
              values: { value: result.value },
            }))}
            series={[{ key: 'value', label: current.label, color: SERIES_COLORS[0], type: 'line' }]}
            format={(value) => `${formatNumber(value, current.value % 1 ? 2 : 0)} ${current.unit}`}
            formatTick={(value) => formatNumber(value, current.value < 10 ? 1 : 0)}
            reference={
              bound === null
                ? undefined
                : {
                    value: bound,
                    label: bound === current.referenceHigh ? 'Limite haute' : 'Limite basse',
                  }
            }
          />
        </div>
        <div className="mt-4">
          <DataList
            items={[
              { label: 'Intervalle du laboratoire', value: referenceText(current) },
              {
                label: 'Document source',
                value: current.documentName,
                hint: 'Fictif, non consultable',
              },
            ]}
          />
        </div>
      </Card>
    </div>
  );
}

function SymptomForm({ onClose }: { onClose: () => void }) {
  const { health } = useHealth();
  const toast = useToast();
  const [errors, setErrors] = useState<{ type?: string; duration?: string }>({});
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? '').trim();
    const duration = read('duration') ? parseNumber(read('duration')) : null;
    const next = {
      type: read('type') ? undefined : 'Décrivez le symptôme.',
      duration:
        read('duration') && (duration === null || duration <= 0)
          ? 'Indiquez un nombre d’heures positif.'
          : undefined,
    };
    setErrors(next);
    if (next.type || next.duration) return;
    updateEntries((current) => ({
      symptoms: [
        ...current.symptoms,
        {
          id: createId(),
          type: read('type'),
          intensity: Number(read('intensity')),
          date: read('date') || health.today,
          durationHours: duration,
          context: read('context'),
          notes: read('notes'),
        },
      ],
    }));
    toast('Symptôme enregistré');
    onClose();
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <TextField label="Symptôme" name="type" maxLength={80} error={errors.type} />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Début"
          name="date"
          type="date"
          defaultValue={health.today}
          max={health.today}
        />
        <TextField
          label="Durée (heures)"
          name="duration"
          inputMode="decimal"
          error={errors.duration}
        />
      </div>
      <SelectField
        label="Intensité"
        name="intensity"
        defaultValue="2"
        options={['1, légère', '2', '3, gênante', '4', '5, très intense'].map((label, index) => ({
          value: String(index + 1),
          label,
        }))}
      />
      <TextField
        label="Contexte"
        name="context"
        maxLength={120}
        hint="Repas, effort, manque de sommeil…"
      />
      <TextArea label="Notes" name="notes" maxLength={1000} />
      <div className="flex justify-end">
        <Button type="submit">Enregistrer</Button>
      </div>
    </form>
  );
}

function CareForm({ onClose }: { onClose: () => void }) {
  const { health } = useHealth();
  const toast = useToast();
  const [error, setError] = useState<string>();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title')).trim();
    if (!title) {
      setError('Indiquez un intitulé.');
      return;
    }
    updateEntries((current) => ({
      care: [
        ...current.care,
        {
          id: createId(),
          kind: form.get('kind') as CareItem['kind'],
          title,
          detail: String(form.get('detail')).trim(),
          date: String(form.get('date')) || health.today,
        },
      ],
    }));
    toast('Élément enregistré');
    onClose();
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <SelectField
        label="Type"
        name="kind"
        options={Object.entries(CARE_LABELS).map(([value, label]) => ({ value, label }))}
      />
      <TextField label="Intitulé" name="title" maxLength={80} error={error} />
      <TextField label="Date" name="date" type="date" defaultValue={health.today} />
      <TextArea label="Précisions" name="detail" maxLength={500} />
      <div className="flex justify-end">
        <Button type="submit">Enregistrer</Button>
      </div>
    </form>
  );
}

function JournalTab() {
  const { health } = useHealth();
  const [isAdding, setIsAdding] = useState(false);
  return (
    <Card>
      <CardHeader
        title="Journal des symptômes"
        action={
          <Button size="sm" onClick={() => setIsAdding(true)}>
            <Plus className="size-4" aria-hidden />
            Ajouter
          </Button>
        }
      />
      {health.symptoms.length ? (
        <ul className="divide-y divide-line">
          {health.symptoms.map((symptom) => (
            <li key={symptom.id} className="flex items-start gap-4 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{symptom.type}</p>
                <p className="text-muted">
                  {[
                    formatDay.medium(symptom.date),
                    symptom.durationHours && `${formatNumber(symptom.durationHours)} h`,
                    symptom.context,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                {symptom.notes && <p className="mt-1">{symptom.notes}</p>}
              </div>
              <span className="whitespace-nowrap">Intensité {symptom.intensity} sur 5</span>
              {isUserEntry(symptom) && (
                <IconButton
                  label={`Supprimer : ${symptom.type}`}
                  onClick={() =>
                    updateEntries((current) => ({
                      symptoms: current.symptoms.filter((item) => item.id !== symptom.id),
                    }))
                  }
                >
                  <Trash2 className="size-4" aria-hidden />
                </IconButton>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Aucun symptôme enregistré" />
      )}
      <Dialog title="Ajouter un symptôme" isOpen={isAdding} onClose={() => setIsAdding(false)}>
        <SymptomForm onClose={() => setIsAdding(false)} />
      </Dialog>
    </Card>
  );
}

function CareTab() {
  const { health } = useHealth();
  const [isAdding, setIsAdding] = useState(false);
  return (
    <Card>
      <CardHeader
        title="Traitements, compléments et rendez-vous"
        action={
          <Button size="sm" onClick={() => setIsAdding(true)}>
            <Plus className="size-4" aria-hidden />
            Ajouter
          </Button>
        }
      />
      {health.care.length ? (
        <ul className="divide-y divide-line">
          {health.care.map((item) => (
            <li key={item.id} className="flex items-start gap-4 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{item.title}</p>
                <p className="text-muted">
                  {[formatDay.medium(item.date), item.detail].filter(Boolean).join(', ')}
                </p>
              </div>
              <Badge>{CARE_LABELS[item.kind]}</Badge>
              {isUserEntry(item) && (
                <IconButton
                  label={`Supprimer : ${item.title}`}
                  onClick={() =>
                    updateEntries((current) => ({
                      care: current.care.filter((entry) => entry.id !== item.id),
                    }))
                  }
                >
                  <Trash2 className="size-4" aria-hidden />
                </IconButton>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Aucun élément enregistré" />
      )}
      <Dialog title="Ajouter un élément" isOpen={isAdding} onClose={() => setIsAdding(false)}>
        <CareForm onClose={() => setIsAdding(false)} />
      </Dialog>
    </Card>
  );
}

function PressureTab() {
  const { health } = useHealth();
  return (
    <Card>
      <CardHeader
        title="Tension artérielle"
        description="Une mesure par semaine, 6 derniers mois"
      />
      <TimeChart
        description="Tension artérielle systolique et diastolique"
        rows={health.bloodPressure.map((item) => ({
          label: formatDay.medium(item.date),
          tick: formatDay.short(item.date),
          values: { systolic: item.systolic, diastolic: item.diastolic },
        }))}
        series={[
          { key: 'systolic', label: 'Systolique', color: SERIES_COLORS[0], type: 'line' },
          { key: 'diastolic', label: 'Diastolique', color: SERIES_COLORS[1], type: 'line' },
        ]}
        format={(value) => `${formatNumber(value)} mmHg`}
        formatTick={(value) => formatNumber(value)}
        height={280}
      />
      <p className="mt-4 text-sm text-muted">
        Aucune température enregistrée. La saisie de ces mesures arrivera en version 0.4.
      </p>
    </Card>
  );
}

const TABS = [
  { value: 'labs', label: 'Analyses' },
  { value: 'journal', label: 'Symptômes' },
  { value: 'care', label: 'Suivi' },
  { value: 'pressure', label: 'Tension' },
] as const;

export function MedicalView() {
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('labs');
  return (
    <>
      <PageHeader
        title="Santé & Analyses"
        description="Un support pour préparer vos consultations, pas un diagnostic."
      >
        <SegmentedControl label="Rubrique" value={tab} options={[...TABS]} onChange={setTab} />
      </PageHeader>
      <Notice tone="caution" title="N’enregistrez pas de vraies données médicales pour l’instant">
        Cette version n’a ni compte ni chiffrement. L’import de documents reste fermé jusqu’à la
        mise en place d’un stockage sécurisé.
      </Notice>
      {tab === 'labs' && <LabsTab />}
      {tab === 'journal' && <JournalTab />}
      {tab === 'care' && <CareTab />}
      {tab === 'pressure' && <PressureTab />}
    </>
  );
}
