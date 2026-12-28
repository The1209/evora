/**
 * Catalogue déclaratif des intégrations. Il décrit ce qui est souhaité et à quelles conditions ;
 * il ne contient aucun connecteur fonctionnel en v0.1.0.
 */
export const CONNECTOR_CATEGORIES = {
  watch: 'Montres et capteurs',
  scale: 'Balances',
  sport: 'Sport',
  nutrition: 'Nutrition',
  platform: 'Plateformes de santé',
  medical: 'Santé médicale',
  file: 'Import manuel',
  custom: 'Sources personnalisées',
} as const;

export type ConnectorCategory = keyof typeof CONNECTOR_CATEGORIES;

/** `available` est réservé aux connecteurs développés et testés. */
export type ConnectorAvailability = 'available' | 'planned' | 'restricted' | 'unavailable';

export type ConnectionMethod =
  'oauth' | 'partner' | 'mobile-app' | 'file' | 'open-api' | 'custom' | 'unknown';

export interface ConnectorDefinition {
  id: string;
  name: string;
  category: ConnectorCategory;
  description: string;
  data: string[];
  availability: ConnectorAvailability;
  method: ConnectionMethod;
  /** Condition d'accès ou contrainte connue. */
  constraint: string;
  /** Solution de repli autorisée. */
  alternative?: string;
  /** Vrai si les conditions ont été recherchées ; faux si elles restent à vérifier. */
  isVerified: boolean;
  targetVersion?: string;
}

type Options = Partial<Pick<ConnectorDefinition, 'alternative' | 'isVerified' | 'targetVersion'>>;

const define = (
  id: string,
  name: string,
  category: ConnectorCategory,
  availability: ConnectorAvailability,
  method: ConnectionMethod,
  description: string,
  data: string[],
  constraint: string,
  options: Options = {},
): ConnectorDefinition => ({
  id,
  name,
  category,
  availability,
  method,
  description,
  data,
  constraint,
  isVerified: false,
  ...options,
});

const TO_CHECK = "Conditions d'accès officielles à vérifier avant tout développement.";

