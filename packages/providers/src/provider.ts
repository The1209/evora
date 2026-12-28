import type { Collector } from '@health/imports';
import type { ActivitySample, DayKey, SyncedSource } from '@health/types';
import type { Fetch, ProviderClient } from './client';

export type Credentials = { apiKey: string } | { clientId: string; clientSecret: string };

export interface Tokens {
  accessToken: string;
  refreshToken: string | null;
  /** Millisecondes depuis 1970. `null` : durée non annoncée. */
  expiresAt: number | null;
  /** Identifiant du compte chez le fournisseur, s'il est nécessaire pour révoquer l'accès. */
  accountId?: string;
}

/** Séance dont le détail (tracé, fréquence cardiaque) demande un appel de plus. */
export interface PendingDetail {
  id: string;
  /** Clé de la séance dans le compte. */
  key: string;
}

export interface StepContext {
  client: ProviderClient;
  /** Bornes incluses. */
  from: DayKey;
  to: DayKey;
  timeZone: string;
  collector: Collector;
  addDetail(detail: PendingDetail): void;
}

/** Une étape échoue sans empêcher les autres : une montre sans VFC synchronise quand même le reste. */
export interface SyncStep {
  id: string;
  label: string;
  /** Période maximale acceptée par le service en un appel. */
  windowDays: number;
  run(context: StepContext): Promise<void>;
}

export interface ActivityDetail {
  samples: ActivitySample[];
  heartRateHistogram: [number, number][] | null;
}

export interface OAuthSettings {
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  /** Uniquement si le fournisseur documente PKCE. */
  usesPkce?: boolean;
  authorizeParams?: Record<string, string>;
  tokenParams?: Record<string, string>;
  /** Certains fournisseurs exigent `scope` au renouvellement. */
  refreshParams?: Record<string, string>;
  clientAuth: 'basic' | 'body';
}

export interface Provider {
  id: SyncedSource;
  baseUrl: string;
  /** Profondeur du premier chargement. */
  historyDays: number;
  pacingMs: number;
  /** Clé personnelle échangée contre un jeton, ou autorisation OAuth 2. */
  auth:
    | { kind: 'api-key'; exchange(fetch: Fetch, apiKey: string): Promise<Tokens> }
    | ({ kind: 'oauth' } & OAuthSettings);
  unwrap?(body: unknown): unknown;
  /** Étape obligatoire avant la première lecture. */
  register?(client: ProviderClient): Promise<void>;
  /** Révoque l'accès chez le fournisseur. L'échec est toléré : les jetons sont effacés dans tous les cas. */
  revoke?(fetch: Fetch, credentials: Credentials, tokens: Tokens): Promise<void>;
  steps: SyncStep[];
  readDetail?(client: ProviderClient, detail: PendingDetail): Promise<ActivityDetail | null>;
}
