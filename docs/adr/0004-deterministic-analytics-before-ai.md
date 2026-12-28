# 0004 — Calculs déterministes, IA limitée à l'interprétation

**Statut :** accepté ; choix du fournisseur d'IA reporté à la v0.5.0 — 2026-12-28

## Contexte et problème

Un modèle de langage peut inventer des chiffres. Sur des données de santé, c'est inacceptable.

## Options

1. Transmettre les données brutes au modèle : non vérifiable, coûteux, peu respectueux de la vie privée.
2. Aucune IA : fiable, mais limité à des phrases préparées.
3. **Code déterministe pour les calculs, IA pour l'explication.**

## Décision

Option 3. En v0.1.0, `packages/analytics` calcule et l'interface rédige les bilans à partir de règles
explicites, sans aucun modèle, ce que l'écran indique. En v0.5.0, le modèle recevra des résultats
déjà calculés via des outils bornés, et sa réponse structurée sera validée.

## Conséquences et risques

Les bilans restent disponibles sans IA. Certaines sources limitent l'usage de leurs données par une
IA (Strava notamment) : la provenance devra filtrer ce qui est transmis.
