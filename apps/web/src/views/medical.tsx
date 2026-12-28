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
import { updateEntries, useHealth } from '@/data/provider';
import { createId } from '@/data/user-store';
import { formatDay, formatNumber } from '@/lib/format';
import { parseNumber, searchable } from '@/lib/parse';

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
  if (low === null && high === null) return 'non indiquée';
  return high !== null
    ? `Moins de ${formatNumber(high, 1)} ${unit}`
    : `Plus de ${formatNumber(low!, 1)} ${unit}`;
}

function LabForm({ onClose }: { onClose: () => void }) {
  const { health } = useHealth();
  const toast = useToast();
  const [errors, setErrors] = useState<{ label?: string; value?: string; reference?: string }>({});
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? '').trim();
    const label = read('label');
    const value = parseNumber(read('value'));
    const [low, high] = [read('low'), read('high')].map((text) =>
      text ? parseNumber(text) : null,
    ) as [number | null, number | null];
    const isReferenceInvalid =
      (read('low') && low === null) ||
      (read('high') && high === null) ||
      (low !== null && high !== null && low > high);
    const next = {
      label: label ? undefined : 'Indiquez le nom de l’analyse.',
      value: value === null || value < 0 ? 'Indiquez un nombre positif.' : undefined,
      reference: isReferenceInvalid ? 'Vérifiez les bornes de l’intervalle.' : undefined,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const result: LabResult = {
      id: createId(),
      marker: searchable(label),
      label,
      value: value!,
      unit: read('unit'),
      referenceLow: low,
      referenceHigh: high,
      date: read('date') || health.today,
      laboratory: read('laboratory'),
    };
    updateEntries((current) => ({ labResults: [...current.labResults, result] }));
    toast('Résultat enregistré');
    onClose();
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <TextField
        label="Analyse"
        name="label"
        maxLength={80}
        error={errors.label}
        hint="Comme sur le compte rendu : Ferritine, Glycémie à jeun…"
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Valeur" name="value" inputMode="decimal" error={errors.value} />
        <TextField label="Unité" name="unit" maxLength={20} hint="µg/L, g/L…" />
        <TextField label="Référence basse" name="low" inputMode="decimal" />
        <TextField label="Référence haute" name="high" inputMode="decimal" />
      </div>
      {errors.reference && <Notice tone="danger">{errors.reference}</Notice>}
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Date du prélèvement"
          name="date"
          type="date"
          defaultValue={health.today}
          max={health.today}
        />
        <TextField label="Laboratoire" name="laboratory" maxLength={80} />
      </div>
      <div className="flex justify-end">
        <Button type="submit">Enregistrer</Button>
      </div>
    </form>
  );
}

