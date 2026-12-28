# 0005 — Stratégie de branches

**Statut :** accepté — 2026-12-28

## Contexte et problème

Séparer production et intégration, avec un seul mainteneur.

## Options

1. Trunk-based : simple, mais sans palier de préproduction.
2. GitFlow complet : trop de branches permanentes.
3. **`main` et `develop`, branches courtes.**

## Décision

Option 3. _Squash_ des branches fonctionnelles vers `develop` ; _merge commit_ de `develop` vers
`main`. Un _squash_ entre branches permanentes ferait réapparaître les mêmes changements à chaque
promotion. L'historique linéaire n'est donc exigé que sur `develop`. Aucune approbation tierce n'est
requise tant qu'il n'y a qu'un mainteneur, mais la CI est obligatoire.

## Conséquences et risques

Les hotfix doivent être réintégrés dans `develop` à la main.
