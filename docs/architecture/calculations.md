# Méthodes de calcul

Tous les calculs sont dans `packages/analytics`, purs, déterministes et testés.

| Résultat              | Méthode                                                               | Conditions minimales                              |
| --------------------- | --------------------------------------------------------------------- | ------------------------------------------------- |
| Moyenne mobile        | Fenêtre calendaire finissant au jour considéré                        | 2 mesures dans la fenêtre                         |
| Tendance              | Régression linéaire sur le temps réel, intervalle à 95 %              | 7 mesures ; « stable » si l'intervalle contient 0 |
| Association           | Spearman, intervalle de Fisher à 99 %                                 | 30 jours communs et \|ρ\| ≥ 0,2                   |
| Métabolisme de base   | Mifflin-St Jeor                                                       | Poids, taille, âge, sexe                          |
| Charge de séance      | Edwards : minutes par zone pondérées de 1 à 5                         | Fréquence cardiaque                               |
| Zones cardiaques      | 50, 60, 70, 80 et 90 % de la fréquence maximale                       | Fréquence maximale du profil                      |
| Déduplication         | Même famille de sport, recouvrement ≥ 80 %, distances à moins de 10 % | Séances proches dans le temps                     |
| Projection d'objectif | Fourchette tirée de l'intervalle de la tendance                       | Tendance significative, moins d'un an             |

Les journées en cours sont exclues des moyennes.

## Estimation de récupération (`recovery-1`)

Compare le jour aux 42 précédents. Chaque facteur vaut 50 à l'habitude personnelle et varie de 20
points par écart type, borné entre 0 et 100.

| Facteur                      | Poids | Sens                     |
| ---------------------------- | ----- | ------------------------ |
| Variabilité cardiaque        | 40 %  | plus haute, mieux        |
| Fréquence cardiaque au repos | 25 %  | plus basse, mieux        |
| Durée de sommeil             | 25 %  | plus longue, mieux       |
| Charge 7 j / 28 j            | 10 %  | au-dessus de 1, pénalise |

Il faut 14 jours d'historique par facteur, et au moins la variabilité ou la fréquence au repos. Les
poids des facteurs absents sont redistribués. Seuils : moins de 40 basse, 40 à 61 modérée, 62 et plus
haute.

**Limites :** les poids et seuils sont des choix de conception, non issus d'une validation clinique.
Ce n'est pas une mesure médicale.

## Associations

Une association n'est jamais une causalité. Restent non traités : autocorrélation entre jours
successifs, facteurs de confusion et changements d'appareil. L'intervalle à 99 % ne fait que limiter
les faux positifs.

## Budget

Les montants sont des entiers en centimes, saisis à la main.

- **Reste à dépenser :** revenus + reprises sur l'épargne − dépenses − versements − épargne prévue pas encore
  versée. Sans revenu saisi, il est absent, pas nul.
- **Mouvements mensuels :** comptés en entier dès le premier jour du mois. Les modifier ou les arrêter vaut à
  partir du mois affiché ; les mois précédents ne changent pas.
- **Date d'atteinte :** montant restant divisé par la somme mensuelle prévue, sans intérêts.
- **Somme nécessaire pour une échéance :** montant restant réparti sur les mois jusqu'à l'échéance comprise.
- **Reste moyen :** revenus − dépenses sur les trois derniers mois complets ; il en faut au moins deux avec
  revenus et dépenses.

**Limites :** une dépense oubliée gonfle le reste à dépenser ; une seule devise, l'euro.
