# Architecture

## Aujourd'hui

```text
packages/types ◄── packages/analytics ◄── packages/imports, packages/evolution
      ▲                    ▲                     ▲
      │                    │                     │
packages/connectors ◄── apps/web/src/data (seul point d'accès aux données)
                           ▲
packages/ui ◄────────── apps/web (pages)
```

Les fichiers sont lus dans le navigateur ; mesures et saisies sont enregistrées dans le compte
([ADR 0007](../adr/0007-health-records.md)) :

```text
Navigateur ─► web (Next.js, /api/*) ─► api (NestJS) ─► PostgreSQL
                                          └► packages/providers ─► API des fournisseurs connectés
```

`apps/web/src/proxy.ts` relaie les requêtes : une seule origine côté navigateur, donc ni CORS ni cookie
tiers. Le navigateur n'appelle aucun tiers ; l'API n'appelle que les services connectés par l'utilisateur
([ADR 0008](../adr/0008-provider-connections.md)). Elle est assemblée par Rolldown, qui y intègre les
paquets TypeScript du dépôt.

## Cible

```text
Navigateur ─► web (Next.js) ─► api (NestJS) ─► PostgreSQL
                                   │      └──► stockage S3 (documents)
                                   └► Redis ─► worker ─► connecteurs, statistiques, IA
```

- Le navigateur ne parle qu'à l'API ; aucune clé n'est exposée côté client.
- Le worker partage les modules de l'API : même code, processus séparé.
- PostgreSQL et Redis restent sur un réseau Docker interne.

## Versions retenues

| Outil      | Version | Remarque                                                                              |
| ---------- | ------- | ------------------------------------------------------------------------------------- |
| Node.js    | 24      | LTS                                                                                   |
| Next.js    | 16.5    | App Router                                                                            |
| React      | 19.3    |                                                                                       |
| TypeScript | 6.0     | La 7 n'est pas prise en charge par `typescript-eslint` (< 6.1 requis)                 |
| ESLint     | 9.39    | Version retenue par prudence : plugins de `eslint-config-next` non validés avec la 10 |
| Tailwind   | 4.3     | Tokens déclarés en CSS                                                                |
