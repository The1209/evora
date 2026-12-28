'use client';

import { Button, EmptyState } from '@health/ui';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { callApi } from './api';
import { openAccountData } from './repository';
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
  const result = await callApi('POST', `auth/${path}`, body);
  return result.isOk ? { isOk: true } : failure(result.code, result.fields as AccountField[]);
}

/** Recharge l'application : aucune donnée du compte précédent ne reste en mémoire. */
const restart = (path: string) => window.location.assign(path);

async function sendThenRestart(path: string, body?: object, target = '/') {
  const result = await send(path, body);
  if (result.isOk) {
    restart(target);
  }
  return result;
}

export const register = (input: { firstName: string; email: string; password: string }) =>
  sendThenRestart('register', input);
export const login = (input: { email: string; password: string }) =>
  sendThenRestart('login', input);
export async function logout() {
  await userStore.flush();
  return sendThenRestart('logout', undefined, '/connexion');
}
export const changePassword = (input: { currentPassword: string; newPassword: string }) =>
  send('password', input);

export async function deleteAccount(password: string) {
  const result = await send('delete-account', { password });
  if (result.isOk) {
    restart('/inscription');
  }
  return result;
}

const AccountContext = createContext<Account | null>(null);

export function useAccount(): Account {
  const account = useContext(AccountContext);
  if (!account) throw new Error('useAccount doit être utilisé sous AccountProvider');
  return account;
}

export function AccountProvider({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: ReactNode;
}) {
  const [state, setState] = useState<Account | 'loading' | 'failed'>('loading');
  useEffect(() => {
    let isCurrent = true;
    void (async () => {
      const result = await callApi<{ user: Account | null }>('GET', 'auth/me');
      if (result.isOk && !result.data.user) return restart('/connexion');
      const user = result.isOk ? result.data.user : null;
      const isLoaded = user !== null && (await openAccountData(user.id));
      if (isCurrent) setState(user && isLoaded ? user : 'failed');
    })();
    return () => {
      isCurrent = false;
    };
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
