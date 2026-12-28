# Modèle de menace

## En place

- Aucun appel vers un tiers : polices et tracés GPS sont rendus localement, sans tuiles externes.
- En-têtes HTTP de sécurité, dont une Content-Security-Policy.
- Mots de passe hachés avec scrypt (N = 2^17, r = 8, p = 1) et sel individuel.
- Sessions : jeton aléatoire de 256 bits, seule son empreinte est en base ; cookie `HttpOnly` et
  `SameSite=Lax`, expiration après 30 jours, révocation à la déconnexion et au changement de mot de passe.
- Écritures refusées si l'origine n'est pas celle du site.
- Dix tentatives par compte et par quart d'heure ; soixante requêtes de compte par minute au total.
- La connexion ne révèle pas si une adresse existe, y compris par son temps de réponse.
- Conteneurs non-root, ports publiés sur la boucle locale uniquement.
- CI à permissions minimales, actions épinglées par SHA, détection de secrets et de vulnérabilités.

## Limites acceptées

- L'inscription, elle, signale une adresse déjà utilisée : l'éviter demande l'envoi d'e-mails.
- Adresse e-mail non vérifiée, pas de mot de passe oublié ni de double authentification.
- Compteurs de tentatives en mémoire : remis à zéro au redémarrage, non partagés entre instances. Un
  tiers peut bloquer un compte quinze minutes en multipliant les essais.
- Cookie sans `Secure` par défaut en local : `COOKIE_SECURE=true` est obligatoire derrière HTTPS.
- Saisies en clair dans le `localStorage`, lisibles par quiconque a accès à la session du navigateur.

## Exigences pour les prochaines versions

| Menace                                | Réponse prévue                                                                         | Version |
| ------------------------------------- | -------------------------------------------------------------------------------------- | ------- |
| Accès aux données d'un autre compte   | Filtre utilisateur imposé dans la couche d'accès, tests d'isolation                    | 0.2     |
| Vol de session                        | En place ; reste la liste des sessions ouvertes                                        | 0.2     |
| Fichier importé malveillant           | Taille et type réels contrôlés, analyse isolée, noms régénérés                         | 0.2     |
| Vol de jetons OAuth                   | Chiffrement applicatif, clé hors base                                                  | 0.3     |
| SSRF via une source personnalisée     | HTTPS seul, résolution DNS contrôlée, plages privées refusées, redirections revalidées | 0.3     |
| Instructions cachées dans un document | Contenu traité comme donnée, outils bornés, sortie structurée validée                  | 0.5     |
| Perte de données                      | Sauvegardes chiffrées distantes, restauration testée                                   | 0.6     |

## Réglementation

Un usage strictement personnel relève en principe de l'exemption domestique du RGPD. L'ouverture à
d'autres utilisateurs changerait la situation : données de santé (article 9), analyse d'impact,
hébergement certifié HDS en France, et possible qualification de dispositif médical selon les
recommandations formulées. À faire valider par un juriste **avant** toute ouverture. Aucune
conformité ni certification n'est revendiquée.
