import type { StaticImageData } from 'next/image';
import appleHealth from '@/assets/logos/apple-health.webp';
import appleWatch from '@/assets/logos/apple-watch.webp';
import coros from '@/assets/logos/coros.webp';
import cronometer from '@/assets/logos/cronometer.webp';
import eufy from '@/assets/logos/eufy.webp';
import fatsecret from '@/assets/logos/fatsecret.webp';
import garmin from '@/assets/logos/garmin.webp';
import googleHealth from '@/assets/logos/google-health.webp';
import healthConnect from '@/assets/logos/health-connect.webp';
import komoot from '@/assets/logos/komoot.webp';
import myfitnesspal from '@/assets/logos/myfitnesspal.webp';
import openFoodFacts from '@/assets/logos/open-food-facts.webp';
import oura from '@/assets/logos/oura.webp';
import polar from '@/assets/logos/polar.webp';
import renpho from '@/assets/logos/renpho.webp';
import samsungHealth from '@/assets/logos/samsung-health.webp';
import strava from '@/assets/logos/strava.webp';
import suunto from '@/assets/logos/suunto.webp';
import trainingpeaks from '@/assets/logos/trainingpeaks.webp';
import virtuafood from '@/assets/logos/virtuafood.webp';
import whoop from '@/assets/logos/whoop.webp';
import withings from '@/assets/logos/withings.webp';
import yazio from '@/assets/logos/yazio.webp';

/** Icônes officielles des applications, par connecteur. Origine : docs/design-system/images.md. */
export const LOGOS: Record<string, StaticImageData> = {
  'apple-health': appleHealth,
  'apple-watch': appleWatch,
  coros,
  cronometer,
  eufy,
  fatsecret,
  garmin,
  'google-health': googleHealth,
  'health-connect': healthConnect,
  komoot,
  myfitnesspal,
  'open-food-facts': openFoodFacts,
  oura,
  polar,
  renpho,
  'samsung-health': samsungHealth,
  strava,
  suunto,
  trainingpeaks,
  virtuafood,
  whoop,
  withings,
  yazio,
  'garmin-index': garmin,
};
