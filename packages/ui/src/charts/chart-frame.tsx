'use client';

import { ChartLine, Table2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '../button';
import { DataTable } from '../table';

export interface Series {
  key: string;
  label: string;
  color: string;
}

export interface ChartRow {
  /** Libellé complet, repris dans l'infobulle et le tableau. */
  label: string;
  /** Libellé court pour l'axe. */
  tick: string;
  values: Record<string, number | null>;
}

export function Legend({ series }: { series: Series[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {series.map((item) => (
        <li key={item.key} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-sm" style={{ background: item.color }} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

export function ChartTooltip({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; value: string; color?: string }[];
}) {
  return (
    <div className="rounded-control border border-line bg-surface px-3 py-2 text-xs shadow-overlay">
      <p className="mb-1 font-semibold">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-1.5">
          {row.color && (
            <span aria-hidden className="h-0.5 w-3" style={{ background: row.color }} />
          )}
          <span className="font-semibold tabular-nums">{row.value}</span>
          <span className="text-muted">{row.label}</span>
        </p>
      ))}
    </div>
  );
}

/** Cadre commun : légende et bascule vers un tableau équivalent, accessible sans la vue. */
export function ChartFrame({
  description,
  series,
  rows,
  format,
  height = 240,
  note,
  children,
}: {
  /** Résumé lu par les lecteurs d'écran et légende du tableau. */
  description: string;
  series: Series[];
  rows: ChartRow[];
  format: (value: number) => string;
  height?: number;
  /** Ligne de référence, nommée hors du tracé pour ne rien recouvrir. */
  note?: string;
  children: ReactNode;
}) {
  const [showsTable, setShowsTable] = useState(false);
  const hasData = rows.some((row) => series.some((item) => row.values[item.key] != null));
  if (!hasData) {
    return (
      <p
        className="flex items-center justify-center text-sm text-muted"
        style={{ height: height / 2 }}
      >
        Aucune mesure sur cette période.
      </p>
    );
  }
  return (
    <div>
      <div className="mb-2 flex min-h-9 items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {series.length > 1 && <Legend series={series} />}
          {note && (
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <span aria-hidden className="w-4 border-t-2 border-dashed border-muted" />
              {note}
            </p>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="-mr-2 px-2 text-xs text-muted"
          onClick={() => setShowsTable((value) => !value)}
          aria-label={`${showsTable ? 'Afficher le graphique' : 'Afficher le tableau'} : ${description}`}
        >
          {showsTable ? (
            <ChartLine className="size-4" aria-hidden />
          ) : (
            <Table2 className="size-4" aria-hidden />
          )}
          {showsTable ? 'Graphique' : 'Tableau'}
        </Button>
      </div>
      {showsTable ? (
        <div className="overflow-y-auto" style={{ maxHeight: height }}>
          <DataTable
            caption={description}
            rowKey={(row) => row.label}
            rows={[...rows].reverse()}
            columns={[
              { key: 'label', header: 'Date', cell: (row) => row.label },
              ...series.map((item) => ({
                key: item.key,
                header: item.label,
                align: 'right' as const,
                cell: (row: ChartRow) => {
                  const value = row.values[item.key];
                  return value == null ? 'Absent' : format(value);
                },
              })),
            ]}
          />
        </div>
      ) : (
        <div role="img" aria-label={description} style={{ height }}>
          {children}
        </div>
      )}
    </div>
  );
}
