import type { SyncedSource } from '@health/types';

/**
 * Catalogue déclaratif des intégrations. Il décrit ce qui est souhaité et à quelles conditions ;
 * les imports eux-mêmes sont dans `packages/imports`, les connexions aux API dans `packages/providers`.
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
  | 'api-key'
  | 'password'
  | 'oauth'
  | 'partner'
  | 'mobile-app'
  | 'file'
  | 'open-api'
  | 'custom'
  | 'unknown';

/** Mode d'emploi pour obtenir les identifiants à saisir. */
export interface ConnectionSetup {
  /** Source créée ; une balance Garmin passe par exemple par le compte Garmin. */
  source: SyncedSource;
  kind: 'api-key' | 'password' | 'oauth';
  /** Page du fournisseur où créer la clé ou l'application. Absente si le compte suffit. */
  createUrl?: string;
  /** Risques à accepter quand le fournisseur ne propose pas d'accès officiel. */
  unofficialWarning?: string;
  steps: string[];
  /** Condition à connaître avant de commencer. */
  requirement?: string;
}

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
  /** Étapes pour obtenir le fichier à importer. */
  guide?: string[];
  /** Présent si et seulement si la synchronisation automatique est développée. */
  connection?: ConnectionSetup;
}

type Options = Partial<
  Pick<ConnectorDefinition, 'alternative' | 'isVerified' | 'targetVersion' | 'guide' | 'connection'>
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

/** Journaux alimentaires qui écrivent dans Apple Santé, seul fichier à les contenir. */
const nutritionGuide = (app: string) => [
  `Dans ${app}, activez la synchronisation avec Apple Santé et autorisez l’écriture des calories, protéines, glucides et lipides.`,
  'Vérifiez dans l’app Santé, rubrique Nutrition, que vos repas apparaissent.',
  'Touchez votre photo de profil dans Santé, puis « Exporter toutes les données de santé », et importez ici le ZIP reçu.',
];

const PASTE = 'Copiez ici l’identifiant et le secret affichés, puis cliquez sur « Connecter ».';
const REDIRECT = 'Comme adresse de redirection, collez celle affichée sur cette page.';
const LOCAL_ADDRESS =
  'Ce service peut refuser une adresse en http://localhost : il faudra alors publier le site en HTTPS.';

const GARMIN_CONNECTION: ConnectionSetup = {
  source: 'garmin',
  kind: 'api-key',
  createUrl: 'https://connect.garmin.com/app/settings/personalApiToken',
  steps: [
    'Ouvrez la page des clés personnelles de Garmin Connect et connectez-vous à votre compte.',
    'Créez une clé et choisissez la durée la plus longue : un an.',
    'Copiez la clé tout de suite, Garmin ne l’affiche qu’une fois, puis collez-la ici.',
  ],
  requirement:
    'Clé réservée à un usage personnel et non commercial. À son expiration, il suffit d’en créer une autre.',
};

const GOOGLE_HEALTH_CONNECTION: ConnectionSetup = {
  source: 'google-health',
  kind: 'oauth',
  createUrl: 'https://console.cloud.google.com/apis/library/health.googleapis.com',
  steps: [
    'Dans Google Cloud, créez un projet et activez « Google Health API ».',
    'Configurez l’écran d’autorisation : type « Externe », avec votre adresse comme utilisateur test.',
    'Créez un identifiant « ID client OAuth » de type « Application Web ».',
    REDIRECT,
    PASTE,
    'Pour recevoir vos repas : autorisez aussi la nutrition sur la page de Google. Sur iPhone, reliez ensuite Apple Santé dans l’application Google Health, depuis les applications partenaires de votre profil.',
  ],
  requirement:
    'Tant que le projet reste en mode « Test », Google coupe l’accès après 7 jours. Passez-le « En production » pour ne pas avoir à vous reconnecter.',
};

