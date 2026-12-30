# Changelog

Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) ; versions :
[SemVer](https://semver.org/lang/fr/). Aucune version n'a encore été publiée.

## [Non publié]

### Ajouté

- Page « Mon budget » : revenus, dépenses et épargne saisis à la main, reste à dépenser une fois l'épargne du mois
  réservée, projets d'épargne avec échéance, historique et rappel mensuel sans montant.
- Configuration et procédure de déploiement sur un VPS de test, derrière Apache en HTTPS.
- Synchronisation toutes les heures pour toutes les sources, RENPHO compris ; une page restée ouverte affiche
  les nouvelles mesures.
- Récapitulatif rédigé par l'IA à l'ouverture de l'accueil : la nuit le matin, puis le sport, les repas et la
  journée, avec un conseil pour la suite.
- Mémoire du partenaire de réflexion : les phrases importantes sont retenues, ressorties quand le sujet revient,
  et effaçables.
- Univers « Mon évolution » : journal, réflexions, décisions, connaissance de soi, vision, capacités,
  apprentissage, expériences et mémoire (recherche, export, suppression).
- Coach sportif adapté aux sports pratiqués : lecture de la forme et sept jours de séances expliquées.
- Assistant hébergé par l'utilisateur (Ollama), limité aux écrits partagés.
- Relecture « Mon évolution » par jour, semaine, mois ou année, sans score.
- Synchronisation automatique par API officielle : Garmin, Google Health (Fitbit), Strava, WHOOP, Oura,
  Withings et Polar. Identifiants saisis dans l'interface et chiffrés en base.
- Synchronisation RENPHO par accès non officiel, avec le compte RENPHO.
- Repas synchronisés par l'API Google Health, qui reçoit ceux de MyFitnessPal, Yazio, Cronometer ou Lifesum.
- Recherche d'un produit par nom ou code-barres dans Open Food Facts.
- Applications de repas présentées directement sur la page « Sources de données ».
- Virtuafood et Yazio : calories et macronutriments par jour, lus dans l'export Apple Santé.
- Import de fichiers : archives Garmin, Apple Santé et Strava, FIT, GPX, TCX, pesées en CSV.
- Mesures, saisies et réglages enregistrés dans le compte ; suppression source par source.
- Saisie manuelle des pesées, résultats d'analyses, tensions et boissons alcoolisées.
- Récapitulatif de fin de mois : ce qui a bien été, moins bien été et trois pistes au plus pour le mois suivant,
  annoncé sur le tableau de bord et dans les notifications.
- Interface navigable : tableau de bord, bilans, sport, sommeil, récupération,
  nutrition, composition corporelle, santé, évolutions, objectifs, sources, notifications, paramètres.
- Comptes : inscription, connexion, déconnexion, changement de mot de passe, suppression.
- Photographies en tête des pages et logos des fournisseurs.
- Design system, calculs déterministes et catalogue d'intégrations.
- Tests unitaires, end-to-end et d'accessibilité automatisés ; image Docker ; workflows GitHub Actions.

### Modifié

- Tableau de bord complet : sommeil, récupération, cœur, activité, poids et nutrition, chacun avec sa courbe et une
  période au choix. La saisie du ressenti reste dans le Journal.
- Courbes visibles sans rien déplier dans toutes les rubriques de santé, et ajoutées à Ma forme, au coach, aux bilans,
  au Journal (ressenti) et aux objectifs.
- Affichage sur téléphone et tablette : titres sur toute la largeur, boutons plus grands, onglets tous visibles,
  date encadrée par ses flèches, menu « Plus » en deux colonnes, photos plus basses, sommaire des paramètres ; menu latéral dès 768 px.
- Interface plus sobre : sections séparées par un trait, sans carte ni pastille, menu en texte, photos sans
  voile, police du système. Le nom de l'application n'est plus affiché dans les pages.
- L'application s'appelle EVORA et prend son logo.
- L'accueil devient une vue d'ensemble ; l'ancien tableau de bord est la page Ma forme (`/forme`).
- Écrans allégés : tableau de bord réduit à l'essentiel, détails et graphiques dans des sections repliées,
  menu regroupé.

### Retiré

- Données de démonstration et accès sans compte. Le générateur ne sert plus qu'aux tests.
