'use client';

import { ageOn } from '@health/analytics';
import {
  Button,
  Card,
  CardHeader,
  DataList,
  Dialog,
  Notice,
  SegmentedControl,
  Switch,
  TextField,
  useToast,
} from '@health/ui';
import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { DashboardSettings } from '@/components/customize-dialog';
import { PageHeader } from '@/components/page-header';
import { updateSettings, useHealth } from '@/data/provider';
import {
  DATA_CATEGORIES,
  NOTIFICATION_KINDS,
  type DataCategory,
  type NotificationKind,
} from '@/data/settings';
import { userStore } from '@/data/user-store';
import { downloadFile } from '@/lib/download';

export function SettingsView() {
  const { health, entries, settings } = useHealth();
  const toast = useToast();
  const [isDeleting, setIsDeleting] = useState(false);
  const { profile } = health;
  return (
    <>
      <PageHeader title="Paramètres" />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profil" />
          <TextField
            label="Prénom"
            maxLength={40}
            value={settings.firstName ?? ''}
            placeholder={profile.firstName}
            hint="Utilisé pour la salutation."
            onChange={(event) =>
              updateSettings(() => ({ firstName: event.target.value.trimStart() || null }))
            }
          />
          <div className="mt-5">
            <DataList
              items={[
                { label: 'Taille', value: `${profile.heightCm} cm` },
                { label: 'Âge', value: `${ageOn(profile.birthDate, health.today)} ans` },
                { label: 'Fréquence cardiaque maximale', value: `${profile.maxHeartRate} bpm` },
                { label: 'Fuseau horaire', value: profile.timeZone },
                { label: 'Langue', value: 'Français' },
              ]}
            />
          </div>
          <p className="mt-4 text-xs text-muted">
            Profil fictif de la démonstration, modifiable avec les comptes (version 0.2).
          </p>
        </Card>

        <Card>
          <CardHeader title="Unités" />
          <SegmentedControl
            label="Unités de mesure"
            value={settings.units}
            options={[
              { value: 'metric', label: 'Kilogrammes, kilomètres' },
              { value: 'imperial', label: 'Livres, miles' },
            ]}
            onChange={(units) => updateSettings(() => ({ units }))}
          />
        </Card>

        <Card>
          <div id="analyses" className="scroll-mt-6">
            <CardHeader
              title="Données utilisées par les questions et relations"
              description="Les calculs ont lieu dans ce navigateur. Une catégorie désactivée n’est plus consultée."
            />
          </div>
          <div className="divide-y divide-line">
            {(Object.keys(DATA_CATEGORIES) as DataCategory[]).map((category) => (
              <Switch
                key={category}
                label={DATA_CATEGORIES[category]}
                checked={settings.analysis[category]}
                onChange={(checked) =>
                  updateSettings((current) => ({
                    analysis: { ...current.analysis, [category]: checked },
                  }))
                }
              />
            ))}
          </div>
        </Card>

        <Card>
          <div id="notifications" className="scroll-mt-6">
            <CardHeader title="Notifications" description="Affichées dans l’application" />
          </div>
          <div className="divide-y divide-line">
            {(Object.keys(NOTIFICATION_KINDS) as NotificationKind[]).map((kind) => (
              <Switch
                key={kind}
                label={NOTIFICATION_KINDS[kind]}
                checked={settings.notifications[kind]}
                onChange={(checked) =>
                  updateSettings((current) => ({
                    notifications: { ...current.notifications, [kind]: checked },
                  }))
                }
              />
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">
            E-mail, notifications push, horaires et périodes silencieuses demandent un serveur : ils
            viendront plus tard.
          </p>
        </Card>

        <Card>
          <CardHeader title="Tableau de bord" />
          <DashboardSettings />
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Vos saisies"
              description="Repas, ressentis, objectifs, notes et réglages"
            />
            <Notice className="mb-4">
              Elles sont stockées en clair dans ce navigateur. Les effacer du navigateur les
              supprime définitivement.
            </Notice>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  downloadFile(
                    `saisies-${health.today}.json`,
                    JSON.stringify({ format: 1, entries, settings }, null, 2),
                    'application/json',
                  );
                  toast('Saisies exportées');
                }}
              >
                <Download className="size-4" aria-hidden />
                Exporter
              </Button>
              <Button variant="danger" onClick={() => setIsDeleting(true)}>
                <Trash2 className="size-4" aria-hidden />
                Tout effacer
              </Button>
            </div>
          </Card>
          <Card>
            <CardHeader title="Compte et sécurité" />
            <p className="text-sm">
              Cette version n’a pas de compte. Mot de passe, double authentification, sessions et
              suppression de compte arriveront avec le serveur.
            </p>
          </Card>
        </div>
      </div>
      <Dialog
        title="Effacer toutes vos saisies ?"
        isOpen={isDeleting}
        onClose={() => setIsDeleting(false)}
      >
        <p className="text-sm">
          Repas, ressentis, symptômes, objectifs, notes et réglages seront supprimés de ce
          navigateur. Cette action est irréversible.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setIsDeleting(false)}>
            Annuler
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              userStore.clear();
              setIsDeleting(false);
              toast('Saisies effacées');
            }}
          >
            Tout effacer
          </Button>
        </div>
      </Dialog>
    </>
  );
}