export const CONNECTORS: ConnectorDefinition[] = [
  define(
    'garmin',
    'Garmin Connect',
    'watch',
    'available',
    'api-key',
    'Montres et capteurs Garmin, dont la Fenix 7.',
    ['Activités', 'Sommeil', 'Pas', 'VFC', 'Stress', 'Body Battery', 'Poids'],
    'Synchronisation par clé personnelle, ou import de fichiers pour un historique de plus d’un an.',
    {
      isVerified: true,
      connection: GARMIN_CONNECTION,
      guide: [
        'Pour tout l’historique : ouvrez garmin.com/account/datamanagement, puis « Exporter vos données ».',
        'Garmin envoie un lien par e-mail, parfois après plusieurs jours. Téléchargez l’archive ZIP et importez-la telle quelle.',
        'Pour une séance tout de suite : dans Garmin Connect sur ordinateur, ouvrez l’activité, puis la roue dentée et « Exporter le fichier d’origine ».',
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
    'available',
    'oauth',
    'Bracelet de suivi de la récupération.',
    ['Récupération', 'Sommeil', 'Activités', 'VFC'],
    'Un abonnement WHOOP actif est requis.',
    {
      isVerified: true,
      connection: {
        source: 'whoop',
        kind: 'oauth',
        createUrl: 'https://developer-dashboard.whoop.com',
        steps: [
          'Connectez-vous à l’espace développeur WHOOP avec votre compte et créez une application.',
          'Cochez les autorisations de lecture : recovery, cycles, sleep et workout.',
          REDIRECT,
          PASTE,
        ],
        requirement: `Un abonnement WHOOP actif est requis. ${LOCAL_ADDRESS}`,
      },
    },
  ),
  define(
    'oura',
    'Oura Ring',
    'watch',
    'available',
    'oauth',
    'Bague de suivi du sommeil.',
    ['Sommeil', 'VFC', 'Pas', 'Activités'],
    'Un abonnement Oura actif peut être requis.',
    {
      isVerified: true,
      connection: {
        source: 'oura',
        kind: 'oauth',
        createUrl: 'https://cloud.ouraring.com/oauth/applications',
        steps: [
          'Connectez-vous à Oura Cloud avec votre compte et créez une application.',
          REDIRECT,
          PASTE,
        ],
        requirement: 'Un abonnement Oura actif peut être requis.',
      },
    },
  ),
  define(
    'google-health',
    'Google Health et Fitbit',
    'platform',
    'available',
    'oauth',
    'Montres Fitbit et applications reliées à Google Health, dont celles de repas.',
    ['Activités', 'Sommeil', 'Pas', 'Poids', 'Fréquence cardiaque', 'VFC', 'Repas'],
    'L’API Google Health remplace celle de Fitbit. Elle demande de créer un projet Google Cloud.',
    { isVerified: true, connection: GOOGLE_HEALTH_CONNECTION },
  ),
  define(
    'polar',
    'Polar',
    'watch',
    'available',
    'oauth',
    'Montres et ceintures cardiaques.',
    ['Activités', 'Fréquence cardiaque', 'Sommeil', 'Pas'],
    'Polar ne transmet que les 28 derniers jours, et seulement les séances faites après la connexion.',
    {
      isVerified: true,
      connection: {
        source: 'polar',
        kind: 'oauth',
        createUrl: 'https://admin.polaraccesslink.com/',
        steps: [
          'Connectez-vous à Polar AccessLink avec votre compte Polar Flow et créez un client.',
          REDIRECT,
          PASTE,
        ],
        requirement:
          'Polar ne transmet que les 28 derniers jours, et seulement les séances faites après la connexion.',
      },
    },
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
    'password',
    'Balances à impédancemétrie.',
    ['Poids', 'Masse grasse', 'Masse musculaire'],
    'RENPHO n’a pas d’API publique : la connexion est non officielle et peut cesser de fonctionner.',
    {
      isVerified: true,
      alternative: 'Google Health, voie officielle pour le poids et la masse grasse.',
      connection: {
        source: 'renpho',
        kind: 'password',
        steps: [
          'Donnez d’abord à votre compte RENPHO un mot de passe que vous n’utilisez nulle part ailleurs.',
          'Saisissez l’adresse e-mail et le mot de passe de ce compte, puis cliquez sur «\u00a0Connecter\u00a0».',
          'L’application RENPHO de votre téléphone sera déconnectée : reconnectez-la si besoin.',
        ],
        unofficialWarning:
          'RENPHO n’a pas ouvert cet accès. Il peut le bloquer sans préavis, et ses conditions d’utilisation pourraient l’interdire.',
        requirement:
          'RENPHO n’accepte qu’une session à la fois. Un compte créé avec Google ou Apple n’a pas de mot de passe et ne peut pas être connecté ainsi.',
      },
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
    'available',
    'oauth',
    'Balances, montres et capteurs.',
    ['Poids', 'Composition corporelle', 'Sommeil', 'Activités'],
    'La tension artérielle n’est pas encore lue.',
    {
      isVerified: true,
      connection: {
        source: 'withings',
        kind: 'oauth',
        createUrl: 'https://developer.withings.com/dashboard/',
        steps: [
          'Créez un compte développeur Withings, puis une application « Public API ».',
          REDIRECT,
          PASTE,
        ],
        requirement: LOCAL_ADDRESS,
      },
    },
  ),
  define(
    'garmin-index',
    'Garmin Index',
    'scale',
    'available',
    'api-key',
    'Balances connectées Garmin.',
    ['Poids', 'Composition corporelle'],
    'Les pesées arrivent avec votre compte Garmin Connect.',
    { isVerified: true, connection: GARMIN_CONNECTION },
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
    ['Activités', 'Sommeil', 'Pas', 'Poids', 'Nutrition', 'Fréquence cardiaque', 'VFC'],
    "Import de fichiers. HealthKit n'est pas accessible depuis le web : la synchronisation automatique demande une application iOS.",
    {
      isVerified: true,
      alternative: 'Connectez directement le service d’origine, comme Garmin.',
      guide: [
        'Sur l’iPhone, ouvrez Santé, touchez votre photo de profil en haut à droite, puis « Exporter toutes les données de santé ».',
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
    'oauth',
    'Activités et itinéraires.',
    ['Activités', 'Tracés'],
    "La connexion demande un abonnement Strava, et ses conditions restreignent l'usage des données par une IA. L'import de fichiers n'exige rien.",
    {
      isVerified: true,
      connection: {
        source: 'strava',
        kind: 'oauth',
        createUrl: 'https://www.strava.com/settings/api',
        steps: [
          'Ouvrez la page API de Strava et créez une application pour votre usage.',
          'Dans « Domaine du rappel pour l’autorisation », indiquez seulement le domaine du site, comme localhost.',
          'Copiez ici le numéro du client et le secret du client, puis cliquez sur « Connecter ».',
        ],
        requirement:
          'Un abonnement Strava est requis pour créer l’application. Sans abonnement, importez vos fichiers.',
      },
      guide: [
        'Pour une séance : sur strava.com, ouvrez-la, puis « Exporter GPX » ou « Exporter l’original » dans le menu.',
        'Pour tout l’historique : Paramètres, Mon compte, « Télécharger ou supprimer votre compte », puis demandez seulement l’archive. Ne lancez pas la suppression.',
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
    'yazio',
    'Yazio',
    'nutrition',
    'available',
    'oauth',
    'Journal alimentaire, reçu par Google Health.',
    ['Calories', 'Protéines', 'Glucides', 'Lipides', 'Fibres', 'Sucres'],
    'Aucune API officielle trouvée. Yazio écrit vos apports dans Apple Santé, que l’application Google Health de l’iPhone peut lire : ils arrivent alors seuls, en total par jour.',
    {
      isVerified: true,
      connection: GOOGLE_HEALTH_CONNECTION,
      guide: nutritionGuide('Yazio'),
    },
  ),
  define(
    'myfitnesspal',
    'MyFitnessPal',
    'nutrition',
    'available',
    'oauth',
    'Journal alimentaire, reçu par Google Health.',
    ['Calories', 'Protéines', 'Glucides', 'Lipides'],
    'Son API est fermée aux nouvelles demandes. Vos apports passent par Apple Santé puis Google Health, en total par jour.',
    {
      isVerified: true,
      connection: GOOGLE_HEALTH_CONNECTION,
      guide: nutritionGuide('MyFitnessPal'),
    },
  ),
  define(
    'cronometer',
    'Cronometer',
    'nutrition',
    'available',
    'oauth',
    'Suivi des repas, reçu par Google Health.',
    ['Calories', 'Protéines', 'Glucides', 'Lipides'],
    'Aucune API publique. Vos apports passent par Apple Santé puis Google Health, en total par jour, sans les vitamines ni les minéraux.',
    {
      isVerified: true,
      connection: GOOGLE_HEALTH_CONNECTION,
      guide: nutritionGuide('Cronometer'),
    },
  ),
  define(
    'lifesum',
    'Lifesum',
    'nutrition',
    'available',
    'oauth',
    'Journal alimentaire, reçu par Google Health.',
    ['Calories', 'Protéines', 'Glucides', 'Lipides'],
    'Aucune API publique trouvée. Vos apports passent par Apple Santé puis Google Health, en total par jour.',
    {
      isVerified: true,
      connection: GOOGLE_HEALTH_CONNECTION,
      guide: nutritionGuide('Lifesum'),
    },
  ),
  define(
    'virtuafood',
    'Virtuafood',
    'nutrition',
    'available',
    'oauth',
    'Journal alimentaire de Virtuagym, reçu par Google Health.',
    ['Calories', 'Protéines', 'Glucides', 'Lipides'],
    'L’API de Virtuagym est réservée aux salles de sport. Vos apports passent par Apple Santé puis Google Health, en total par jour.',
    {
      isVerified: true,
      connection: GOOGLE_HEALTH_CONNECTION,
      guide: nutritionGuide('Virtuafood'),
    },
  ),
  define(
    'open-food-facts',
    'Open Food Facts',
    'nutrition',
    'available',
    'open-api',
    'Base ouverte de produits alimentaires, sans compte ni clé.',
    ['Aliments', 'Codes-barres'],
    'Fiches remplies par des bénévoles, sous licence ODbL : comparez avec l’étiquette. Seul le texte cherché est transmis.',
    {
      isVerified: true,
      guide: [
        'Dans Nutrition, cliquez sur « Ajouter un aliment ».',
        'Écrivez le nom du produit, ou les chiffres sous son code-barres, puis « Chercher dans Open Food Facts ».',
        'Choisissez le produit et indiquez la quantité.',
      ],
    },
  ),
  define(
    'fatsecret',
    'FatSecret',
    'nutrition',
    'restricted',
    'partner',
    'Base alimentaire et journal.',
    ['Aliments', 'Repas'],
    'Ses conditions interdisent de conserver les valeurs plus de 24 heures et d’en tirer des conseils de nutrition ou de santé.',
    { isVerified: true },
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
        'Prévoyez une première ligne de titres, comme « Date ; Poids (kg) ; Masse grasse (%) ».',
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
  'api-key': 'Clé personnelle',
  password: 'Compte, accès non officiel',
  oauth: 'Autorisation du service',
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

/** Services à synchronisation automatique, un par source. */
export const CONNECTIONS = CONNECTORS.flatMap(({ id, name, data, connection }) =>
  connection?.source === id ? [{ name, data, ...connection }] : [],
);