function LabsTab() {
  const { health } = useHealth();
  const toast = useToast();
  const [selected, setSelected] = useState<string>();
  const [isAdding, setIsAdding] = useState(false);
  // Résultats triés par date : le dernier de chaque marqueur l'emporte.
  const latest = [
    ...new Map(health.labResults.map((result) => [result.marker, result])).values(),
  ].sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  const current = latest.find((result) => result.marker === selected) ?? latest[0];
  const addButton = (
    <Button size="sm" onClick={() => setIsAdding(true)}>
      <Plus className="size-4" aria-hidden />
      Ajouter
    </Button>
  );
  const dialog = (
    <Dialog title="Ajouter un résultat" isOpen={isAdding} onClose={() => setIsAdding(false)}>
      <LabForm onClose={() => setIsAdding(false)} />
    </Dialog>
  );
  if (!current) {
    return (
      <Card>
        <EmptyState title="Aucune analyse" action={addButton}>
          Recopiez les résultats de votre compte rendu. La lecture automatique des PDF viendra plus
          tard.
        </EmptyState>
        {dialog}
      </Card>
    );
  }
  // Seuls des résultats de même unité sont comparables.
  const history = health.labResults
    .filter((result) => result.marker === current.marker && result.unit === current.unit)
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
          description="Le plus récent de chaque analyse"
          action={addButton}
        />
        {dialog}
        <ul className="-mx-2">
          {latest.map((result) => (
            <li key={result.marker}>
              <button
                type="button"
                aria-pressed={result.marker === current.marker}
                onClick={() => setSelected(result.marker)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-control px-2 py-2.5 text-left text-sm hover:bg-canvas',
                  result.marker === current.marker && 'bg-sage-soft',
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
        <CardHeader
          title={current.label}
          description={[formatDay.medium(current.date), current.laboratory]
            .filter(Boolean)
            .join(', ')}
          action={
            <IconButton
              label={`Supprimer : ${current.label} du ${formatDay.medium(current.date)}`}
              onClick={() => {
                updateEntries((entries) => ({
                  labResults: entries.labResults.filter((item) => item.id !== current.id),
                }));
                toast('Résultat supprimé');
              }}
            >
              <Trash2 className="size-4" aria-hidden />
            </IconButton>
          }
        />
        <Metric
          value={formatNumber(current.value, digits(current))}
          unit={current.unit}
          size="lg"
        />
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
            items={[{ label: 'Intervalle du laboratoire', value: referenceText(current) }]}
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

function PressureForm({ onClose }: { onClose: () => void }) {
  const { health } = useHealth();
  const toast = useToast();
  const [error, setError] = useState<string>();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const systolic = parseNumber(String(form.get('systolic')));
    const diastolic = parseNumber(String(form.get('diastolic')));
    if (!systolic || !diastolic || systolic > 300 || diastolic < 20 || diastolic >= systolic) {
      setError(
        'Indiquez les deux valeurs en mmHg, la plus haute en premier : 120 et 80, pas 12/8.',
      );
      return;
    }
    const measure = {
      id: createId(),
      date: String(form.get('date')) || health.today,
      systolic,
      diastolic,
    };
    updateEntries((current) => ({ bloodPressure: [...current.bloodPressure, measure] }));
    toast('Tension enregistrée');
    onClose();
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <TextField
        label="Date"
        name="date"
        type="date"
        defaultValue={health.today}
        max={health.today}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Systolique (mmHg)" name="systolic" inputMode="numeric" />
        <TextField label="Diastolique (mmHg)" name="diastolic" inputMode="numeric" />
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="flex justify-end">
        <Button type="submit">Enregistrer</Button>
      </div>
    </form>
  );
}

function PressureTab() {
  const { health } = useHealth();
  const [isAdding, setIsAdding] = useState(false);
  const add = (
    <Button size="sm" onClick={() => setIsAdding(true)}>
      <Plus className="size-4" aria-hidden />
      Ajouter
    </Button>
  );
  return (
    <Card>
      {health.bloodPressure.length ? (
        <>
          <CardHeader title="Tension artérielle" action={add} />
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
          <ul className="mt-5 divide-y divide-line text-sm">
            {health.bloodPressure
              .slice(-5)
              .reverse()
              .map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-1.5">
                  <span className="flex-1">{formatDay.medium(item.date)}</span>
                  <span className="font-semibold tabular-nums">
                    {item.systolic} / {item.diastolic} mmHg
                  </span>
                  <IconButton
                    label={`Supprimer la tension du ${formatDay.medium(item.date)}`}
                    onClick={() =>
                      updateEntries((current) => ({
                        bloodPressure: current.bloodPressure.filter(({ id }) => id !== item.id),
                      }))
                    }
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </IconButton>
                </li>
              ))}
          </ul>
        </>
      ) : (
        <EmptyState title="Aucune tension enregistrée" action={add}>
          Notez les deux valeurs affichées par votre tensiomètre.
        </EmptyState>
      )}
      <Dialog title="Ajouter une tension" isOpen={isAdding} onClose={() => setIsAdding(false)}>
        <PressureForm onClose={() => setIsAdding(false)} />
      </Dialog>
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
      {tab === 'labs' && <LabsTab />}
      {tab === 'journal' && <JournalTab />}
      {tab === 'care' && <CareTab />}
      {tab === 'pressure' && <PressureTab />}
    </>
  );
}
