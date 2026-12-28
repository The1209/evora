# 0002 — Isolation des données de démonstration

**Statut :** remplacé par l'[ADR 0007](0007-health-records.md) — 2026-12-28

## Contexte et problème

L'interface précède le backend. Il faut des données cohérentes sans qu'elles puissent être confondues
avec des mesures réelles, ni coupler les pages à leur origine.

## Options

1. Valeurs écrites dans les composants : incohérentes, à réécrire entièrement ensuite.
2. Serveur simulé : réaliste, mais une couche jetable de plus.
3. **Générateur déterministe derrière une interface d'accès.**

## Décision

`packages/demo-data` génère un jeu complet à partir d'une graine fixe. L'interface n'y accède que via
`apps/web/src/data`. Un bandeau permanent signale la démonstration. Les saisies de l'utilisateur sont
stockées à part, dans le navigateur, et ne modifient jamais le jeu fictif.

## Conséquences et risques

En v0.2.0, seul `apps/web/src/data` est à remplacer par des appels API. Le jeu complet est aujourd'hui
chargé côté client : acceptable pour deux ans fictifs, à paginer dès l'API.

**Mise à jour :** la démonstration a été retirée. Le générateur, devenu `packages/test-data`, ne sert
plus qu'aux tests.
