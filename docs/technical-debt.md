# Dette technique et limites connues

À convertir en issues GitHub dès que le dépôt distant existe.

## Sécurité

| Sujet                                                                    | Conséquence                                                              | Échéance                        |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------- |
| Mesures et saisies en clair dans PostgreSQL                              | Lisibles par toute personne ayant accès à la machine ou à une sauvegarde | Avant toute exposition publique |
| Pas de mot de passe oublié ni de vérification d'adresse                  | Un mot de passe perdu rend le compte inaccessible                        | Choix d'un service d'e-mail     |
| Limitation des tentatives en mémoire                                     | Inefficace avec plusieurs instances                                      | 0.3.0, avec Redis               |
| Clé de chiffrement des identifiants sans rotation                        | La changer oblige à reconnecter chaque service                           | 0.6.0                           |
| CSP avec `'unsafe-inline'` pour les scripts (pages statiques de Next.js) | Protection XSS réduite ; à remplacer par des nonces                      | Avant toute exposition publique |
| CodeQL non configuré                                                     | Dépend de la visibilité du dépôt et de l'offre GitHub                    | Création du dépôt               |
| Workflows GitHub jamais exécutés                                         | Validés par relecture seulement, gitleaks et Trivy compris               | Premier push                    |

## Produit

- Aucune maquette n'a été trouvée : l'interface suit la direction artistique écrite.
- Logos des fournisseurs : marques déposées, usage à vérifier avant toute publication
  ([images](design-system/images.md)).
- Imports Garmin, RENPHO, Apple Santé et Strava testés sur des fichiers reconstitués seulement.
- Connecteurs testés face à des services simulés seulement, jamais avec de vrais comptes.
- Nutrition d'Apple Santé : total du jour, sans détail des repas ; jamais vérifiée sur un vrai export de
  Virtuafood ou de Yazio.
- Repas de Google Health : total du jour, application d'origine inconnue, eau non lue ; jamais essayé avec un
  vrai compte.
- Connexion RENPHO non officielle, à retirer avant toute ouverture à d'autres utilisateurs.
- WHOOP et Withings peuvent refuser une adresse de retour en `http://localhost`.
- Tension Withings, température Oura et durée par zone des services ne sont pas lues.
- Pas de thème sombre.
- Bilans et questions sur les mesures viennent de règles de calcul, sans modèle d'IA.
- Assistant : un modèle de 3 milliards de paramètres choisit et classe correctement, mais raisonne peu. Il
  peut mal ranger une phrase ou poser une question banale. Un modèle plus grand se règle par `AI_MODEL`.
- Le contrôle du récapitulatif repose sur des listes de mots : une erreur plus subtile peut passer.
- Les souvenirs sont rapprochés par mots communs, sans comprendre les synonymes.
- La détection d'une détresse repose sur une liste d'expressions : elle peut en manquer.
- Pas de quiz de connaissances généré : à l'essai, le modèle inventait des faits. Les exercices sont écrits à
  la main, les fiches par l'utilisateur.
- Le coach ne lit pas les séances Strava : ses conditions interdisent de les transmettre à une IA.
- Les notifications n'existent que dans l'application.

## Code

- Textes français écrits dans les composants : à extraire dans un catalogue avant une seconde langue.
- Synchronisation dans le processus de l'API, une instance à la fois : avec plusieurs, un même compte
  serait synchronisé deux fois (sans doublon, mais en consommant les quotas).
- Strava change d'adresse d'API en janvier 2027 : une ligne à modifier dans `packages/providers`.
- Tout l'historique est chargé à l'ouverture : pagination à prévoir s'il devient lent.
- L'image de l'API embarque l'outil Prisma, dépendance de son client : à alléger.
- ESLint 9 n'est plus maintenu en amont et TypeScript reste en 6 : à relever quand les plugins suivront.

## Accessibilité

- `ScatterPlot` n'a pas de tableau équivalent.
- Vérifications automatiques (axe) seulement : audit avec lecteur d'écran et clavier à mener.

## Déploiement

- Environnement de test déployé à la main ; pas de publication d'image ni de sauvegarde : prévu en 0.6.0.
- Inscription ouverte à toute personne connaissant l'adresse du site.
