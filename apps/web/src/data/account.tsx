'use client';

import { Button, EmptyState } from '@health/ui';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { DEMO_COOKIE } from '@/config/cookies';
import { userStore } from './user-store';

export interface Account {
  id: string;
  email: string;
  firstName: string;
}

export type AccountField = 'email' | 'firstName' | 'password' | 'currentPassword' | 'newPassword';

export interface AccountError {
  isOk: false;
  code: string;
  message: string;
  fields: AccountField[];
}

export type AccountResult = { isOk: true } | AccountError;

const MESSAGES: Record<string, string> = {
  invalid_input: 'Vérifiez les champs signalés.',
  invalid_credentials: 'Adresse e-mail ou mot de passe incorrect.',
  email_taken: 'Un compte existe déjà avec cette adresse.',
  too_many_requests: 'Trop de tentatives. Réessayez dans quinze minutes.',
  signed_out: 'Votre session a expiré. Reconnectez-vous.',
};
const UNAVAILABLE = 'Le service de comptes ne répond pas. Réessayez dans un instant.';

const failure = (code: string, fields: AccountField[] = []): AccountError => ({
  isOk: false,
  code,
  message: MESSAGES[code] ?? UNAVAILABLE,
  fields,
});

async function send(path: string, body?: object): Promise<AccountResult> {
  try {
    const response = await fetch(`/api/auth/${path}`, {
      method: 'POST',
      headers: body && { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    if (response.ok) return { isOk: true };
    if (response.status === 429) return failure('too_many_requests');
    const error = (await response.json()) as { code?: string; fields?: AccountField[] };
    return failure(error.code ?? 'unavailable', error.fields);
  } catch {
    return failure('unavailable');
  }
}

/** Recharge l'application : aucune donnée du compte précédent ne reste en mémoire. */
const restart = (path: string) => window.location.assign(path);

const setDemo = (isDemo: boolean) => {
  document.cookie = `${DEMO_COOKIE}=1; path=/; samesite=lax; max-age=${isDemo ? 31_536_000 : 0}`;
};

async function sendThenRestart(path: string, body?: object, target = '/') {
  const result = await send(path, body);
  if (result.isOk) {
    setDemo(false);
    restart(target);
  }
  return result;
}

export const register = (input: { firstName: string; email: string; password: string }) =>
  sendThenRestart('register', input);
export const login = (input: { email: string; password: string }) =>
  sendThenRestart('login', input);
export const logout = () => sendThenRestart('logout', undefined, '/connexion');
export const changePassword = (input: { currentPassword: string; newPassword: string }) =>
  send('password', input);

export async function deleteAccount(password: string) {
  const result = await send('delete-account', { password });
  if (result.isOk) {
    userStore.clear();
    restart('/inscription');
  }
  return result;
}

export function openDemo() {
  setDemo(true);
  restart('/');
}

const AccountContext = createContext<Account | null>(null);

/** Compte connecté, ou `null` pendant la démonstration. */
export const useAccount = () => useContext(AccountContext);

export function AccountProvider({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: ReactNode;
}) {
  const [state, setState] = useState<Account | null | 'loading' | 'failed'>('loading');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/auth/me', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Service de comptes indisponible');
        const { user } = (await response.json()) as { user: Account | null };
        const isDemo = document.cookie.includes(`${DEMO_COOKIE}=1`);
        if (!user && !isDemo) return restart('/connexion');
        userStore.open(user?.id ?? null);
        setState(user);
      })
      .catch(() => {
        if (!controller.signal.aborted) setState('failed');
      });
    return () => controller.abort();
  }, []);
  if (state === 'loading') return fallback;
  if (state === 'failed') {
    return (
      <main className="mx-auto max-w-xl px-4 py-20">
        <EmptyState
          title="Votre compte est momentanément inaccessible"
          action={<Button onClick={() => window.location.reload()}>Réessayer</Button>}
        >
          {UNAVAILABLE}
        </EmptyState>
      </main>
    );
  }
  return <AccountContext value={state}>{children}</AccountContext>;
}
