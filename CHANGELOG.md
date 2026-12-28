# Changelog

Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) ; versions :
[SemVer](https://semver.org/lang/fr/). Aucune version n'a encore été publiée.

## [Non publié]

### Ajouté

- Synchronisation automatique par API officielle : Garmin, Google Health (Fitbit), Strava, WHOOP, Oura,
  Withings et Polar. Identifiants saisis dans l'interface et chiffrés en base.
- Synchronisation RENPHO par accès non officiel, avec le compte RENPHO.
- Virtuafood et Yazio : calories et macronutriments par jour, lus dans l'export Apple Santé.
- Import de fichiers : archives Garmin, Apple Santé et Strava, FIT, GPX, TCX, pesées en CSV.
- Mesures, saisies et réglages enregistrés dans le compte ; suppression source par source.
- Saisie manuelle des pesées, résultats d'analyses, tensions et boissons alcoolisées.
- Interface navigable : tableau de bord, bilans, sport, sommeil, récupération,
  nutrition, composition corporelle, santé, évolutions, objectifs, sources, notifications, paramètres.
- Comptes : inscription, connexion, déconnexion, changement de mot de passe, suppression.
- Photographies en tête des pages et logos des fournisseurs.
- Design system, calculs déterministes et catalogue d'intégrations.
- Tests unitaires, end-to-end et d'accessibilité automatisés ; image Docker ; workflows GitHub Actions.

### Modifié

- Écrans allégés : tableau de bord réduit à l'essentiel, détails et graphiques dans des sections repliées,
  menu regroupé.

### Retiré

- Données de démonstration et accès sans compte. Le générateur ne sert plus qu'aux tests.
