# Design system

Code : `packages/ui`. Tokens : `packages/ui/src/theme.css`.

> Construit d'après la direction artistique écrite : aucune maquette n'était disponible. Les tokens
> étant centralisés, un recalage se fait d'abord dans `theme.css`.

## Principes

- **La valeur, puis sa courbe** : chaque mesure importante montre son chiffre, l'écart à l'habitude et son
  évolution (`MetricTrend`), sans rien à déplier. Les tableaux et la méthode restent dans des sections
  repliées (`Disclosure`, `MoreDetails`). Un indicateur jamais mesuré est nommé, sans graphique vide.
- La donnée est l'élément le plus visible. Le vert forêt signale l'action et l'état actif.
- L'orange signale un point de vigilance, le rouge une erreur ou une action destructive. Jamais la
  couleur seule : toujours un mot ou une icône.
- **Sobre, comme une page écrite à la main** : fond blanc, police du système, texte et filets. Une section
  se sépare de la suivante par un trait, sans carte, ombre ni fond teinté.
- Une icône seulement là où elle remplace un mot : flèches, suppression, barre mobile. Pas de pastille.
- Des **photographies** de nature et de sport sous le titre, telles quelles : aucun texte ne les recouvre.
  Origine : [images.md](images.md). La **plage personnelle** situe chaque mesure par rapport aux habitudes.
- Le nom et le logo n'apparaissent pas dans les pages, seulement dans l'onglet du navigateur.
- Pas d'effet de verre, de lueur, de dégradé décoratif ni d'emoji.

## Tokens

| Token                           | Usage                                                            |
| ------------------------------- | ---------------------------------------------------------------- |
| `canvas`, `surface`             | Fond au survol, fond de page                                     |
| `ink`, `muted`                  | Texte principal, texte secondaire                                |
| `line`, `control`               | Séparateurs, contours de champs (contraste ≥ 3:1)                |
| `forest`, `forest-deep`         | Action principale, survol et aplats sombres                      |
| `sage`, `sage-soft`             | Repères secondaires, fonds doux                                  |
| `caution`, `danger`             | Repères visuels ; versions `-ink` pour le texte, `-soft` en fond |
| `radius-control`, `radius-card` | 4 px                                                             |

Écarts à la palette indicative : le texte secondaire passe de `#68736D` à `#5F645F`, et le texte de
vigilance de `#D99A36` à `#80520D`, pour atteindre le contraste WCAG AA (4,5:1).

## Composants

| Famille     | Composants                                                                                         |
| ----------- | -------------------------------------------------------------------------------------------------- |
| Actions     | `Button`, `IconButton`, `buttonClass` (liens)                                                      |
| Conteneurs  | `Card`, `CardHeader`, `Metric`, `DataList`, `DataTable`, `Dialog`, `Disclosure`, `MoreDetails`     |
| Formulaires | `TextField`, `TextArea`, `SelectField`, `SearchField`, `Switch`, `SegmentedControl`, `RatingField` |
| Retours     | `Badge`, `Notice`, `EmptyState`, `Skeleton`, `ProgressBar`, `ToastProvider`                        |
| Graphiques  | `TimeChart`, `ScatterPlot`, `SegmentBar`, `PersonalRange`, `CalendarHeatmap`, `Hypnogram`          |

L'import de fichiers et les menus contextuels seront ajoutés avec la première fonctionnalité qui les
utilise.

## Petits écrans

- Sous 768 px : barre de navigation en bas, commandes d'en-tête et boutons d'envoi sur toute la largeur,
  fenêtres calées en bas. À partir de 768 px : menu latéral.
- Les colonnes d'une page dépendent de la largeur du contenu (`@md`, `@2xl`, `@4xl`), jamais de celle de
  l'écran : le menu latéral en occupe une partie.
- Au doigt (`pointer-coarse`) : commandes de 44 px, et champs en 16 px pour que Safari ne zoome pas.
- Des onglets trop nombreux passent à la ligne : aucun ne se cache hors de l'écran.

## Graphiques

- Une seule échelle verticale. Deux unités différentes : deux graphiques.
- Couleurs catégorielles dans l'ordre fixe de `SERIES_COLORS`, quatre séries au plus.
- `ChartFrame` fournit un tableau équivalent à chaque graphique temporel.
- Graduations rondes calculées par `niceTicks`, en base 60 pour les durées. Segments droits, sans lissage.
- Une mesure absente interrompt la courbe et se lit « Absent » dans l'infobulle.

## Accessibilité

Cible WCAG 2.2 AA : focus visible, navigation au clavier, cibles d'au moins 36 px à la souris et
40 px au doigt, animations réduites
sur demande du système. Les pages principales passent axe dans les tests end-to-end ; cela ne remplace
pas un audit avec lecteur d'écran, qui reste à faire.
