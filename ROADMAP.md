# Roadmap

Chaque version n'est publiée qu'une fois ses critères vérifiés.

## 0.1.0 — Fondations et interface

Monorepo, conventions Git, design system, navigation, toutes les pages principales, catalogue
d'intégrations, données de démonstration, premiers tests.

**Critères :** chaque page se consulte sur ordinateur et mobile ; aucune donnée fictive non signalée ;
aucun bouton sans effet non signalé ; `pnpm check` et `pnpm test:e2e` verts.

## 0.2.0 — Backend et données

NestJS, PostgreSQL, Prisma, authentification et sessions, API documentée, imports GPX, TCX, FIT et
CSV, stockage de documents chiffré.

**Critères :** isolation par utilisateur couverte par des tests d'intégration ; export et suppression
de compte fonctionnels ; migrations testées en CI.

**Déjà réalisé :** comptes et sessions ([ADR 0006](docs/adr/0006-authentication.md)), saisies par
compte, imports GPX, TCX, FIT, CSV et Apple Santé ([ADR 0007](docs/adr/0007-health-records.md)),
déduplication entre sources. **Reste :** validation sur de vrais exports, documents chiffrés, mot de
passe oublié.

## 0.3.0 — Synchronisations

Moteur de synchronisation (BullMQ), sources personnalisées avec protection SSRF, premiers connecteurs
officiels.

**Déjà réalisé :** sept connecteurs officiels, reprise après coupure ou quota atteint
([ADR 0008](docs/adr/0008-provider-connections.md)). **Reste :** validation avec de vrais comptes,
sources personnalisées, synchronisation à plusieurs instances.

**Critères :** une activité reçue de deux sources n'est comptée qu'une fois ; reprise sur erreur
testée. **Dépendance externe :** accords fournisseurs, voir
[docs/integrations/providers.md](docs/integrations/providers.md).

## 0.4.0 — Nutrition et santé

Scan de codes-barres avec l'appareil photo, recettes, extraction de résultats biologiques avec validation
obligatoire, symptômes, traitements.

**Critères :** aucun résultat biologique enregistré sans validation ; document original conservé.

## 0.5.0 — Assistant intelligent

**En place :** modèle hébergé par l'utilisateur, sorties structurées et filtrées, coach en trois étapes,
partenaire de réflexion, écrits personnels. **Reste :** bilans rédigés, documents importés, corrélations étendues.

Fournisseur d'IA derrière une abstraction, sorties structurées validées, prompts versionnés, bilans
rédigés, conversation libre, suivi des coûts, corrélations étendues.

**Critères :** suite de tests dédiée (pas d'invention, résistance à l'injection, périodes et unités).
**Décision préalable :** fournisseur et catégories de données transmises.

## 0.6.0 — Infrastructure et sécurité avancée

Préproduction, déploiement continu, monitoring, sauvegardes chiffrées et restaurations testées,
double authentification, audit.

## 1.0.0 — Première version stable

Fonctionnalités essentielles validées, restauration prouvée, déploiement de production autorisé.
