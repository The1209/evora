'use client';

import { Button, Notice, TextField } from '@health/ui';
import Link from 'next/link';
import { useState, type FormEvent, type ReactNode } from 'react';
import { NEW_PASSWORD_ERROR, NEW_PASSWORD_HINT, PasswordField } from '@/components/password-field';
import {
  login,
  openDemo,
  register,
  type AccountError,
  type AccountField,
  type AccountResult,
} from '@/data/account';

function AuthForm({
  title,
  description,
  submitLabel,
  onSubmit,
  children,
  footer,
}: {
  title: string;
  description: string;
  submitLabel: string;
  onSubmit: (values: Record<string, string>) => Promise<AccountResult>;
  children: (hasError: (field: AccountField) => boolean) => ReactNode;
  footer: ReactNode;
}) {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<AccountError | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setIsPending(true);
    setError(null);
    const result = await onSubmit(values);
    // En cas de succès, la page se recharge : le bouton reste inactif d'ici là.
    if (result.isOk) return;
    setError(result);
    setIsPending(false);
  }

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-muted">{description}</p>
      {/* method="post" : sans JavaScript, le mot de passe n'apparaît jamais dans l'adresse. */}
      <form method="post" onSubmit={submit} className="mt-7 space-y-5" noValidate>
        <div role="alert">{error && <Notice tone="danger" title={error.message} />}</div>
        {children((field) => error?.fields.includes(field) ?? false)}
        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? 'Un instant…' : submitLabel}
        </Button>
      </form>
      <div className="mt-6 text-sm">{footer}</div>
      <div className="mt-6 border-t border-line pt-6">
        <Button variant="secondary" className="w-full" onClick={openDemo}>
          Voir la démonstration sans compte
        </Button>
      </div>
    </>
  );
}

const linkClass = 'font-semibold text-forest underline underline-offset-4';

export function LoginView() {
  return (
    <AuthForm
      title="Se connecter"
      description="Accédez à votre suivi de santé et de sport."
      submitLabel="Se connecter"
      onSubmit={({ email = '', password = '' }) => login({ email, password })}
      footer={
        <>
          <p>
            Pas encore de compte ?{' '}
            <Link href="/inscription" className={linkClass}>
              Créer un compte
            </Link>
          </p>
          <p className="mt-3 text-muted">
            La réinitialisation d’un mot de passe oublié n’est pas encore disponible.
          </p>
        </>
      }
    >
      {(hasError) => (
        <>
          <TextField
            label="Adresse e-mail"
            name="email"
            type="email"
            autoComplete="username"
            required
            error={
              hasError('email')
                ? 'Saisissez une adresse complète, comme nom@exemple.fr.'
                : undefined
            }
          />
          <PasswordField
            label="Mot de passe"
            name="password"
            autoComplete="current-password"
            error={hasError('password') ? 'Saisissez votre mot de passe.' : undefined}
          />
        </>
      )}
    </AuthForm>
  );
}

export function RegisterView() {
  return (
    <AuthForm
      title="Créer un compte"
      description="Votre suivi de santé et de sport, réuni au même endroit."
      submitLabel="Créer mon compte"
      onSubmit={({ firstName = '', email = '', password = '' }) =>
        register({ firstName, email, password })
      }
      footer={
        <p>
          Déjà un compte ?{' '}
          <Link href="/connexion" className={linkClass}>
            Se connecter
          </Link>
        </p>
      }
    >
      {(hasError) => (
        <>
          <TextField
            label="Prénom"
            name="firstName"
            autoComplete="given-name"
            maxLength={40}
            required
            error={hasError('firstName') ? 'Indiquez votre prénom.' : undefined}
          />
          <TextField
            label="Adresse e-mail"
            name="email"
            type="email"
            autoComplete="username"
            required
            error={
              hasError('email')
                ? 'Saisissez une adresse complète, comme nom@exemple.fr.'
                : undefined
            }
          />
          <PasswordField
            label="Mot de passe"
            name="password"
            autoComplete="new-password"
            hint={NEW_PASSWORD_HINT}
            error={hasError('password') ? NEW_PASSWORD_ERROR : undefined}
          />
        </>
      )}
    </AuthForm>
  );
}
