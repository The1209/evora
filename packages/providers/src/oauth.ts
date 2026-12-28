import { number, read, text } from '@health/imports';
import { parseJson, ProviderError, send, type Fetch } from './client';
import type { Credentials, OAuthSettings, Provider, Tokens } from './provider';

type OAuthClient = Extract<Credentials, { clientId: string }>;

export const basicAuth = ({ clientId, clientSecret }: OAuthClient) => ({
  authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
});

export function authorizationUrl(
  { authorizeUrl, scope, authorizeParams }: OAuthSettings,
  request: { clientId: string; redirectUri: string; state: string; codeChallenge?: string },
): string {
  const url = new URL(authorizeUrl);
  const params = {
    response_type: 'code',
    client_id: request.clientId,
    redirect_uri: request.redirectUri,
    scope,
    state: request.state,
    ...authorizeParams,
    ...(request.codeChallenge && {
      code_challenge: request.codeChallenge,
      code_challenge_method: 'S256',
    }),
  };
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  return url.toString();
}

async function requestTokens(
  provider: Provider,
  auth: OAuthSettings,
  fetch: Fetch,
  client: OAuthClient,
  params: Record<string, string>,
  refusal: 'invalid_credentials' | 'expired',
): Promise<Tokens> {
  const response = await send(
    fetch,
    auth.tokenUrl,
    {
      form: {
        ...auth.tokenParams,
        ...params,
        ...(auth.clientAuth === 'body' && {
          client_id: client.clientId,
          client_secret: client.clientSecret,
        }),
      },
    },
    auth.clientAuth === 'basic' ? basicAuth(client) : {},
  );
  if (response.status === 429) throw new ProviderError('rate_limited');
  if (response.status >= 500) throw new ProviderError('unavailable');
  if (!response.ok) throw new ProviderError(refusal);
  let body = parseJson(await response.text());
  if (provider.unwrap) {
    try {
      body = provider.unwrap(body);
    } catch (error) {
      if (error instanceof ProviderError && error.code === 'rate_limited') throw error;
      throw new ProviderError(refusal);
    }
  }
  const accessToken = text(read(body, 'access_token'));
  if (!accessToken) throw new ProviderError('unexpected');
  const lifetime = number(read(body, 'expires_in'));
  const accountId = read(body, 'x_user_id');
  return {
    accessToken,
    refreshToken: text(read(body, 'refresh_token')),
    expiresAt: lifetime ? Date.now() + lifetime * 1000 : null,
    ...(accountId !== undefined && { accountId: String(accountId) }),
  };
}

export const exchangeCode = (
  provider: Provider,
  auth: OAuthSettings,
  fetch: Fetch,
  client: OAuthClient,
  request: { code: string; redirectUri: string; codeVerifier: string },
) =>
  requestTokens(
    provider,
    auth,
    fetch,
    client,
    {
      grant_type: 'authorization_code',
      code: request.code,
      redirect_uri: request.redirectUri,
      ...(auth.usesPkce && { code_verifier: request.codeVerifier }),
    },
    'invalid_credentials',
  );

/** Obtient un nouveau jeton d'accès. `expired` si le fournisseur demande une nouvelle connexion. */
export async function renewTokens(
  provider: Provider,
  fetch: Fetch,
  credentials: Credentials,
  tokens: Tokens,
): Promise<Tokens> {
  const { auth } = provider;
  if (auth.kind !== 'oauth') {
    try {
      if (auth.kind === 'api-key' && 'apiKey' in credentials) {
        return await auth.exchange(fetch, credentials.apiKey);
      }
      if (auth.kind === 'password' && 'password' in credentials) {
        return await auth.exchange(fetch, credentials);
      }
      throw new ProviderError('expired');
    } catch (error) {
      if (error instanceof ProviderError && error.code === 'invalid_credentials') {
        throw new ProviderError('expired');
      }
      throw error;
    }
  }
  if (!('clientId' in credentials) || !tokens.refreshToken) throw new ProviderError('expired');
  const renewed = await requestTokens(
    provider,
    auth,
    fetch,
    credentials,
    { grant_type: 'refresh_token', refresh_token: tokens.refreshToken, ...auth.refreshParams },
    'expired',
  );
  // Google ne renvoie pas le jeton de renouvellement : l'ancien reste valable.
  return { ...tokens, ...renewed, refreshToken: renewed.refreshToken ?? tokens.refreshToken };
}
