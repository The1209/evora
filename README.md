# Santé & Performance

Plateforme personnelle qui réunit données de santé, de sport, de sommeil et de nutrition pour
répondre à trois questions : comment vais-je aujourd'hui, comment évolue ma condition, et que
puis-je faire pour progresser durablement ?

> Le nom est provisoire et se change dans un seul fichier : `apps/web/src/config/brand.ts`.

## État du projet

**v0.1.0 en cours : interface de démonstration.** L'application est navigable, mais toutes les
mesures affichées sont **fictives** et générées par `packages/demo-data`. Il n'existe à ce stade ni
compte, ni base de données, ni synchronisation, ni appel à un modèle d'IA. Ne pas l'exposer sur
Internet ni y saisir de vraies données médicales.

Le détail des versions est dans [ROADMAP.md](ROADMAP.md), les limites connues dans
[docs/technical-debt.md](docs/technical-debt.md).

## Prérequis

- Node.js 24 (`.nvmrc`)
- pnpm 10
- Docker, uniquement pour lancer l'image de production
- Google Chrome, uniquement pour les tests end-to-end locaux

## Installation

```bash
pnpm install
pnpm dev
```

L'application est servie sur <http://localhost:3000>.

## Commandes

| Commande                    | Rôle                                                           |
| --------------------------- | -------------------------------------------------------------- |
| `pnpm dev`                  | Serveur de développement                                       |
| `pnpm build`                | Build de production                                            |
| `pnpm check`                | Format, lint, types et tests unitaires (à lancer avant une PR) |
| `pnpm test:coverage`        | Tests unitaires avec seuil de couverture à 80 %                |
| `pnpm test:e2e`             | Tests end-to-end (nécessite `pnpm build` au préalable)         |
| `docker compose up --build` | Image de production, sur la boucle locale                      |

## Architecture

```text
apps/web             Interface Next.js
packages/ui          Design system : tokens, composants, graphiques
packages/types       Modèle de domaine partagé
packages/analytics   Calculs déterministes (unités, dates, statistiques, énergie)
packages/connectors  Catalogue déclaratif des intégrations
packages/demo-data   Générateur de données fictives
```

Voir [docs/architecture/overview.md](docs/architecture/overview.md) et les [ADR](docs/adr).

## Contribuer

Lire [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md) et [SECURITY.md](SECURITY.md).
