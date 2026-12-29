# Conditions d'accès des fournisseurs

Recherche du 2026-12-28. Elle oriente la roadmap mais ne remplace pas la lecture des conditions
officielles au moment de développer. Le catalogue exécutable est dans `packages/connectors`.

## Connexions développées

| Service       | Identifiants à créer                                                                       | À savoir                                                                                            | Documentation                                                 |
| ------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Garmin        | [Clé personnelle](https://connect.garmin.com/app/settings/personalApiToken)                | Usage personnel non commercial ; clé valable un an au plus                                          | [Garmin](https://developer.garmin.com/gc-developer-program/)  |
| Google Health | [Projet Google Cloud](https://console.cloud.google.com/apis/library/health.googleapis.com) | Remplace l'API Fitbit ; accès coupé après 7 jours tant que le projet est en mode « Test »           | [Google](https://developers.google.com/health/about)          |
| Strava        | [Application](https://www.strava.com/settings/api)                                         | Abonnement requis ; usage par une IA restreint : ne jamais transmettre de donnée Strava à un modèle | [Strava](https://www.strava.com/legal/api)                    |
| WHOOP         | [Application](https://developer-dashboard.whoop.com)                                       | Abonnement actif requis                                                                             | [WHOOP](https://developer.whoop.com/docs/developing/overview) |
| Oura          | [Application](https://cloud.ouraring.com/oauth/applications)                               | Abonnement éventuellement requis                                                                    | [Oura](https://cloud.ouraring.com/v2/docs)                    |
| Withings      | [Application](https://developer.withings.com/dashboard/)                                   | Jeton renouvelé toutes les trois heures                                                             | [Withings](https://developer.withings.com/api-reference/)     |
| Polar         | [Client AccessLink](https://admin.polaraccesslink.com/)                                    | 28 derniers jours ; séances postérieures à la connexion seulement                                   | [Polar](https://www.polar.com/accesslink-api/)                |

Tous sont testés face à des services simulés d'après ces documentations, pas avec de vrais comptes.

## Services sans API ouverte

- **RENPHO** : pas d'API publique. Une connexion **non officielle** est disponible avec le compte RENPHO
  ([ADR 0009](../adr/0009-unofficial-renpho.md)). Voies officielles : Google Health, vers lequel son
  application annonce l'envoi ([App Store](https://apps.apple.com/app/id1543340610)), ou import CSV.
- **Virtuafood** (Virtuagym) : l'API personnelle, qui donnait les repas, n'est plus maintenue et l'actuelle
  exige la clé d'une salle de sport
  ([copie de la documentation](https://github.com/anokabb/virtuagym-public-api)). L'application écrit
  calories, protéines, glucides et lipides dans Apple Santé
  ([App Store](https://apps.apple.com/us/app/id927372140)) : l'import les lit, en total par jour. Si
  plusieurs journaux y écrivent, seul le plus complet du jour est gardé.
- **Yazio** : aucune API officielle trouvée ; des projets tiers utilisent son API privée avec le mot de
  passe du compte, ce que l'application ne fait pas. Yazio envoie ses nutriments à Apple Santé
  ([aide Yazio](https://help.yazio.com/hc/en-us/articles/360018833998-YAZIO-and-Apple-Health)) : même
  import que Virtuafood.
- **MyFitnessPal** : nouvelles demandes d'accès fermées, selon des sources tierces concordantes
  ([Nirmitee](https://nirmitee.io/blog/myfitnesspal-api-integration-guide/)).
- **Cronometer, Lifesum** : aucune API publique trouvée. Lifesum envoie calories et nutriments à Apple Santé
  ([aide Lifesum](https://help.lifesum.com/en/article/eagtau/)).
- **FatSecret** : API ouverte, mais ses [conditions](https://platform.fatsecret.com/terms) (1.5 et usages
  interdits) limitent la conservation des valeurs à 24 heures et excluent les conseils de nutrition ou de
  santé. Non développé pour cette raison.

## Repas par API

- **Google Health** : la donnée `nutrition-log`
  ([documentation](https://developers.google.com/health/data-types/nutrition)) est lue et additionnée par
  jour. L'application Google Health reçoit elle-même les repas d'autres applications par Apple Santé ou
  Health Connect ([aide Google](https://support.google.com/googlehealth/answer/14236613)). C'est la voie
  proposée pour Yazio, MyFitnessPal, Cronometer, Lifesum et Virtuafood ; elle n'a pas été essayée avec de
  vrais comptes. L'autorisation demandée a changé : une connexion plus ancienne doit être refaite.
- **Open Food Facts** : recherche par nom (`search.openfoodfacts.org`) ou par code-barres (API v2), sans compte.
  Passe par notre serveur, qui n'envoie que le texte cherché, dix fois par minute au plus. Données sous licence
  ODbL, avec mention à l'écran. Une valeur absente de la fiche reste absente.

Apple HealthKit et Android Health Connect ne sont pas accessibles depuis une application web : une
synchronisation automatique exigera une application mobile. L'import de l'archive d'export d'Apple
Santé est en place.

Les lecteurs Garmin et RENPHO suivent des structures observées, faute de documentation officielle : ils
sont testés sur des fichiers reconstitués et restent à valider sur de vrais exports.

Les autres fournisseurs du catalogue portent `isVerified: false` et l'écran l'indique.
