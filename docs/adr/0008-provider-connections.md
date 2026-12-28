# 0008 — Connexion aux API des fournisseurs

**Statut :** accepté — 2026-12-28

## Contexte et problème

L'utilisateur veut saisir ses identifiants une fois et recevoir ensuite ses mesures sans rien faire.
Chaque fournisseur a sa propre API, ses quotas et ses jetons à renouveler.

## Options

1. Passer par un agrégateur : un seul contrat, mais payant, et des données de santé chez un tiers de plus.
2. Se connecter avec l'adresse et le mot de passe du compte : non autorisé par les fournisseurs, et fragile.
3. **Utiliser chaque API officielle avec les identifiants personnels de l'utilisateur** (clé ou OAuth).

## Décision

`packages/providers` décrit chaque service par ses adresses, son autorisation et ses étapes de lecture, et
rend les mêmes enregistrements que `packages/imports`. L'API les revalide et les écrit dans
`health_records` : un fichier importé et une synchronisation décrivent la même mesure sans doublon.

Une table `provider_connections` garde, par compte et par service, l'avancement et les identifiants
chiffrés. Le moteur avance par périodes et retient le dernier jour reçu : il reprend après une coupure, un
quota atteint ou un redémarrage. Il relit chaque heure les sept derniers jours, car une montre envoie
parfois ses mesures en retard. Les synthèses arrivent d'abord, les tracés des séances ensuite.

Une étape en échec n'arrête pas les autres. Un accès refusé suspend la connexion et l'écran demande de
nouveaux identifiants.

## Conséquences et risques

- L'utilisateur crée lui-même une clé ou une application chez chaque fournisseur : l'écran le guide.
- Le moteur vit dans le processus de l'API. Un worker et une file (BullMQ) attendront un besoin réel.
- L'API embarque du code du dépôt : elle est assemblée par Rolldown, déjà présent avec Vite.
- Sans clé de chiffrement en production, la fonction se désactive au lieu de stocker en clair.
- Les réponses simulées suivent les documentations : un écart avec le service réel reste possible.
