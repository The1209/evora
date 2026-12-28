# 0010 — Écrits personnels et assistant hébergé par l'utilisateur

**Statut :** accepté — 2026-12-28

## Contexte et problème

L'application s'étend à la connaissance de soi, et le propriétaire demande une IA qu'il héberge lui-même, avec
un modèle modeste. Ces écrits sont plus intimes que des mesures, et un petit modèle invente facilement.

## Options

1. API d'un fournisseur d'IA : meilleures réponses, mais les écrits quittent la machine.
2. Modèle local en conversation libre : à l'essai, `qwen2.5:3b` a mal comparé des durées de sommeil, inversé
   les rôles de deux personnes et inventé des faits historiques.
3. **Modèle local, tenu par des règles.**

## Décision

Option 3, avec Ollama et `qwen2.5:3b` par défaut (2 à 5 secondes par étape sur un Mac M2 Pro).

- **Le modèle choisit, les règles décident.** Le coach lit la forme, choisit les séances dans une liste, puis
  explique. `packages/evolution` impose ensuite le repos en cas de fatigue, interdit deux jours intenses de suite
  et respecte les jours possibles. Sans modèle, le programme des règles est affiché.
- **Citer plutôt que reformuler.** En réflexion, le modèle classe des phrases numérotées ; l'API recopie celles
  de l'utilisateur. Les concepts viennent d'une liste écrite à la main.
- **Filtrer.** Chiffres, diagnostics et médicaments sont écartés. Une détresse exprimée affiche les numéros
  d'aide, sans interroger le modèle.
- **Partager est un choix.** Chaque écrit est privé par défaut. Une catégorie de mesures désactivée dans les
  paramètres n'est pas transmise, ni les séances Strava, dont les conditions l'interdisent.
- **Récapitulatif automatique.** Les règles calculent les constats et le conseil ; le modèle ne reçoit que des
  phrases sans chiffre et les relie. Un texte qui aborde un sujet absent ou inverse un constat est refusé, puis
  remplacé par les phrases des règles. Une rédaction par moment de la journée, sauf nouvelle mesure. En dessous de
  trois constats, le modèle n'est pas sollicité : à l'essai, il comblait le vide.
- **Mémoire des échanges.** Le modèle désigne les phrases à retenir, copiées mot pour mot. Une règle cite ensuite
  celles qui parlent du même sujet. Un souvenir disparaît avec l'échange dont il vient, et n'est plus relu si le
  partage est retiré. La fonction se coupe dans les paramètres.
- **Écrits.** Une seule table, un document par écrit et une révision : un conflit entre appareils n'écrase rien.
- **Pas de score** de vie, de personne ou de relation, ni de tâches ou de données professionnelles.

## Conséquences

- Réponses courtes et prudentes, moins riches qu'un grand modèle ; `AI_MODEL` permet d'en changer.
- Les écrits sont en clair dans la base locale.
- Une évaluation sur de vrais usages reste à faire.
