# Contribuer

## Branches

| Branche                                                           | Rôle                                                      |
| ----------------------------------------------------------------- | --------------------------------------------------------- |
| `main`                                                            | Production. Aucun développement direct.                   |
| `develop`                                                         | Intégration et préproduction. Aucun développement direct. |
| `feature/*`, `fix/*`, `refactor/*`, `docs/*`, `test/*`, `chore/*` | Partent de `develop`, courtes, supprimées après fusion.   |
| `hotfix/*`                                                        | Partent de `main`, puis réintégrées dans `develop`.       |

Fusion : _squash_ vers `develop`, _merge commit_ de `develop` vers `main` pour préserver
l'ascendance (voir [ADR 0005](docs/adr/0005-git-branching-strategy.md)).

## Cycle de travail

1. `git switch develop && git pull --ff-only`
2. `git switch -c feature/ma-fonctionnalite`
3. Développer, tester, documenter dans la même branche.
4. `pnpm check && pnpm build && pnpm test:e2e`
5. Ouvrir une Pull Request vers `develop`.

## Commits

[Conventional Commits](https://www.conventionalcommits.org), en anglais, portée obligatoire :
`feat(dashboard): add daily health overview`. Commitlint et lint-staged s'exécutent via Husky.
Indexer les fichiers explicitement et relire `git diff --cached`.

## Définition de « terminé »

Fonctionne réellement ; responsive ; états vide, chargement et erreur gérés ; tests présents et
verts ; documentation à jour ; limites consignées dans `docs/technical-debt.md`.
