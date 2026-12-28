'use client';

import {
  Button,
  Card,
  CardHeader,
  Dialog,
  Notice,
  SegmentedControl,
  Switch,
  TextField,
  useToast,
} from '@health/ui';
import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AccountCard } from '@/components/account-card';
import { DashboardSettings } from '@/components/customize-dialog';
import { PageHeader } from '@/components/page-header';
import { ProfileForm } from '@/components/profile-form';
import { SportProfileForm } from '@/components/sport-profile-form';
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
          <div className="mt-6 border-t border-line pt-5">
            <ProfileForm
              initial={settings.profile}
              submitLabel="Enregistrer le profil"
              onDone={() => toast('Profil enregistré')}
            />
          </div>
          <p className="mt-4 text-xs text-muted">
            Fuseau horaire : {profile.timeZone}, celui de cet appareil.
          </p>
        </Card>

        <Card>
          <CardHeader title="Mes sports" description="Pour des conseils adaptés à votre pratique" />
          <SportProfileForm initial={settings.sport} onDone={() => toast('Sports enregistrés')} />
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
              title="Données utilisées par le coach, les questions et les relations"
              description="Une catégorie désactivée n’est plus consultée, ni transmise à votre assistant."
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
          <CardHeader title="Votre IA" description="Le modèle que vous hébergez" />
          <div className="divide-y divide-line">
            <Switch
              label="Récapitulatif automatique"
              description="Rédigé à l’ouverture du tableau de bord : le matin, dans la journée et le soir."
              checked={settings.isBriefingAutomatic}
              onChange={(isBriefingAutomatic) => updateSettings(() => ({ isBriefingAutomatic }))}
            />
            <Switch
              label="Retenir ce que je lui dis"
              description="Les phrases importantes de vos échanges sont gardées dans Ma mémoire."
              checked={settings.isMemoryActive}
              onChange={(isMemoryActive) => updateSettings(() => ({ isMemoryActive }))}
            />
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
            E-mail, notifications push et périodes silencieuses viendront plus tard.
          </p>
        </Card>

        <Card>
          <CardHeader title="Page Ma forme" />
          <DashboardSettings />
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Vos saisies"
              description="Repas, boissons, ressentis, pesées manuelles, santé, objectifs, notes et réglages"
            />
            <Notice className="mb-4">
              Elles sont enregistrées dans votre compte. Les mesures importées se suppriment source
              par source, dans Sources de données. Vos écrits se gèrent dans Ma mémoire.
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
          <AccountCard />
        </div>
      </div>
      <Dialog
        title="Effacer toutes vos saisies ?"
        isOpen={isDeleting}
        onClose={() => setIsDeleting(false)}
      >
        <p className="text-sm">
          Repas, boissons, ressentis, pesées manuelles, analyses, symptômes, objectifs, notes et
          réglages seront supprimés de votre compte. Vos mesures importées et votre profil restent.
          Cette action est irréversible.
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
