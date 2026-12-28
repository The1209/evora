# Modèle de menace

## En place

- Le navigateur n'appelle aucun tiers : polices et tracés GPS sont rendus localement, sans tuiles externes.
- En-têtes HTTP de sécurité, dont une Content-Security-Policy.
- Mots de passe hachés avec scrypt (N = 2^17, r = 8, p = 1) et sel individuel.
- Sessions : jeton aléatoire de 256 bits, seule son empreinte est en base ; cookie `HttpOnly` et
  `SameSite=Lax`, expiration après 30 jours, révocation à la déconnexion et au changement de mot de passe.
- Écritures refusées si l'origine n'est pas celle du site.
- Dix tentatives par compte et par quart d'heure ; soixante requêtes de compte par minute au total.
- La connexion ne révèle pas si une adresse existe, y compris par son temps de réponse.
- Toute requête de données est filtrée par le compte de la session ; isolation couverte par des tests.
- Fichiers importés lus dans le navigateur, jamais exécutés ni envoyés ; mesures revalidées par l'API.
- L'API n'appelle que les fournisseurs connectés par l'utilisateur, à des adresses fixées dans le code.
- Clés, secrets et jetons des fournisseurs chiffrés en AES-256-GCM, liés au compte et au fournisseur, clé
  hors de la base ; jamais renvoyés au navigateur ni écrits dans les logs.
- Retour OAuth accepté seulement avec la session du demandeur et un `state` aléatoire, à usage unique,
  valable quinze minutes ; PKCE là où le fournisseur le documente.
- Réponses des fournisseurs bornées en taille et revalidées avant enregistrement.
- Assistant : le navigateur n'envoie que l'identifiant d'un écrit ; l'API relit elle-même les écrits partagés du
  compte. Texte transmis entre balises neutralisées, réponse contrainte par un schéma puis filtrée, aucun outil
  confié au modèle. Rien d'autre que le serveur `AI_URL` n'est appelé.
- Partage désactivé par défaut pour chaque écrit, retirable à tout moment.
- Positions GPS absolues non enregistrées.
- Conteneurs non-root, ports publiés sur la boucle locale uniquement.
- CI à permissions minimales, actions épinglées par SHA, détection de secrets et de vulnérabilités.

## Limites acceptées

- L'inscription, elle, signale une adresse déjà utilisée : l'éviter demande l'envoi d'e-mails.
- Adresse e-mail non vérifiée, pas de mot de passe oublié ni de double authentification.
- Compteurs de tentatives en mémoire : remis à zéro au redémarrage, non partagés entre instances. Un
  tiers peut bloquer un compte quinze minutes en multipliant les essais.
- Cookie sans `Secure` par défaut en local : `COOKIE_SECURE=true` est obligatoire derrière HTTPS.
- Le mot de passe RENPHO est enregistré, chiffré : son service n'offre pas d'autorisation révocable.
- La clé locale est un fichier de la même machine : elle protège une copie de la base, pas un accès complet
  à l'ordinateur.
- Mesures, saisies et écrits personnels en clair dans PostgreSQL, lisibles par quiconque a accès à la machine.
  Chiffrer le disque (FileVault) les protège en cas de vol.

## Exigences pour les prochaines versions

| Menace                                | Réponse prévue                                                                         | Version |
| ------------------------------------- | -------------------------------------------------------------------------------------- | ------- |
| Vol de session                        | En place ; reste la liste des sessions ouvertes                                        | 0.2     |
| Vol de jetons OAuth                   | En place ; reste la rotation de la clé de chiffrement                                  | 0.3     |
| SSRF via une source personnalisée     | HTTPS seul, résolution DNS contrôlée, plages privées refusées, redirections revalidées | 0.3     |
| Instructions cachées dans un document | En place pour les écrits ; à étendre aux documents importés                            | 0.5     |
| Perte de données                      | Sauvegardes chiffrées distantes, restauration testée                                   | 0.6     |

## Réglementation

Un usage strictement personnel relève en principe de l'exemption domestique du RGPD. L'ouverture à
d'autres utilisateurs changerait la situation : données de santé (article 9), analyse d'impact,
hébergement certifié HDS en France, et possible qualification de dispositif médical selon les
recommandations formulées. À faire valider par un juriste **avant** toute ouverture. Aucune
conformité ni certification n'est revendiquée.
