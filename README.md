# Santé & Performance

Plateforme personnelle qui réunit données de santé, de sport, de sommeil et de nutrition pour
répondre à trois questions : comment vais-je aujourd'hui, comment évolue ma condition, et que
puis-je faire pour progresser durablement ?

> Le nom est provisoire et se change dans un seul fichier : `apps/web/src/config/brand.ts`.

## État du projet

**Comptes et mesures réelles, par connexion ou par fichier.** Garmin, Google Health (Fitbit), Strava,
WHOOP, Oura, Withings et Polar se synchronisent toutes les heures par leur API officielle, une fois vos
identifiants saisis dans Sources de données. L'application lit aussi les exports de Garmin,
d'Apple Santé, de Strava et de RENPHO, les séances FIT, GPX et TCX et les pesées en CSV. Les
apports notés dans une application comme Virtuafood ou Yazio arrivent avec l'export d'Apple Santé. Repas, boissons, pesées, analyses et tension se saisissent à la main. Tout est enregistré dans le compte.

Les connexions sont testées face à des services simulés d'après les documentations officielles, pas
encore avec de vrais comptes. De même, les fichiers Garmin et RENPHO sont testés sur des exports
reconstitués. La connexion directe à RENPHO est
**non officielle** et peut cesser de fonctionner ([ADR 0009](docs/adr/0009-unofficial-renpho.md)). Aucun modèle d'IA n'est appelé. Seuls les identifiants des services sont chiffrés, pas les
mesures : ne pas exposer l'application sur Internet.

Le détail des versions est dans [ROADMAP.md](ROADMAP.md), les limites connues dans
[docs/technical-debt.md](docs/technical-debt.md).

## Prérequis

- Node.js 24 (`.nvmrc`)
- pnpm 10
- Docker, pour PostgreSQL et les images de production
- Google Chrome, uniquement pour les tests end-to-end locaux

## Installation

```bash
pnpm install
pnpm dev
```

`pnpm dev` démarre PostgreSQL, applique les migrations, puis lance l'API et le site sur
<http://localhost:3000>. Aucun fichier `.env` n'est requis en local.

## Commandes

| Commande                    | Rôle                                                                                   |
| --------------------------- | -------------------------------------------------------------------------------------- |
| `pnpm dev`                  | Serveur de développement                                                               |
| `pnpm build`                | Build de production                                                                    |
| `pnpm check`                | Format, lint, types et tests unitaires (à lancer avant une PR)                         |
| `pnpm test:coverage`        | Tests unitaires avec seuil de couverture à 80 %                                        |
| `pnpm test:api`             | Tests d'intégration de l'API (nécessite PostgreSQL : `docker compose up -d --wait db`) |
| `pnpm test:e2e`             | Tests end-to-end (nécessite `pnpm build` et PostgreSQL)                                |
| `docker compose up --build` | Pile complète de production, sur la boucle locale                                      |

## Architecture

```text
apps/web             Interface Next.js
apps/api             Comptes et données (NestJS, Prisma, PostgreSQL)
packages/ui          Design system : tokens, composants, graphiques
packages/types       Modèle de domaine partagé
packages/analytics   Calculs déterministes, réunion des sources et doublons
packages/imports     Lecture des fichiers exportés, dans le navigateur
packages/providers   Connexion aux API officielles et lecture de leurs réponses
packages/connectors  Catalogue déclaratif des intégrations
packages/test-data   Données fictives, réservées aux tests
```

Voir [docs/architecture/overview.md](docs/architecture/overview.md) et les [ADR](docs/adr).

## Contribuer

Lire [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md) et [SECURITY.md](SECURITY.md).
