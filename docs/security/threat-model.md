# Modèle de menace

## En place (v0.1.0)

- Aucun appel vers un tiers : polices et tracés GPS sont rendus localement, sans tuiles externes.
- En-têtes HTTP de sécurité, dont une Content-Security-Policy.
- Conteneur non-root, port publié sur la boucle locale uniquement.
- CI à permissions minimales, actions épinglées par SHA, détection de secrets et de vulnérabilités.

## Limites acceptées

- Pas d'authentification : usage local seulement.
- Saisies en clair dans le `localStorage`, lisibles par quiconque a accès à la session du navigateur.

## Exigences pour les prochaines versions

| Menace                                | Réponse prévue                                                                         | Version |
| ------------------------------------- | -------------------------------------------------------------------------------------- | ------- |
| Accès aux données d'un autre compte   | Filtre utilisateur imposé dans la couche d'accès, tests d'isolation                    | 0.2     |
| Vol de session                        | Cookies `HttpOnly`, `Secure`, `SameSite`, révocation, protection CSRF                  | 0.2     |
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
