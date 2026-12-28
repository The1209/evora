# Politique de sécurité

## Signaler une vulnérabilité

Utiliser un avis de sécurité privé GitHub (_Security > Report a vulnerability_). Ne jamais ouvrir
d'issue publique, ni joindre de données de santé ou de secrets.

## État actuel

Les comptes sont protégés (voir le modèle de menace) et chaque donnée est rattachée à un seul compte.
Les identifiants des services connectés sont chiffrés. Mesures et saisies sont toutefois **en clair** dans PostgreSQL : quiconque accède à la machine ou à une
sauvegarde peut les lire. L'application s'utilise en local et ne doit pas être exposée sur Internet.

## Règles

- Aucun secret, document médical ou mesure réelle dans Git.
- Un secret publié est révoqué et renouvelé immédiatement ; le retirer du dernier commit ne suffit pas.
- Aucune donnée médicale dans les logs, notifications, issues ou Pull Requests.

Mesures en place et prévues : [docs/security/threat-model.md](docs/security/threat-model.md).
