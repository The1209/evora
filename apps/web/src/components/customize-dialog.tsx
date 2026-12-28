'use client';

import type { MetricId } from '@health/types';
import { Button, Dialog, IconButton, SelectField } from '@health/ui';
import { ArrowDown, ArrowUp, Maximize2, Minimize2 } from 'lucide-react';
import { updateSettings, useHealth } from '@/data/provider';
import { DEFAULT_SETTINGS, WIDGETS } from '@/data/settings';
import { moveWidget } from '@/data/user-store';
import { METRIC_LIST } from '@/features/metrics';

export function DashboardSettings() {
  const { settings } = useHealth();
  const { widgets, keyMetrics } = settings;
  return (
    <div className="space-y-6">
      <section>
        <h3 className="mb-1 font-semibold">Blocs affichés</h3>
        <ul className="divide-y divide-line">
          {widgets.map((widget, index) => {
            const label = WIDGETS[widget.id];
            const patch = (change: Partial<typeof widget>) =>
              updateSettings((current) => ({
                widgets: current.widgets.map((item) =>
                  item.id === widget.id ? { ...item, ...change } : item,
                ),
              }));
            return (
              <li key={widget.id} className="flex items-center gap-1 py-1.5">
                <label className="flex min-h-10 flex-1 cursor-pointer items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={widget.isVisible}
                    onChange={(event) => patch({ isVisible: event.target.checked })}
                    className="size-4 accent-forest"
                  />
                  {label}
                </label>
                <IconButton
                  label={widget.isWide ? `Réduire : ${label}` : `Élargir : ${label}`}
                  onClick={() => patch({ isWide: !widget.isWide })}
                >
                  {widget.isWide ? (
                    <Minimize2 className="size-4" aria-hidden />
                  ) : (
                    <Maximize2 className="size-4" aria-hidden />
                  )}
                </IconButton>
                <IconButton
                  label={`Monter : ${label}`}
                  disabled={index === 0}
                  onClick={() =>
                    updateSettings((current) => ({
                      widgets: moveWidget(current.widgets, widget.id, -1),
                    }))
                  }
                >
                  <ArrowUp className="size-4" aria-hidden />
                </IconButton>
                <IconButton
                  label={`Descendre : ${label}`}
                  disabled={index === widgets.length - 1}
                  onClick={() =>
                    updateSettings((current) => ({
                      widgets: moveWidget(current.widgets, widget.id, 1),
                    }))
                  }
                >
                  <ArrowDown className="size-4" aria-hidden />
                </IconButton>
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h3 className="mb-3 font-semibold">Indicateurs prioritaires</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {keyMetrics.map((metric, index) => (
            <SelectField
              key={index}
              label={`Indicateur ${index + 1}`}
              value={metric}
              options={METRIC_LIST.filter(
                (item) => item.id === metric || !keyMetrics.includes(item.id),
              ).map((item) => ({ value: item.id, label: item.label }))}
              onChange={(event) => {
                const next = event.target.value as MetricId;
                updateSettings((current) => ({
                  keyMetrics: current.keyMetrics.map((item, i) => (i === index ? next : item)),
                }));
              }}
            />
          ))}
        </div>
      </section>
      <Button
        variant="secondary"
        onClick={() =>
          updateSettings(() => ({
            widgets: DEFAULT_SETTINGS.widgets,
            keyMetrics: DEFAULT_SETTINGS.keyMetrics,
          }))
        }
      >
        Rétablir la disposition d’origine
      </Button>
    </div>
  );
}

export function CustomizeDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return (
    <Dialog title="Personnaliser le tableau de bord" isOpen={isOpen} onClose={onClose}>
      <DashboardSettings />
    </Dialog>
  );
}
