/**
 * Catalogue déclaratif des intégrations. Il décrit ce qui est souhaité et à quelles conditions ;
 * les imports eux-mêmes sont dans `packages/imports`.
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
  /** Étapes pour obtenir le fichier à importer. Présentes si et seulement si l'import existe. */
  guide?: string[];
}

type Options = Partial<
  Pick<ConnectorDefinition, 'alternative' | 'isVerified' | 'targetVersion' | 'guide'>
>;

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
    'available',
    'file',
    'Montres et capteurs Garmin, dont la Fenix 7.',
    ['Activités', 'Sommeil', 'Pas', 'VFC', 'Stress', 'Body Battery'],
    "Import de fichiers. La synchronisation automatique dépend d'une API réservée aux entreprises approuvées par Garmin.",
    {
      isVerified: true,
      guide: [
        'Pour tout l’historique : ouvrez garmin.com/account/datamanagement, puis « Exporter vos données ».',
        'Garmin envoie un lien par e-mail, parfois après plusieurs jours. Téléchargez l’archive ZIP et importez-la telle quelle.',
        'Pour une séance tout de suite : dans Garmin Connect sur ordinateur, ouvrez l’activité, puis la roue dentée et « Exporter le fichier d’origine ».',
      ],
    },
  ),
  define(
    'apple-watch',
    'Apple Watch',
    'watch',
    'available',
    'file',
    'Données de la montre, transmises par Apple Santé.',
    ['Activités', 'Fréquence cardiaque', 'Sommeil', 'VFC'],
    'Import de l’export Apple Santé. La synchronisation automatique demande une application iOS.',
    {
      isVerified: true,
      guide: ['Exportez vos données depuis l’app Santé : suivez les étapes d’Apple Santé.'],
    },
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
    'available',
    'file',
    'Balances à impédancemétrie.',
    ['Poids', 'Masse grasse', 'Masse musculaire'],
    "Import de fichiers. Aucune API publique officielle n'a été trouvée.",
    {
      isVerified: true,
      guide: [
        'Dans l’application RENPHO, cherchez l’export de vos mesures en CSV, puis importez le fichier reçu.',
        'Si votre version ne le propose pas : autorisez RENPHO à écrire dans Apple Santé, puis importez l’export Apple Santé.',
        'Dernier recours : ajoutez vos pesées à la main dans Composition corporelle.',
      ],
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
    'available',
    'file',
    "Données de santé de l'iPhone.",
    ['Activités', 'Sommeil', 'Pas', 'Poids', 'Fréquence cardiaque', 'VFC'],
    "Import de fichiers. HealthKit n'est pas accessible depuis le web : la synchronisation automatique demande une application iOS.",
    {
      isVerified: true,
      guide: [
        'Sur l’iPhone, ouvrez Santé, touchez votre photo de profil en haut à droite, puis « Exporter toutes les données de santé ».',
        'La préparation prend quelques minutes. Envoyez le fichier ZIP à votre ordinateur, par exemple par AirDrop.',
        'Importez le ZIP tel quel, sans le décompresser.',
      ],
    },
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
    'available',
    'file',
    'Activités et itinéraires.',
    ['Activités', 'Tracés'],
    "Import de fichiers. L'API demande un abonnement et ses conditions restreignent l'usage des données par une IA.",
    {
      isVerified: true,
      guide: [
        'Pour une séance : sur strava.com, ouvrez-la, puis « Exporter GPX » ou « Exporter l’original » dans le menu.',
        'Pour tout l’historique : Paramètres, Mon compte, « Télécharger ou supprimer votre compte », puis demandez seulement l’archive. Ne lancez pas la suppression.',
        'Strava envoie un lien par e-mail. Importez l’archive ZIP telle quelle.',
      ],
    },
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
    'available',
    'file',
    'Séances exportées par la plupart des montres et applications.',
    ['Activités', 'Tracés', 'Fréquence cardiaque'],
    'Aucune autorisation externe nécessaire.',
    {
      isVerified: true,
      guide: [
        'Exportez une séance depuis votre application de sport, au format FIT de préférence : c’est le plus complet.',
        'Importez un ou plusieurs fichiers à la fois.',
      ],
    },
  ),
  define(
    'table-files',
    'Pesées en CSV',
    'file',
    'available',
    'file',
    'Tableau ayant au moins une date et un poids par ligne.',
    ['Poids', 'Composition corporelle'],
    'Aucune autorisation externe nécessaire. Les autres mesures, Excel et JSON ne sont pas encore lus.',
    {
      isVerified: true,
      guide: [
        'Prévoyez une première ligne de titres, comme « Date ; Poids (kg) ; Masse grasse (%) ».',
      ],
    },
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
