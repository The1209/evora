# 0006 — Authentification

**Statut :** accepté — 2026-12-28

## Contexte et problème

L'application doit proposer une inscription et une connexion réelles, sans dépendre d'un tiers pour des
données de santé.

## Options

1. Fournisseur d'identité externe : rapide, mais confie les identités à un tiers.
2. Jetons JWT : sans état, mais difficiles à révoquer.
3. **E-mail et mot de passe, sessions en base.**

## Décision

Option 3, dans `apps/api` (NestJS, Prisma, PostgreSQL). Hachage par `scrypt`, fourni par Node.js, donc
sans dépendance native. Une session est un jeton aléatoire dont seule l'empreinte est stockée : elle se
révoque en supprimant une ligne. Le site relaie `/api/auth/*`, ce qui évite CORS. Depuis
le retrait de la démonstration ([ADR 0007](0007-health-records.md)), tout accès demande un compte.

## Conséquences et risques

Aucun service externe à configurer. Sans envoi d'e-mails, un mot de passe oublié ne peut pas être
réinitialisé.
