# Déploiement

Aucun environnement distant n'existe. Les workflows de déploiement ne sont volontairement pas créés :
ils arriveront en v0.6.0, quand un VPS sera disponible pour les tester.

## Image de production en local

```bash
docker compose up --build
```

| Service | Port hôte                     | Volume | Réseau |
| ------- | ----------------------------- | ------ | ------ |
| `web`   | `127.0.0.1:${WEB_PORT:-3000}` | aucun  | défaut |

## Principes retenus pour la suite

- Promotion de l'image testée en préproduction, identifiée par version et SHA, jamais `latest`.
- Un seul déploiement à la fois par environnement ; production sur autorisation explicite.
- Un retour arrière du code n'annule pas une migration : migrations compatibles en deux temps.
- Pas de restauration automatique de sauvegarde.
