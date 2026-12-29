# Déploiement

Un environnement de test tourne sur un VPS, à l'adresse `evora.groupe-rouable.com`. Le déploiement y est
manuel : aucun workflow automatique n'existe encore, et il n'y a pas de production.

## Environnement de test

Le serveur héberge d'autres sites derrière Apache. EVORA y est isolé : dossier `~/evora`, projet Docker
`evora`, base et clés propres, port `127.0.0.1:3100`. Rien n'est publié en dehors d'Apache.

Le fichier `~/evora/.env`, créé sur le serveur (droits `600`), n'est jamais copié ni versionné :
`COMPOSE_PROJECT_NAME`, `WEB_PORT`, `DB_PORT`, `POSTGRES_PASSWORD`, `SECRETS_KEY`, `WEB_ORIGIN`,
`COOKIE_SECURE=true`, `AI_URL` vide (assistant désactivé).

Mettre à jour, depuis le dépôt (`VPS` désigne l'accès SSH), en gardant d'abord une copie de la base. Les
copies vont dans `~/evora-backups`, sur le même serveur : elles ne remplacent pas une vraie sauvegarde.

```bash
ssh "$VPS" 'umask 077; mkdir -p ~/evora-backups; cd ~/evora && sudo docker compose exec -T db pg_dump -U health -Fc health > ~/evora-backups/$(date +%Y%m%d-%H%M).dump'
git archive HEAD | ssh "$VPS" 'tar -x -C ~/evora && cd ~/evora && sudo docker compose up -d --build --wait web'
```

Un fichier supprimé du dépôt reste sur le serveur : le retirer à la main si nécessaire.

Première mise en ligne, une fois l'enregistrement DNS `A` créé :

```bash
sudo mkdir -p /var/www/evora-acme
sudo cp ~/evora/infrastructure/apache/evora-http.conf /etc/apache2/sites-available/
sudo a2ensite evora-http && sudo apache2ctl configtest && sudo systemctl reload apache2
sudo certbot certonly --webroot -w /var/www/evora-acme -d evora.groupe-rouable.com \
  --deploy-hook 'systemctl reload apache2'
sudo cp ~/evora/infrastructure/apache/evora-https.conf /etc/apache2/sites-available/
sudo a2ensite evora-https && sudo apache2ctl configtest && sudo systemctl reload apache2
```

Retirer le site sans toucher aux données : `a2dissite evora-https evora-http`, recharger Apache, puis
`docker compose down` (sans `--volumes`).

Limites : inscription ouverte à toute personne connaissant l'adresse, et aucune sauvegarde de la base.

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

## Connexion aux services

En production, définir `SECRETS_KEY` (32 octets en base64), sans quoi les connexions sont désactivées :

```bash
openssl rand -base64 32
```

La conserver hors de la base et de ses sauvegardes. La perdre oblige à reconnecter chaque service, sans
perte de mesures. En développement, une clé est créée dans `apps/api/.local`, ignorée par Git.

L'adresse de retour OAuth est `WEB_ORIGIN` suivie de `/api/connections/<service>/callback` : la modifier
chez chaque fournisseur si le site change d'adresse.

## Principes retenus pour la suite

- Promotion de l'image testée en préproduction, identifiée par version et SHA, jamais `latest`.
- Un seul déploiement à la fois par environnement ; production sur autorisation explicite.
- Un retour arrière du code n'annule pas une migration : migrations compatibles en deux temps.
- Pas de restauration automatique de sauvegarde.
