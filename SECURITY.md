# Politique de sécurité

## Signaler une vulnérabilité

Utiliser un avis de sécurité privé GitHub (_Security > Report a vulnerability_). Ne jamais ouvrir
d'issue publique, ni joindre de données de santé ou de secrets.

## État actuel

Les comptes sont protégés (voir le modèle de menace), mais les saisies faites dans l'interface restent
dans le `localStorage` du navigateur, **en clair**. L'application ne doit ni être exposée sur Internet, ni
recevoir de données médicales réelles.

## Règles

- Aucun secret, document médical ou mesure réelle dans Git.
- Un secret publié est révoqué et renouvelé immédiatement ; le retirer du dernier commit ne suffit pas.
- Aucune donnée médicale dans les logs, notifications, issues ou Pull Requests.

Mesures en place et prévues : [docs/security/threat-model.md](docs/security/threat-model.md).