export const CONNECTORS: ConnectorDefinition[] = [
  define(
    'garmin',
    'Garmin Connect',
    'watch',
    'restricted',
    'partner',
    'Montres, capteurs et balances Index.',
    ['Activités', 'Sommeil', 'VFC', 'Stress', 'Body Battery', 'Poids'],
    "L'API santé est réservée aux entreprises approuvées par Garmin.",
    {
      alternative: 'Import des fichiers FIT exportés depuis Garmin Connect.',
      isVerified: true,
      targetVersion: '0.3',
    },
  ),
  define(
    'apple-watch',
    'Apple Watch',
    'watch',
    'planned',
    'mobile-app',
    'Données de la montre, transmises par Apple Santé.',
    ['Activités', 'Fréquence cardiaque', 'Sommeil'],
    'Passe par HealthKit : une application iOS est nécessaire.',
    { alternative: "Import de l'export Apple Santé." },
  ),
  define(
    'whoop',
    'WHOOP',
    'watch',
    'planned',
    'oauth',
    'Bracelet de suivi de la récupération.',
    ['Récupération', 'Sommeil', 'Effort', 'VFC'],
    'API officielle OAuth 2.0 ; un abonnement WHOOP actif est requis.',
    { isVerified: true, targetVersion: '0.3' },
  ),
  define(
    'oura',
    'Oura Ring',
    'watch',
    'planned',
    'oauth',
    'Bague de suivi du sommeil.',
    ['Sommeil', 'VFC', 'Température'],
    TO_CHECK,
  ),
  define(
    'fitbit',
    'Fitbit',
    'watch',
    'planned',
    'oauth',
    'Montres et bracelets Fitbit.',
    ['Activités', 'Sommeil', 'Fréquence cardiaque'],
    "L'ancienne API Fitbit est remplacée par l'API Google Health.",
    { isVerified: true },
  ),
  define(
    'polar',
    'Polar',
    'watch',
    'planned',
    'oauth',
    'Montres et ceintures cardiaques.',
    ['Activités', 'Fréquence cardiaque', 'Sommeil'],
    TO_CHECK,
  ),
  define(
    'suunto',
    'Suunto',
    'watch',
    'planned',
    'partner',
    'Montres de sport outdoor.',
    ['Activités', 'Sommeil'],
    TO_CHECK,
  ),
  define(
    'coros',
    'COROS',
    'watch',
    'planned',
    'partner',
    "Montres d'endurance.",
    ['Activités', 'Sommeil'],
    TO_CHECK,
  ),
  define(
    'samsung-health',
    'Samsung Health',
    'watch',
    'planned',
    'mobile-app',
    'Montres et téléphones Samsung.',
    ['Activités', 'Sommeil', 'Fréquence cardiaque'],
    'Nécessite une application Android ; passage par Health Connect à étudier.',
  ),

  define(
    'renpho',
    'RENPHO',
    'scale',
    'restricted',
    'unknown',
    'Balances à impédancemétrie.',
    ['Poids', 'Masse grasse', 'Masse maigre'],
    "Aucune API publique officielle n'a été trouvée.",
    {
      alternative: 'RENPHO écrit dans Apple Santé : import possible par ce biais.',
      isVerified: true,
      targetVersion: '0.3',
    },
  ),
  define(
    'withings',
    'Withings',
    'scale',
    'planned',
    'oauth',
    'Balances, tensiomètres et capteurs.',
    ['Poids', 'Composition corporelle', 'Tension'],
    TO_CHECK,
    { targetVersion: '0.3' },
  ),
  define(
    'garmin-index',
    'Garmin Index',
    'scale',
    'restricted',
    'partner',
    'Balances connectées Garmin.',
    ['Poids', 'Composition corporelle'],
    'Mêmes conditions que Garmin Connect.',
    { isVerified: true },
  ),
  define(
    'eufy',
    'Eufy',
    'scale',
    'planned',
    'unknown',
    'Balances connectées.',
    ['Poids', 'Composition corporelle'],
    TO_CHECK,
  ),

  define(
    'apple-health',
    'Apple Santé',
    'platform',
    'planned',
    'file',
    "Données de santé de l'iPhone.",
    ['Activités', 'Sommeil', 'Poids', 'Fréquence cardiaque'],
    "HealthKit n'est pas accessible depuis le web : synchronisation automatique réservée à une application iOS.",
    { alternative: "Import de l'archive d'export d'Apple Santé.", targetVersion: '0.3' },
  ),
  define(
    'health-connect',
    'Android Health Connect',
    'platform',
    'planned',
    'mobile-app',
    'Données de santé Android.',
    ['Activités', 'Sommeil', 'Poids'],
    'Nécessite une application Android intermédiaire.',
  ),

  define(
    'strava',
    'Strava',
    'sport',
    'restricted',
    'oauth',
    'Activités et itinéraires.',
    ['Activités', 'Tracés GPS'],
    "Abonnement requis pour l'API standard. Les conditions restreignent l'usage des données par une IA.",
    { alternative: 'Import de fichiers FIT ou GPX, sans restriction de Strava.', isVerified: true },
  ),
  define(
    'trainingpeaks',
    'TrainingPeaks',
    'sport',
    'planned',
    'partner',
    "Planification de l'entraînement.",
    ['Activités', 'Charge'],
    TO_CHECK,
  ),
  define(
    'komoot',
    'Komoot',
    'sport',
    'planned',
    'partner',
    'Itinéraires outdoor.',
    ['Tracés GPS'],
    TO_CHECK,
    { alternative: 'Import de fichiers GPX.' },
  ),

  define(
    'myfitnesspal',
    'MyFitnessPal',
    'nutrition',
    'unavailable',
    'partner',
    'Journal alimentaire.',
    ['Repas', 'Calories', 'Macronutriments'],
    "L'accès à l'API est fermé aux nouvelles demandes.",
    { isVerified: true },
  ),
  define(
    'yazio',
    'Yazio',
    'nutrition',
    'planned',
    'unknown',
    'Journal alimentaire.',
    ['Repas', 'Calories'],
    TO_CHECK,
  ),
  define(
    'cronometer',
    'Cronometer',
    'nutrition',
    'planned',
    'file',
    'Suivi des micronutriments.',
    ['Repas', 'Vitamines', 'Minéraux'],
    TO_CHECK,
  ),
  define(
    'fatsecret',
    'FatSecret',
    'nutrition',
    'planned',
    'oauth',
    'Base alimentaire et journal.',
    ['Aliments', 'Repas'],
    TO_CHECK,
  ),
  define(
    'open-food-facts',
    'Open Food Facts',
    'nutrition',
    'planned',
    'open-api',
    'Base ouverte de produits alimentaires.',
    ['Aliments', 'Codes-barres'],
    "Données ouvertes, avec attribution et limites d'appels à respecter.",
    { targetVersion: '0.4' },
  ),

  define(
    'laboratory',
    'Résultats de laboratoire',
    'medical',
    'planned',
    'file',
    'Comptes rendus en PDF ou en image.',
    ['Résultats biologiques'],
    'Extraction à valider systématiquement avant enregistrement.',
    { targetVersion: '0.4' },
  ),
  define(
    'blood-pressure',
    'Tensiomètres connectés',
    'medical',
    'planned',
    'unknown',
    'Mesures de tension artérielle.',
    ['Tension'],
    "Dépend du fabricant de l'appareil.",
  ),
  define(
    'thermometer',
    'Thermomètres connectés',
    'medical',
    'planned',
    'unknown',
    'Mesures de température.',
    ['Température'],
    "Dépend du fabricant de l'appareil.",
  ),

  define(
    'sport-files',
    'Fichiers FIT, GPX et TCX',
    'file',
    'planned',
    'file',
    'Séances exportées par la plupart des montres.',
    ['Activités', 'Tracés GPS', 'Fréquence cardiaque'],
    'Aucune autorisation externe nécessaire.',
    { targetVersion: '0.2' },
  ),
  define(
    'table-files',
    'Fichiers CSV, JSON et Excel',
    'file',
    'planned',
    'file',
    'Mesures tabulaires avec correspondance des colonnes.',
    ['Toutes mesures'],
    'Aucune autorisation externe nécessaire.',
    { targetVersion: '0.2' },
  ),

  define(
    'rest-api',
    'API REST personnalisée',
    'custom',
    'planned',
    'custom',
    'Interrogation périodique de votre propre service.',
    ['Toutes mesures'],
    'HTTPS obligatoire, adresses internes refusées.',
    { targetVersion: '0.3' },
  ),
  define(
    'webhook',
    'Webhook entrant',
    'custom',
    'planned',
    'custom',
    'Réception de mesures signées.',
    ['Toutes mesures'],
    'Signature des messages obligatoire.',
    { targetVersion: '0.3' },
  ),
];

export const AVAILABILITY_LABELS: Record<ConnectorAvailability, string> = {
  available: 'Disponible',
  planned: 'Prévu',
  restricted: 'Accès restreint',
  unavailable: 'Non disponible',
};

export const METHOD_LABELS: Record<ConnectionMethod, string> = {
  oauth: 'Autorisation OAuth',
  partner: 'Programme partenaire',
  'mobile-app': 'Application mobile',
  file: 'Import de fichier',
  'open-api': 'API ouverte',
  custom: 'Configuration manuelle',
  unknown: 'À déterminer',
};

export function searchConnectors(
  query: string,
  category: ConnectorCategory | 'all',
): ConnectorDefinition[] {
  const normalize = (text: string) =>
    text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const needle = normalize(query.trim());
  return CONNECTORS.filter(
    (connector) =>
      (category === 'all' || connector.category === category) &&
      normalize([connector.name, connector.description, ...connector.data].join(' ')).includes(
        needle,
      ),
  );
}
