# Déploiement

Aucun environnement distant n'existe. Les workflows de déploiement ne sont volontairement pas créés :
ils arriveront en v0.6.0, quand un VPS sera disponible pour les tester.

## Image de production en local

```bash
docker compose up --build
```

| Service   | Port hôte                            | Volume    | Réseau |
| --------- | ------------------------------------ | --------- | ------ |
| `web`     | `127.0.0.1:${WEB_PORT:-3000}`        | aucun     | défaut |
| `api`     | aucun                                | aucun     | défaut |
| `migrate` | aucun, s'arrête après les migrations | aucun     | défaut |
| `db`      | `127.0.0.1:${DB_PORT:-5433}`         | `db-data` | défaut |

`docker compose down` conserve les comptes et les mesures ; `docker compose down --volumes` les
**supprime**.

## Principes retenus pour la suite

- Promotion de l'image testée en préproduction, identifiée par version et SHA, jamais `latest`.
- Un seul déploiement à la fois par environnement ; production sur autorisation explicite.
- Un retour arrière du code n'annule pas une migration : migrations compatibles en deux temps.
- Pas de restauration automatique de sauvegarde.
