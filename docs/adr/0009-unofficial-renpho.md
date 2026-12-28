# 0009 — Connexion non officielle à RENPHO

**Statut :** accepté par le propriétaire du projet — 2026-12-28

## Contexte et problème

RENPHO n'a pas d'API publique. Google Health donne le poids et la masse grasse, mais ni le muscle, ni
l'eau, ni la masse osseuse, et demande un projet Google Cloud.

## Options

1. Google Health, voie officielle : incomplète.
2. Import CSV : complet, mais manuel.
3. **Le protocole de l'application RENPHO**, décrit par le projet libre
   [renpho-api](https://pypi.org/project/renpho-api/) (licence MIT).

## Décision

L'option 3 s'ajoute aux deux autres, à la demande explicite du propriétaire. C'est une exception à la règle
« ne pas contourner les protections des fournisseurs » : le protocole a été obtenu par rétro-ingénierie et
utilise une clé extraite de l'application. Elle ne vaut pour aucun autre service.

Le connecteur est réécrit en TypeScript, sans installer le paquet Python. Il lit seulement, ne garde que les
pesées du titulaire du compte et passe toutes les heures, comme les autres, à la demande du propriétaire. L'écran annonce « non officiel » avant la
saisie.

RENPHO n'accepte qu'une session par compte. Si le téléphone la reprend, la synchronisation se met en pause ;
seule une demande de l'utilisateur la rouvre, car elle déconnecte le téléphone.

## Conséquences et risques

- Le mot de passe du compte est enregistré, chiffré comme les autres secrets. Il ne peut pas être révoqué
  séparément : un mot de passe propre à RENPHO est demandé.
- RENPHO peut bloquer l'accès, et ses conditions pourraient l'interdire. À retirer avant toute ouverture à
  d'autres utilisateurs.
- Tout l'historique est relu à chaque passage, donc chaque heure : si RENPHO limite les accès, espacer à nouveau.
- Les unités ne sont pas documentées : muscle et os ne sont gardés que si leur somme donne la masse maigre.
- Testé face à un service simulé seulement.
