# Règles pour les assistants de développement

## Avant de modifier

1. Lire `README.md`, `docs/architecture/overview.md` et les ADR concernés.
2. Vérifier la branche et `git status`. Préserver les modifications non enregistrées.
3. Travailler dans une branche dédiée issue de `develop`.

## Invariants du code

- Les calculs vivent dans `packages/analytics`, purs et testés. Aucun calcul métier dans un composant.
- L'interface lit les données via `apps/web/src/data`, jamais directement depuis l'API.
- Écrits personnels, coach et garde-fous de l'assistant vivent dans `packages/evolution`. L'assistant ne lit que
  les écrits partagés, et une règle a toujours le dernier mot sur le modèle.
- Pas de score de vie, de personne ou de relation ; pas de données d'entreprise.
- `packages/test-data` est réservé aux tests : aucune donnée fictive dans l'application.
- Une valeur absente vaut `null` et s'affiche comme absente. Ne jamais la remplacer par 0 ou une estimation.
- Couleurs, rayons et ombres viennent de `packages/ui/src/theme.css`. Pas de valeur hexadécimale ailleurs
  (exception : `packages/ui/src/charts/palette.ts`).
- Les dates calendaires sont des chaînes `AAAA-MM-JJ` ; les instants sont des ISO 8601 UTC.
- Toute donnée fictive est identifiée comme telle à l'écran.
- Un connecteur n'est `available` que s'il est développé et testé.
- Une corrélation n'est jamais formulée comme une causalité ; pas de diagnostic médical.

## Pendant et après

- Réutiliser les composants de `packages/ui`. Justifier toute nouvelle dépendance.
- Ajouter les tests, lancer `pnpm check`, mettre à jour la documentation.
- Conventional Commits en anglais, portée obligatoire.
- Signaler les échecs et les limites. Ne jamais prétendre avoir exécuté un test non exécuté, ni
  désactiver un test pour faire passer la CI.

## Interdit sans autorisation explicite

Force push, réinitialisation destructive, suppression de branche protégée ou de données, modification
de secrets ou de permissions, déploiement en production, migration destructive, changement majeur
d'architecture, fusion vers `main`, connexion externe fictive présentée comme fonctionnelle.

## Compte rendu de fin de tâche

Fonctionnalités, fichiers, branche, commits, tests exécutés et résultats, problèmes, risques,
décisions, actions restantes.
