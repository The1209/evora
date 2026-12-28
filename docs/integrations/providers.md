# Conditions d'accès des fournisseurs

Recherche du 2026-12-28. Elle oriente la roadmap mais ne remplace pas la lecture des conditions
officielles au moment de développer. Le catalogue exécutable est dans `packages/connectors`.

| Fournisseur  | Constat                                                                                                                                               | Conséquence                                                           | Source                                                                   |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Garmin       | API santé réservée aux entreprises approuvées. Une clé « personnelle » est évoquée, non confirmée ; les candidatures seraient en pause selon un tiers | Import de l'archive et des FIT, en place                              | [Garmin](https://developer.garmin.com/gc-developer-program/program-faq)  |
| WHOOP        | API OAuth 2.0 ; abonnement et bracelet requis ; revue avant ouverture à tous                                                                          | Bon candidat pour le premier connecteur OAuth                         | [WHOOP](https://developer.whoop.com/docs/developing/overview)            |
| Strava       | Abonnement requis pour l'accès standard depuis juin 2026 ; usage des données par une IA restreint, cas de l'inférence non tranché                     | Ne jamais transmettre de donnée Strava à une IA ; préférer FIT et GPX | [Strava](https://www.strava.com/legal/api)                               |
| Fitbit       | API historique arrêtée à l'automne 2026 au profit de Google Health                                                                                    | Cibler directement Google Health                                      | [Google](https://developers.google.com/health/about)                     |
| RENPHO       | Aucune API publique trouvée ; l'application écrit dans Apple Santé                                                                                    | Import CSV ou export Apple Santé                                      | [App Store](https://apps.apple.com/app/id1543340610)                     |
| MyFitnessPal | Nouvelles demandes d'accès fermées, selon des sources tierces concordantes                                                                            | Non disponible                                                        | [Nirmitee](https://nirmitee.io/blog/myfitnesspal-api-integration-guide/) |

Apple HealthKit et Android Health Connect ne sont pas accessibles depuis une application web : une
synchronisation automatique exigera une application mobile. L'import de l'archive d'export d'Apple
Santé est en place.

Les lecteurs Garmin et RENPHO suivent des structures observées, faute de documentation officielle : ils
sont testés sur des fichiers reconstitués et restent à valider sur de vrais exports.

Les autres fournisseurs du catalogue portent `isVerified: false` et l'écran l'indique.
