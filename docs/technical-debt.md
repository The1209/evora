# Dette technique et limites connues

À convertir en issues GitHub dès que le dépôt distant existe.

## Sécurité

| Sujet                                                                        | Conséquence                                                                           | Échéance                        |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------- |
| Saisies en clair dans `localStorage`, séparées par compte mais non chiffrées | Lisibles par toute personne ayant accès au navigateur ; absentes des autres appareils | 0.2.0                           |
| Pas de mot de passe oublié ni de vérification d'adresse                      | Un mot de passe perdu rend le compte inaccessible                                     | Choix d'un service d'e-mail     |
| Limitation des tentatives en mémoire                                         | Inefficace avec plusieurs instances                                                   | 0.3.0, avec Redis               |
| CSP avec `'unsafe-inline'` pour les scripts (pages statiques de Next.js)     | Protection XSS réduite ; à remplacer par des nonces                                   | Avant toute exposition publique |
| CodeQL non configuré                                                         | Dépend de la visibilité du dépôt et de l'offre GitHub                                 | Création du dépôt               |
| Workflows GitHub jamais exécutés                                             | Validés par relecture seulement, gitleaks et Trivy compris                            | Premier push                    |

## Produit

- Aucune maquette n'a été trouvée : l'interface suit la direction artistique écrite.
- Logos des fournisseurs : marques déposées, usage à vérifier avant toute publication
  ([images](design-system/images.md)).
- Pas de thème sombre.
- Les bilans et réponses viennent de règles de calcul ; aucun modèle d'IA n'est branché.
- Les notifications n'existent que dans l'application.

## Code

- Textes français écrits dans les composants : à extraire dans un catalogue avant une seconde langue.
- Tout l'historique de démonstration est généré dans le navigateur : pagination à prévoir avec l'API.
- L'image de l'API embarque l'outil Prisma, dépendance de son client : à alléger.
- ESLint 9 n'est plus maintenu en amont et TypeScript reste en 6 : à relever quand les plugins suivront.

## Accessibilité

- `ScatterPlot` n'a pas de tableau équivalent.
- Vérifications automatiques (axe) seulement : audit avec lecteur d'écran et clavier à mener.

## Déploiement

- Pas de préproduction, de publication d'image ni de sauvegarde : prévu en 0.6.0.
