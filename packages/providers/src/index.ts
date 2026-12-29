import type { SyncedSource } from '@health/types';
import { garmin } from './garmin';
import { googleHealth } from './google-health';
import { oura } from './oura';
import { polar } from './polar';
import type { Provider } from './provider';
import { renpho } from './renpho';
import { strava } from './strava';
import { whoop } from './whoop';
import { withings } from './withings';

export * from './client';
export * from './oauth';
export * from './open-food-facts';
export * from './provider';

export const PROVIDERS: Record<SyncedSource, Provider> = {
  garmin,
  'google-health': googleHealth,
  strava,
  whoop,
  oura,
  withings,
  polar,
  renpho,
};
