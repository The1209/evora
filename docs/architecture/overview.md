# Architecture

## Aujourd'hui (v0.1.0)

```text
packages/types ◄── packages/analytics ◄── packages/demo-data
      ▲                    ▲                     ▲
      │                    │                     │
packages/connectors ◄── apps/web/src/data (seul point d'accès aux données)
                           ▲
packages/ui ◄────────── apps/web (pages)
```

Tout s'exécute dans le navigateur, sans appel réseau vers un tiers.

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
