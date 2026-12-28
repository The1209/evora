# 0001 — Monorepo et monolithe modulaire

**Statut :** accepté — 2026-12-28

## Contexte et problème

Un seul mainteneur, plusieurs responsabilités à isoler (interface, calculs, connecteurs, puis API et
worker), un produit prévu pour durer.

## Options

1. Dépôts séparés : versions à synchroniser à la main, coût élevé pour une personne.
2. Microservices : complexité réseau et opérationnelle sans besoin de mise à l'échelle.
3. **Monorepo pnpm, monolithe modulaire.**

## Décision

Option 3. Les paquets internes exposent directement leurs sources TypeScript, compilées par
l'application qui les consomme. Turborepo n'est pas retenu : avec une seule application, il
n'apporterait rien. Un paquet n'est créé que lorsqu'il contient du code utilisé ; `apps/api`,
`apps/worker`, `packages/database` et `packages/ai` arriveront avec leurs versions respectives.

## Conséquences et risques

Changements transverses dans une seule PR. Les frontières reposent sur ESLint et la revue. À
réévaluer si la CI dépasse dix minutes.
