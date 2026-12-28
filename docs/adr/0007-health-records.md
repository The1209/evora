# 0007 — Import et enregistrement des mesures

**Statut :** accepté — 2026-12-28

## Contexte et problème

Il faut essayer l'application avec de vraies données, sans accès aux API des fabricants. Un export
Apple Santé peut dépasser un gigaoctet, et les formats Garmin et RENPHO ne sont pas documentés.

## Options

1. Envoyer le fichier au serveur : analyse de contenu non fiable et données superflues côté serveur.
2. **Lire le fichier dans le navigateur et n'envoyer que les mesures normalisées.**

Pour le stockage : une table par type de mesure, ou **une table d'enregistrements JSONB validés**.

## Décision

`packages/imports` lit les fichiers en flux. L'API revalide chaque mesure et l'enregistre dans
`health_records`, dont la clé est compte, type, source et identifiant : réimporter met à jour, sans
doublon. Chaque source reste intacte ; `assembleDataset` choisit la mesure à afficher à la lecture, ce
qui permet de supprimer une source sans perdre les autres.

Les saisies forment un document par compte, avec un numéro de révision : une version périmée est
refusée, et le navigateur rejoue sa modification sur la version à jour.

## Conséquences et risques

- Les positions GPS absolues ne quittent pas le navigateur : seul un tracé relatif est enregistré.
- Tout l'historique est chargé à l'ouverture. À paginer s'il devient lent.
- Le type JSONB laisse à l'API la garantie du format : une évolution demandera une reprise des lignes.
- Un changement de format chez un fabricant peut casser la lecture ; un fichier non lu est signalé.
