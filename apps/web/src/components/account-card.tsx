'use client';

import { Button, buttonClass, Card, CardHeader, Dialog, Notice, useToast } from '@health/ui';
import Link from 'next/link';
import { useState, type FormEvent, type ReactNode } from 'react';
import {
  changePassword,
  deleteAccount,
  logout,
  useAccount,
  type AccountError,
  type AccountField,
  type AccountResult,
} from '@/data/account';
import { NEW_PASSWORD_ERROR, NEW_PASSWORD_HINT, PasswordField } from './password-field';

/** Formulaire de confirmation : mot de passe demandé, erreurs du serveur affichées. */
function AccountForm({
  submitLabel,
  isDanger = false,
  onSubmit,
  onDone,
  onCancel,
  children,
}: {
  submitLabel: string;
  isDanger?: boolean;
  onSubmit: (values: Record<string, string>) => Promise<AccountResult>;
  onDone?: () => void;
  onCancel: () => void;
  children: (hasError: (field: AccountField) => boolean) => ReactNode;
}) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<AccountError | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setIsPending(true);
    const result = await onSubmit(values);
    setIsPending(false);
    if (result.isOk) onDone?.();
    else setError(result);
  }

  // Seul le mot de passe est saisi ici : le message de connexion serait trompeur.
  const message =
    error?.code === 'invalid_credentials' ? 'Mot de passe actuel incorrect.' : error?.message;
  return (
    <form method="post" onSubmit={submit} className="space-y-5" noValidate>
      <div role="alert">{message && <Notice tone="danger" title={message} />}</div>
      {children((field) => error?.fields.includes(field) ?? false)}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" variant={isDanger ? 'danger' : 'primary'} disabled={isPending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

export function AccountCard() {
  const account = useAccount();
  const toast = useToast();
  const [dialog, setDialog] = useState<'password' | 'delete' | null>(null);
  const close = () => setDialog(null);
  if (!account) {
    return (
      <Card>
        <CardHeader title="Compte et sécurité" description="Vous parcourez la démonstration" />
        <div className="flex flex-wrap gap-2">
          <Link href="/inscription" className={buttonClass()}>
            Créer un compte
          </Link>
          <Link href="/connexion" className={buttonClass({ variant: 'secondary' })}>
            Se connecter
          </Link>
        </div>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader title="Compte et sécurité" description={account.email} />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setDialog('password')}>
          Changer le mot de passe
        </Button>
        <Button
          variant="secondary"
          onClick={async () => {
            const result = await logout();
            if (!result.isOk) toast(result.message);
          }}
        >
          Se déconnecter
        </Button>
        <Button variant="danger" onClick={() => setDialog('delete')}>
          Supprimer le compte
        </Button>
      </div>
      <Dialog title="Changer le mot de passe" isOpen={dialog === 'password'} onClose={close}>
        {dialog === 'password' && (
          <AccountForm
            submitLabel="Enregistrer"
            onCancel={close}
            onSubmit={({ currentPassword = '', newPassword = '' }) =>
              changePassword({ currentPassword, newPassword })
            }
            onDone={() => {
              close();
              toast('Mot de passe changé, autres appareils déconnectés');
            }}
          >
            {(hasError) => (
              <>
                <PasswordField
                  label="Mot de passe actuel"
                  name="currentPassword"
                  autoComplete="current-password"
                  error={hasError('currentPassword') ? 'Saisissez votre mot de passe.' : undefined}
                />
                <PasswordField
                  label="Nouveau mot de passe"
                  name="newPassword"
                  autoComplete="new-password"
                  hint={NEW_PASSWORD_HINT}
                  error={hasError('newPassword') ? NEW_PASSWORD_ERROR : undefined}
                />
              </>
            )}
          </AccountForm>
        )}
      </Dialog>
      <Dialog title="Supprimer votre compte ?" isOpen={dialog === 'delete'} onClose={close}>
        {dialog === 'delete' && (
          <>
            <p className="mb-5 text-sm">
              Votre compte, et vos saisies enregistrées dans ce navigateur, seront supprimés. Cette
              action est irréversible.
            </p>
            <AccountForm
              submitLabel="Supprimer définitivement"
              isDanger
              onCancel={close}
              onSubmit={({ password = '' }) => deleteAccount(password)}
            >
              {(hasError) => (
                <PasswordField
                  label="Mot de passe"
                  name="password"
                  autoComplete="current-password"
                  error={hasError('password') ? 'Saisissez votre mot de passe.' : undefined}
                />
              )}
            </AccountForm>
          </>
        )}
      </Dialog>
    </Card>
  );
}
