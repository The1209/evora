# 0003 — Normalisation des données de santé

**Statut :** accepté pour le modèle de domaine ; persistance décrite dans l'[ADR 0007](0007-health-records.md) — 2026-12-28

## Contexte et problème

Les mêmes grandeurs arrivent de plusieurs fabricants, avec des unités et des méthodes différentes.

## Options

1. Table clé-valeur unique : souple, mais activités et nuits deviennent ingérables.
2. Une table par fabricant : duplication, comparaisons impossibles.
3. **Modèles spécialisés (activité, nuit, repas, résultat biologique) et mesure générique pour les scalaires.**

## Décision

Option 3. Une unité canonique par type de mesure (kg, m, s, kcal, ml, bpm, ms), conversion aux
frontières seulement. Chaque enregistrement garde sa source et son identifiant externe. Les jours
sont des dates calendaires locales, les instants sont en UTC. Une nuit est rattachée au jour du
réveil. L'absence de donnée est `null`, jamais 0.

## Conséquences et risques

Les scores propriétaires (sommeil, récupération) restent liés à leur source et ne sont pas comparés
entre fabricants. La masse grasse par impédancemétrie n'est comparée qu'à appareil constant.
