# DESIGN.md — tadose

Design system figé. On implémente, on n'explore plus. Toute dérogation à une règle marquée **ABSOLU** se discute avant d'écrire du code.

Référence visuelle : canevas Claude Design « tadose — design », page **v4 · Mona Sans, ambre poussé**. La page v3 garde la même interface avec l'ancienne identité : elle est archivée.

| Artboard | Contenu |
|---|---|
| 0 · Lancement | Écran de démarrage |
| 1 · Prototype à jouer | Toute l'app mobile, jouable |
| 2 à 18 | Un parcours chacun : ajout, exploration, toast, édition, Comprendre, coucher, réglages, raccourci, suppression multiple, sources, mentions légales, nouvelle version, nouveautés, prise en main, suivi de la semaine, suivi du mois, toasts dépliés |
| Desktop 1440 × 900, Tablette 820 × 1180 | Les deux autres formats |
| Pictogrammes, Grain | Les composants graphiques |

Les pages v3, v2 et v1 sont archivées.

> v3 — décembre 2026 : tadose se comporte comme une **app native** (feuilles, dock, gestes), livrée en PWA.
>
> **v4 — décembre 2026 : même interface que la v3 (structure, tailles, gestes, feuilles), nouvelle peau.** Police Mona Sans, palette espresso et ambre poussée, grain stochastique au lieu du damier régulier, et des pixels qui bougent seulement quand il se passe quelque chose.

> Un instrument de mesure, pas un tracker. Le graphique est le produit.

---

## 0. Règles absolues

1. **ABSOLU — La trame est la signature.** Graphique, barres du suivi, pictogrammes, grain du logo et ambiance sont faits de pixels carrés. **Aucun dégradé CSS**, nulle part.
2. **ABSOLU — Deux trames, pas plus.**
   - **Grain stochastique** (bruit figé par pixel, §4.2) pour tout ce qui est grand : courbe, barres et calendrier du suivi, schéma de Comprendre. Il ne dessine aucun motif : c'est voulu, le damier régulier faisait « décor ».
   - **Matrice ordonnée Bayer 4×4** seulement pour ce qui est minuscule : pictogrammes 16 × 16 et grain du logo, où un motif régulier reste lisible.
3. **ABSOLU — Jamais de trame sous du texte.** La trame vit dans des objets (courbe, pictogrammes, schéma). Une zone tramée disparaît dès qu'une bulle de texte passe dessus. **Pas de fond tramé** : essayé en v4, refusé.
4. **ABSOLU — Le mouvement porte une information.** Les pixels bougent quand une boisson arrive, quand on ouvre Comprendre, au lancement. **Aucune animation permanente** au repos.
5. **ABSOLU — Un seul écran.** Aucune route. Tout le reste s'ouvre en **feuille** (mobile, tablette) ou en **boîte de dialogue** (desktop).
6. **ABSOLU — Zéro scroll** sur l'écran principal, de 320 × 568 au desktop. Seules les feuilles défilent.
7. **ABSOLU — La couleur ne porte jamais l'information seule.** Passé et projection : densité et trait continu ou pointillé. Sélection : couleur **et** taille, ou trait. Zone au coucher : texte « sous » ou « au-dessus du repère ».
8. **Un seul accent** (`--accent`) : les actions, « Maintenant » et la phase en cours de Comprendre (§5.4 bis). Rien d'autre.
9. Ni ombre, ni flou, ni glassmorphism. Rayons **natifs** (§5.1). Filets de 1 px.
10. Ni emoji, ni bibliothèque d'icônes. Icônes SVG maison et pictogrammes en pixels (§6).
11. Tout chiffre de caféine issu du modèle est dit **« estimé »**, ou préfixé « ≈ ».

## 1. Logo

### 1.1 Principes

- **Le nom est « tadose »** : en minuscules, **sans point final**, sans capitale initiale, même en début de phrase.
- **Le symbole est un grain de café** fait de pixels carrés en Bayer 4×4 (la matrice ordonnée est gardée pour le logo, §0).
- **ABSOLU** : ni contour, ni dégradé, ni ombre, ni pixel arrondi. Chaque pixel est allumé ou éteint, d'une seule couleur.

### 1.2 Construction

| Élément | Valeur |
|---|---|
| Forme | Ellipse inclinée à **−38°**, demi-axes 0,46 × 0,32 de la grille |
| Sillon | Courbe en S, `w = 0,075 · sin(π·u/a)`, largeur 1 cellule, sur 86 % du grand axe |
| Trame | Seuil `(B + 0,5) / 16` |
| Pixel | Carré de `1 − gap` cellule. `gap` vaut 0,12 en grand, 0,08 pour l'icône, **0** à 32 px et moins. |

Le grain est généré par `src/brand/bean.ts` (pur, testé), puis exporté en SVG et en PNG au build. Aucun fichier dessiné à la main.

### 1.3 Versions

| Version | Grille | Usage |
|---|---|---|
| **Plein** | 24 × 24 | Logo, icône PWA, carte « À propos » des réglages |
| **Diffusion** | 28 × 28 | Grand format seulement : lancement, visuels. **Jamais sous 96 px.** |
| **Minimal** | 16 × 16 | Favicon, en-tête de l'app (14 px), toute taille ≤ 32 px |

### 1.4 Wordmark et tagline

- **Mona Sans élargie** : `font-variation-settings: 'wdth' 125`, graisse 760, `letter-spacing: -0.02em`, minuscules. C'est, avec la valeur principale, le seul texte en version élargie.
- Tagline : **« Vois ce que tu bois. »** en français, **« See what you drink. »** en anglais. Elle suit la langue de l'app (§9).

### 1.5 Couleurs du logo

| Déclinaison | Grain | Wordmark | Fond |
|---|---|---|---|
| Sombre (référence) | `#F7A928` | `#F8EEDB` | `#0D0A08` |
| Clair | `#B4560E` | `#120D09` | `#F7EEDC` |

Ne jamais poser l'ambre vif sur la crème : le contraste est insuffisant.

### 1.6 Icônes d'app

| Fichier | Contenu |
|---|---|
| `icon-192.png`, `icon-512.png` | Grain plein ambre sur espresso |
| `icon-maskable-512.png` | Même icône, grain à 69 % du côté au plus (zone sûre maskable) |
| `apple-touch-icon.png` (180 px) | Fond espresso, sans transparence |
| `favicon.svg`, `favicon-32.png`, `favicon-16.png` | Grain minimal, rendu au pixel près, sans anticrénelage |

## 2. Couleurs

### 2.1 Palette source

Espresso plus profond et ambre plus franc qu'en v3.

| Nom | Hex |
|---|---|
| Espresso | `#0D0A08` |
| Torréfié | `#3A2E24` |
| Brûlé | `#B9661C` |
| Ambre | `#F7A928` |
| Miel | `#FFD68A` |
| Crème | `#F8EEDB` |

### 2.2 Tokens

| Token | Sombre | Clair | Usage |
|---|---|---|---|
| `--bg` | `#0D0A08` | `#F7EEDC` | Fond de l'écran, dock |
| `--s1` | `#1A1410` | `#EEE1C6` | Cartes (graphique, coucher, prises) |
| `--s2` | `#2A211A` | `#E3D2B2` | Groupes dans les feuilles, boutons ronds, piste des segmentés, raccourcis du dock |
| `--sheet` | `#1A1410` | `#F7EEDC` | Fond des feuilles |
| `--sep` | `#3A2E24` | `#D2BF9C` | Séparateurs 1 px |
| `--grabber` | `#55463A` | `#B7A27E` | Poignée des feuilles |
| `--fg` | `#F8EEDB` | `#120D09` | Texte, toast |
| `--muted` | `#B8A88D` | `#54473A` | Texte secondaire |
| `--grid` | `#3A2E24` | `#D2BF9C` | Grille du graphique |
| `--past` | `#F7A928` | `#B4560E` | Pixels passés, pixels qui volent |
| `--fut` | `#B9661C` | `#C77A33` | Pixels de la projection, filet de pixels du dock |
| `--line` | `#FFD68A` | `#120D09` | Trait de la courbe |
| `--ghost` | `#F8EEDB` | `#120D09` | Aperçu en pointillés d'une boisson |
| `--accent` | `#F7A928` | `#9B4A0C` | Bouton +, CTA, heure d'ajout, **tête de lecture « Maintenant »**, phase en cours |
| `--on-accent` | `#0D0A08` | `#F7EEDC` | Texte et icône posés sur l'accent |
| `--seg-on` | `#3A2E24` | `#F7EEDC` | Pastille du segmenté |

Voile : `rgba(13,10,8,.25)` derrière Ajouter et Modifier, pour garder la courbe lisible. `rgba(13,10,8,.55)` derrière les autres feuilles.

### 2.3 Contrastes (WCAG 2.2 AA), vérifiés

| Paire | Sombre | Clair |
|---|---|---|
| `--fg` sur `--bg` | 17,1 | 16,8 |
| `--fg` sur `--s1` | 15,8 | 14,9 |
| `--muted` sur `--s1` | 7,8 | 6,9 |
| `--muted` sur `--s2` | 6,8 | 6,0 |
| `--on-accent` sur `--accent` | 10,0 | 5,4 |
| `--accent` sur `--s1` (tête de lecture) | 9,3 | 4,8 |
| `--line` sur `--s1` | 13,2 | 14,9 |
| `--past` sur `--s1` | 9,3 | 3,8 |
| `--fut` sur `--s1` | 4,3 | 2,1 |

- Texte ≥ 4,5:1 partout. Éléments graphiques ≥ 3:1 : trait de la courbe, tête de lecture, repères de prise.
- Les pixels de projection peuvent descendre sous 3:1 (2,1 en clair) : la densité et le pointillé portent l'information.

### 2.4 Thèmes

Auto (`prefers-color-scheme`), Clair, Sombre. Le sombre est la référence. Une seule balise `<meta name="theme-color">`, réécrite par script selon le thème actif : des balises par `media` ne suivraient pas un thème forcé dans les Réglages.

## 3. Typographie

- **Mona Sans** seule (GitHub, licence OFL), variable sur deux axes : largeur 75 à 125, graisse 200 à 900. En woff2 auto-hébergé pour fonctionner hors ligne (fichier de github.com/github/mona-sans, ou celui de Google Fonts téléchargé au build). Repli : `system-ui, sans-serif`.
- **Deux usages seulement de la version élargie** (`'wdth' 125`, graisse 760) : la valeur principale et le wordmark. Tout le reste est en largeur normale (100). C'est ce contraste qui rend tadose reconnaissable ; il ne marche que s'il reste rare.
- **Chiffres tabulaires partout.** Pas de monospace, pas de capitales, pas d'interlettrage positif.
- **Rien de trop gros** : en v4, les tailles ont baissé par rapport à la v3, car la version élargie prend plus de place.

| Rôle | Mobile | Tablette / desktop | Largeur | Graisse | Interlettrage |
|---|---|---|---|---|---|
| Valeur principale | 50 px | 66 / 76 px | 125 | 760 | −0.025em, `line-height: .92` |
| Wordmark (en-tête) | 20 px | 20 px | 125 | 760 | −0.02em |
| Wordmark (lancement) | 44 px | 44 px | 125 | 760 | −0.02em |
| Titre d'écran (`Aujourd'hui`) | 24 px | 30 px | 100 | 620 | −0.015em |
| Titre de feuille | 20 px, 17 px avec un bouton retour | idem | 100 | 600 | −0.01em |
| Corps | 15–16 px | 15–16 px | 100 | 400 | 0 |
| Secondaire | 13–14 px | 14–15 px | 100 | 400–500 | 0 |
| Nom de boisson (Ajouter / Modifier) | 12 px | 12 px | 100 | 600 | 0 |
| Axes, unités | 11–12 px | 12 px | 100 | 400 | 0 |

`mg` est toujours plus petit que la valeur, en largeur normale et en `--muted`.

**Heures.** En français : `14h20`, `8h00`, axes `6h 10h 14h 18h 22h 2h`. En anglais : `2:20 pm`, avec `Intl.DateTimeFormat`. Le format français passe par un formateur maison, car `Intl` donne `14:20`.

## 4. Le graphique

### 4.1 Grille

- Matrice de cellules carrées `C × R`, avec un pixel allumé de **0,8 cellule**. Mobile 96 × 46, tablette 160 × 64, desktop 200 × 70. `R` suit la hauteur de la carte, de `R / 2` à `3 R` : le graphique prend toujours toute la largeur, quitte à perdre des lignes sur un écran bas.
- Rendu : un `<path>` SVG par calque, `shape-rendering="crispEdges"`.
- Axe X : de **6h à 2h** (20 h).

### 4.2 Trame : grain stochastique

Le damier Bayer est remplacé, pour le graphique, par un **bruit figé par pixel** : chaque cellule a son propre seuil, toujours le même. Le grain est chaotique mais stable : il ne scintille pas quand la courbe change, seule la hauteur bouge.

```ts
// src/chart/noise.ts — pur, testé
export const nz = (x: number, y: number, k = 0) => {
  const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v); // [0, 1)
};
// bruit de valeur lissé, pour les bords irréguliers (schéma)
export const vnz = (x: number, y: number, k = 0) => { /* interpolation smoothstep de nz aux 4 coins */ };
```

Une cellule s'allume si `intensité > nz(colonne, ligne, graine)`.

Pour une colonne de hauteur `h`, la cellule de la ligne `r` a l'intensité `(0,06 + 0,94 · ((r + 0,5) / h)^1,5) · densité`.

| Calque | Densité | Couleur | Trait du haut |
|---|---|---|---|
| Passé | 1 | `--past` | Continu, `--line` |
| Projection | 0,6 | `--fut` | Pointillé |
| Aperçu d'une boisson | 0,34 (seuil fixe) | `--ghost` | Pointillé `--ghost` |

- **Sommet plein** : les 2 cellules juste sous le trait du haut de chaque colonne (passé et projection) sont toujours allumées, quelle que soit la densité, pour que le profil de la courbe se lise même en vignette (320 px). Aperçu et carrés du suivi exclus.
- **Liseré (sombre seulement)** : une cellule `--rim` (= `--bg`, transparent en clair) est posée sous chaque cellule du trait du haut, pour que `--line` (#FFD68A) se détache de `--past` (#F7A928), deux tons de luminance proche (rapport 1,43). Le rapport entre `--line` et le liseré est de 14,3. Le liseré prend la place de la première cellule du sommet plein.
- **Poussière** : au-dessus du sommet de chaque colonne, jusqu'à 3 cellules s'allument avec une probabilité `0,065 · e^(−(k−1)/1,2)` (× 0,6 pour la projection), `k` étant la distance au sommet. Quelques grains s'échappent de la courbe et se raréfient en montant. Ils ne touchent jamais le trait `--line`, qui reste la lecture exacte.
- **Frisson à l'arrivée d'une boisson** : pendant la transformation de la courbe (§8), une part des cellules change de graine toutes les 70 ms (`graine = 40 + floor(t / 70)`). Cette part décroît de 100 % à 0 en 900 ms (`nz(x, y, 99) < t / 900` garde la graine 0), puis tout est figé. Sans mouvement réduit seulement.
- Les barres de la semaine et les carrés du calendrier du suivi utilisent le même grain.

### 4.3 Échelle

`yMax = max(200, ceil((pic + 150) / 100) × 100)`. Graduations tous les 100 mg ; quand elles seraient trop serrées pour la hauteur du graphique, le pas passe à 200, 500 puis 1 000 mg. L'échelle est calculée **sans l'aperçu**, pour que choisir une boisson ne fasse pas sauter le graphique.

### 4.4 Ce qui se superpose

| Élément | Rendu |
|---|---|
| Maintenant | **Tête de lecture** : une colonne de pixels `--accent` (une cellule de large, toutes les lignes, pixel de 0,8 cellule) à la colonne de l'heure actuelle, seulement aujourd'hui. **Coiffée d'une étiquette « Maintenant »** (11 px 650, fond `--accent`, texte `--on-accent`, rayon 6 px) en haut du graphique. L'étiquette se masque quand une autre bulle occupe le haut : heure explorée, heure d'ajout, glisser-déposer, prise sélectionnée ; la colonne reste. |
| Coucher | Trait pointillé en `--muted` |
| Heure explorée | Trait `--fg`, carré 2 × 2 sur la courbe, bulle `17h30` au-dessus |
| Heure d'ajout | Pendant l'ajout à une autre heure : trait **pointillé `--accent`** et bulle accent `17h30`. Il suit le pas de ±15 min. |
| Prise | Repère rond de 22 px en bas du graphique, avec son pictogramme 12 px (desktop, ≥ 1 024 px : 28 px et pictogramme 16 px, décision d'Andréa du 2026-12-10). Fond `--s2`. |
| Prise sélectionnée | Repère en `--accent`, agrandi à 1,18, trait vertical `--fg` à son heure |
| Glisser-déposer | Contour pointillé accent autour du graphique, bulle `17h30 · +12 mg au coucher` |
| Nouvelle prise | Tick accent qui s'estompe, et la courbe qui se transforme (§8) |

## 5. Composants

### 5.1 Rayons

| Élément | Natif (référence) | Strict (option du canevas) |
|---|---|---|
| Carte | 18 px | 4 px |
| Feuille | 22 px en haut | 6 px |
| Groupe dans une feuille | 14 px | 4 px |
| Bouton, CTA | 16 px | 4 px |
| Puce | 16 px | 4 px |
| Segmenté (piste / pastille) | 10 / 8 px | 3 / 2 px |
| Toast | 14 px | 4 px |
| Boutons ronds, pastilles | 999 px | 999 px |

### 5.2 Écran principal (mobile 390 × 844)

De haut en bas :

1. **En-tête.**
   - À gauche : le grain minimal 14 px et `tadose · ven. 4 déc.`, avec le titre `Aujourd'hui` en dessous (taille au §3 : 24 px sur mobile).
   - À droite : jour précédent, jour suivant, **Suivi** (icône à trois barres), Réglages, en ronds de 36 px dans des cibles de 44 px.
2. **Carte du graphique**, hauteur fixe de 322 px.
   - Ligne de lecture : la valeur en grand, et à droite une pastille. Selon l'état, la pastille affiche :
     - la tendance (`▼ En baisse`, avec un rond ⓘ), qui ouvre Comprendre ;
     - `+ Ajouter à 17h30` en accent, quand une heure est choisie ;
     - deux boutons ronds Modifier et Supprimer, quand une prise est sélectionnée.
   - Légende, à gauche : `Estimation à 14h20, maintenant`, ou pour une prise sélectionnée : pictogramme + `Espresso · 8h00 · 8 mg au coucher`.
   - Légende, à droite : `Maintenant` ou `Fermer`, en pastille « action texte » de 24 px (§5.5).
   - En dessous : le graphique, l'axe des heures, puis une ligne d'aide.
3. **Rangée Coucher**, carte de 56 px : `Au coucher, 23h00`, zone en texte, `≈ 30 mg`, chevron. Elle ouvre la feuille Coucher.
4. **Prises** : les 2 dernières prises (pictogramme, nom, heure, mg), plus `Tout voir` avec le nombre du jour.
5. **Dock** : 3 raccourcis (pictogramme, nom court, `+60 mg`) et un bouton **+** accent de 56 px.
   - Fond `--bg`. Son bord haut est un **filet de pixels** : un pixel `--fut` de 2 × 2 px tous les 6 px (motif répété en `background-image` SVG, pas de dégradé).
   - Pas de panache de grain au-dessus : essayé en v4, retiré. L'écran sans scroll remplit la place jusqu'au dock, la liste l'aurait toujours touché.
   - Quand une heure est choisie, un bandeau `Ajout à 17h30 · Maintenant` s'affiche au-dessus.
   - Le compteur de prises du jour sur un raccourci affiche 1, 2, 3, puis `9+`.

### 5.2 bis Prise en main

Au premier lancement, une visite guidée en 5 étapes. On peut la passer à tout moment, et la relancer depuis Réglages (« Revoir la prise en main »).

- **Projecteur** : un seul voile `rgba(13,10,8,.66)`, découpé par `clip-path: path(evenodd, écran + zone arrondie)`, et un contour accent de 2 px découpé de la même façon. La zone éclairée reste utilisable, car le découpage laisse passer les touchers ; le voile bloque le reste. Le projecteur glisse d'une zone à l'autre en .28 s, et ne bouge pas si « réduire les animations » est activé.
- **Carte** : fond `--sheet`, filet `--sep`, rayon 16 px, placée au-dessus ou en dessous de la zone.
  - En haut : « Prise en main · 2 sur 5 » (13 px `--muted`) et le lien `Passer`.
  - Titre en 18 px 600, texte en 15 px `--muted`.
  - En bas : les points de progression (pixels carrés de 6 px, l'actif étiré à 16 px en accent), `Retour` (bouton à filet) et `Suivant` (accent), qui devient `C'est parti` à la dernière étape.
- **Étapes** :
  1. la courbe ;
  2. le dock (on peut essayer) ;
  3. toucher l'heure sur la courbe ;
  4. la ligne Coucher ;
  5. l'en-tête (jours, suivi, réglages).
- Rien n'est posé par-dessus l'écran en dehors de la visite. Une fois la visite passée ou finie, la liste vide dit « Aucune prise ce jour. Touche une dose en bas pour commencer. » et propose « Voir un exemple » (pastille `--s2`), aussi présent à l'étape 1 en bouton à filet, tant qu'aujourd'hui est vide.
- **Journée d'exemple** (SPEC §5.1) : même écran, sans élément posé par-dessus. Le titre dit « Exemple », la date devient « Rien n'est enregistré », et une barre de la hauteur du dock porte la phrase et le bouton accent. Aucune animation propre.
- Tablette et desktop : mêmes étapes, zones mesurées dans le vrai code (`getBoundingClientRect`). Sur desktop, l'étape du dock vise le panneau d'ajout.

### 5.3 Feuilles

- **Mobile** : la feuille arrive du bas avec une poignée de 36 × 5 px. Son en-tête reste visible pendant le défilement et contient :
  - le bouton retour (`‹ Réglages`), s'il y a lieu ;
  - le pictogramme, seulement dans la feuille Modifier ;
  - le titre ;
  - une croix dans un rond de 30 px.
- **Hauteur** fixe par feuille, et jamais plus que la hauteur de l'écran moins 44 px :

  | Feuille | Hauteur |
  |---|---|
  | Ajouter | 396 px |
  | Modifier | 540 px |
  | Journal | 640 px |
  | Coucher, Raccourci | 560 px |
  | Ma boisson | 500 px |
  | Comprendre | 660 px |
  | Réglages, Sources, Mentions | 800 px |

- **Marge du bas** : `max(34px, safe-area + 16px)`.
- **Tablette** : feuille de 640 px de large, centrée, depuis le bas.
- **Desktop** : boîte de dialogue centrée avec un fondu. Pas de poignée, et on ne la ferme pas en glissant.
- Ajouter et Modifier gardent un voile léger, pour que l'on voie la courbe réagir.

### 5.4 Toasts (d'après Sonner, Emil Kowalski)

- Bandeau `--fg` de 48 px (50 px en desktop), à 116 px du bas (152 px avec le bandeau d'heure). Contenu : le pictogramme de la prise, le texte court (« Double espresso ajouté », « ajouté à 9h30 »), et l'action en pastille inversée.
- **Pile de 3 au plus** : chaque nouveau toast passe devant. Les précédents restent derrière, décalés vers le haut et réduits : rang 1 à `translateY(-14px) scale(.95)`, rang 2 à `translateY(-28px) scale(.9)`, `transform-origin` en bas. Tous ont la même hauteur, donc les bords s'alignent. Le contenu des toasts de derrière est masqué. Un 4ᵉ fait sortir le plus ancien.
- **Ajouts répétés** : la même boisson ajoutée de nouveau tant que son toast est devant ne crée pas de nouveau toast. Le toast existant compte (« Espresso ajouté · ×3 »), son minuteur repart de zéro, et son `Annuler` retire toutes ces prises. On évite ainsi qu'une série de touchers rapides fasse défiler la pile. Le compteur change sans animation.
- **Déplier** : toucher la pile (ou la survoler à la souris) l'ouvre en liste, avec 8 px d'écart. Chaque toast y garde son propre `Annuler`. Toucher à nouveau, ou sortir le pointeur, la replie.
- **Fermer** : glisser vers le bas. Le toast suit le doigt. Il part au-delà de 45 px, ou si la vitesse dépasse 0,11 px/ms. Vers le haut, il freine (résistance) au lieu de bloquer net.
- **Durées** : 5 s pour un ajout, 6 s pour une suppression, 8 s pour un import. Le minuteur se met en pause quand la pile est dépliée, pendant qu'on la touche, quand une feuille la cache, et quand l'onglet est en arrière-plan (`visibilitychange`). Le message de mise à jour reste jusqu'à l'action.
- **Mouvement** : entrée par le bas (`translateY(140 %)` vers sa place). En sortie, un toast glissé continue vers le bas. Un toast fermé, annulé, expiré ou poussé par un 4ᵉ s'efface sur place en descendant de 12 px : il ne retraverse jamais la pile. Les autres glissent vers leur nouveau rang. `transform .4s ease` et `opacity .3s ease`, en transitions CSS pour pouvoir être reprises en plein vol quand on ajoute vite. Sans transition pendant le glissement. Avec « réduire les animations », il ne reste que le fondu.
- Les toasts restent cachés tant qu'une feuille est ouverte.
- **Variante mise à jour** :
  - marges latérales de 12 px (au lieu de 16) ;
  - texte 14 px : « **tadose 1.1** est prête », la version en 600 ;
  - pastille `Recharger` de 32 px, inversée (fond `--bg`, texte `--fg`), 13 px 600 ;
  - lien `Nouveautés` 13 px souligné ;
  - `×` à 70 % d'opacité, dans une cible de 44 × 44 px.
- **Feuille Suivi** (800 px), ouverte par l'icône de l'en-tête ou par le Journal :
  - un segmenté `Semaine | Mois`, puis la période avec des chevrons ronds (`Cette semaine`, `La semaine dernière`, `Novembre 2026`) ;
  - **semaine** : 7 barres au grain stochastique (§4.2), d'une seule couleur `--past`, plus denses en haut comme la courbe. La barre sélectionnée passe en `--line`, et son jour en gras. La ligne pointillée des 400 mg porte l'étiquette « 400 mg, repère EFSA ». Sous les barres, l'initiale et le numéro du jour ; les jours à venir sont à 45 % ;
  - **mois** : un calendrier de 7 colonnes. Chaque jour est un carré de 8 × 8 pixels au grain stochastique dont la densité vaut mg / 400. Aujourd'hui a un contour accent, le jour sélectionné un contour `--fg`. Une légende montre trois densités entre « 0 mg » et « 400 mg et plus » ;
  - une carte détail : « Touche un jour pour voir son détail », puis « Mar. 1 déc. », « 180 mg bus · ≈ 61 mg au coucher · dernière à 16h45 » et le lien `Voir ce jour` ;
  - 4 tuiles en grille 2 × 2 : par jour en moyenne, au coucher en moyenne, dernière boisson vers, nuits au-dessus du repère ;
  - une note : « Des estimations et des repères, jamais des objectifs. »
- **Feuille Modifier** (540 px) : le segmenté des catégories et la rangée de boissons, comme dans Ajouter. La boisson de la prise est cochée. Viennent ensuite Quantité (−/+ 10 mg) et Heure (−/+ 15 min), puis Supprimer et Terminé.
- **Feuille Nouveautés** :
  - en haut, une carte « prête » sur fond `--s2`, avec le grain minimal dans un carré `--bg` et le CTA accent `Recharger` ;
  - les versions en 18 px 600, avec un filet `--sep` en dessous ;
  - les groupes en 13 px `--muted` ;
  - les entrées en 15 px, avec une puce carrée de 5 px en `--accent` (un pixel, comme la trame).

### 5.4 bis Feuille Comprendre

- **Schéma animé en tête** (carte `--s2`, rayon 14 px, padding 14 px) : « Comment ça agit ».
  - SVG de 96 × 30 cellules, cellule pleine, `crispEdges`. Une tasse en pixels `--muted` à gauche.
  - 120 grains suivent chacun une phase `(t / 6 400 ms + nz(j)) mod 1`. Sortie rapide de la tasse (12 % du cycle pour 15 cellules), longue présence « dans le sang » (50 % du cycle pour 30 cellules, en `--past`), puis lente disparition vers la droite (38 % du cycle, en `--fut`, chaque grain s'éteint avec une probabilité qui croît avec x). Trajectoire verticale par bruit de valeur, amplitude qui s'ouvre en sortant de la tasse, petite agitation par image.
  - **Cadence pixel** : l'image ne change que toutes les 110 ms (≈ 9 images/s), comme une animation image par image. Pas de lissage.
  - Légende en dessous, hors de la trame : `Boisson` · `Dans le sang · 45 min` · `½ en 5 h` (la demi-vie suit le réglage). 13 px `--muted`.
  - L'animation ne tourne que **feuille ouverte et page visible**. Avec « réduire les animations », une **image fixe composée** (calculée par `diagramStill`, sans `requestAnimationFrame`) : un amas dense de grains `--past` « dans le sang », centré sous le libellé du milieu (cellules 38 à 57), quelques grains entre la tasse et l'amas, et presque rien (au plus 2 grains `--fut`) vers « ½ en 5 h ».
  - Le SVG porte un `role="img"` et un `aria-label` qui dit la phrase entière ; la légende est `aria-hidden`.
- **Colonne des phases** : à gauche de la liste Absorption / Pic / Élimination, les pastilles numérotées sont remplacées par **une colonne de barres de pixels** (22 px de large, sur toute la hauteur de chaque ligne de la liste).
  - 12 barres par phase, de 0,55 cellule de haut. Leur longueur (1 à 6 cellules) suit la courbe couchée à la verticale : elle monte pendant l'absorption, plafonne au pic, puis décroît en exponentielle pendant l'élimination. Lue de haut en bas, la colonne entière dessine la courbe.
  - Couleur : phases passées en `--fg`, **phase en cours en `--accent`**, phases à venir en `--muted` à 55 %. La phase en cours garde aussi le texte « · maintenant » dans son titre (la couleur ne porte pas l'information seule).

### 5.5 Contrôles

| Contrôle | Spécification |
|---|---|
| Segmenté | Piste `--s2` de 36 px. La pastille `--seg-on` (largeur d'une option) glisse d'une option à l'autre en `translateX`. |
| Segmenté des catégories | Trois options égales. Avec `Perso`, quatre colonnes `1 / 1 / 1,7 / 1` : « Énergie, soda » reste entier à 320 px, et la pastille prend la largeur de son option. |
| Champ de texte | Une ligne de groupe de 52 px : libellé à gauche, saisie à droite en 17 px 600 (jamais moins de 16 px, sinon iOS zoome), unité en `--muted`. Le contour accent du focus entoure toute la ligne, au doigt aussi. L'aide et le résultat sont une note sous le groupe. |
| CTA | Aplat `--accent` de 52 px, texte `--on-accent` 17 px 600 |
| Bouton rond | Rond `--s2` de 30 à 40 px, dans une cible de 44 px |
| Ligne de groupe | Hauteur 48 à 62 px. Libellé à gauche, valeur ou `›` à droite, séparateurs `--sep`. |
| Lien | `--fg` souligné, avec un décalage de 3 px. **Réservé aux vrais liens** : Ko-fi, sources ↗, licence, dépôt, et « Mentions légales » dans le footer desktop. |
| Action texte | Pastille de 32 px (24 px dans la ligne de légende du graphique), fond `--s2`, texte `--fg` 13–15 px 600, dans une cible de 44 px. Cas : Maintenant, Fermer, Voir ce jour, Passer, Sélectionner. Dans le toast, la pastille est inversée (`--bg` sur `--fg`) pour Annuler et Recharger. Nouveautés y est une pastille à filet. |
| Pas à pas (heure) | `−` et `+` de 44 px en `--s1`, valeur au centre en 17 px 600 |
| Cible tactile | **44 × 44 px minimum** |
| Focus | `outline: 2px solid var(--accent)`, au clavier uniquement (`:focus-visible`) |

### 5.6 Desktop (1440 × 900) et tablette (820 × 1180)

- **Desktop** :
  - En-tête pleine largeur : logo, `tadose · date`, navigation de jour au centre, `Comprendre` et Réglages à droite.
  - Colonne de gauche : la carte du graphique, puis en dessous la carte Coucher (320 px) et la carte Prises.
  - Colonne de droite : le **panneau d'ajout permanent**, de 400 px, avec les raccourcis, les catégories, une grille de 4 boissons par rangée (au-delà de deux rangées, avec les boissons perso, elle défile et la troisième dépasse), l'heure, l'impact et le CTA.
  - Footer de 44 px : une phrase sur les données, le lien `Mentions légales et crédits`, et la pastille `Soutenir le projet sur Ko-fi`.
- **Tablette** : le même écran que sur mobile, en plus large. Le graphique prend 160 colonnes, et Coucher et Prises sont côte à côte.

## 6. Pictogrammes et icônes

- **Boissons** : cartes de 16 × 16 pixels, une par boisson : `esp`, `dbl`, `ris`, `lun`, `fil`, `cap`, `lat`, `dec`, `noi`, `ver`, `mat`, `mte`, `ene`, `enl`, `col`, `perso`. Elles servent aussi de source aux **pixels qui volent** à l'ajout (§8.2).
  - Niveaux : `#` plein, `+` 50 %, `:` 25 %, `.` 12,5 %. Les niveaux intermédiaires sont tramés en Bayer, d'une seule couleur.
  - Le pictogramme **suit la prise partout** : dock, liste, journal, repère, en-tête de prise sélectionnée, feuille Modifier, toast, glisser-déposer.
- **Icônes d'interface** : SVG en trait de 1,5 à 2 px, `currentColor`, extrémités arrondies. Le jeu :
  - chevrons, curseurs (réglages), croix, plus ;
  - crayon, corbeille, lune (coucher), ⓘ, flèche sortante ↗.
- Les icônes décoratives portent `aria-hidden`. Un bouton qui n'affiche qu'une icône porte un `aria-label`.

## 7. Zéro scroll

- Conteneur `100dvh`, `overflow: hidden`, safe areas respectées.
- La maquette est calée sur 390 × 844. Pour les écrans plus petits, l'ordre de repli proposé est :
  1. retirer une prise de la liste ;
  2. passer le titre `Aujourd'hui` sur la ligne de date ;
  3. réduire la carte du graphique jusqu'à 260 px au minimum.
- Téléphone couché (paysage, 500 px de haut au plus) : deux colonnes. La carte du graphique prend la hauteur à gauche ; à droite, 42 % de la largeur et 320 px au plus, la rangée Coucher (48 px) et les prises.
- À valider en 320 × 568, 375 × 667, 390 × 844, 430 × 932, 820 × 1180 et 1440 × 900.

## 8. Mouvement

Règles (d'après Emil Kowalski) :

- **On n'anime que `transform`, `opacity` et `clip-path`.** Jamais `top`, `left`, `width` ni `height`.
- Transitions CSS, pas `@keyframes`, pour pouvoir interrompre un mouvement en cours.
- Moins de 300 ms pour l'interface. Seuls la feuille (courbe iOS) et le lancement, rare, dépassent.
- `ease-out` pour entrer et sortir, la courbe `cubic-bezier(.32,.72,0,1)` pour ce qui glisse. Jamais `ease-in`, jamais depuis `scale(0)`.
- Rien n'est animé pendant un geste direct (doigt, flèches du clavier) : l'élément colle au doigt.
- L'action la plus fréquente est la moins animée.
- **Exceptions** : les animations image par image (morphing de la courbe, frisson, pixels qui volent, schéma de Comprendre) écrivent l'attribut `d` de leurs `<path>` dans une boucle `requestAnimationFrame` ; c'est le seul cas où l'on anime autre chose que `transform`, `opacity` et `clip-path`. L'écran de lancement, joué une fois et jamais interrompu, peut suivre une chronologie (`@keyframes` ou Web Animations).

| Mouvement | Valeur |
|---|---|
| Courbe | Les nouvelles valeurs se transforment depuis l'affichage courant en **350 ms** `ease-out`. Le chiffre suit la courbe. |
| Feuille | Ouverture `transform .38s cubic-bezier(.32,.72,0,1)`, fermeture en .30 s. La hauteur change d'un coup, sans animation. Le voile s'ouvre en .30 s et se ferme en .24 s, en `ease-out`. |
| Glisser une feuille | Elle suit le doigt sans transition. Relâchée au-delà de 25 % de sa hauteur, ou vite (> 0,6 px/ms), elle se ferme. Sinon, elle revient en place. |
| Toast | Pile façon Sonner (§5.4) : `transform .4s ease`, entrée et sortie par le bas, glisser pour fermer |
| Appui | `scale(.97)` en .12 s `ease-out`, pour tous les boutons |
| Segmenté | La pastille glisse en `transform: translateX(n × 100 %)`, .24 s |
| Couleur (sélection, fond) | .18 s `ease` |
| Bulle d'heure, repère, glisser | Aucune transition : l'élément suit le doigt |
| Projecteur de la prise en main | `clip-path: path(evenodd, …)` qui découpe la zone (coins arrondis) et son contour, .28 s |
| Badge | Effet « pop » à 1,3 au premier ajout |
| Retour haptique | `navigator.vibrate(8)` à l'ajout, à la suppression et à la fermeture par glissement |

| Arrivée d'une boisson | Le pictogramme du raccourci se défait en pixels qui volent jusqu'à la courbe (§8.2), puis le grain de la courbe frissonne et se fige (§4.2) |
| Tête de lecture | Aucune animation : elle est à sa place |
| Schéma de Comprendre | Image par image, 110 ms, feuille ouverte seulement (§5.4 bis) |

**Ce qui ne bouge jamais au repos** : la tête de lecture, le logo d'en-tête, la courbe. Un mouvement continu en bordure d'écran attire l'œil en permanence ; tadose ne fait pas ça.

`prefers-reduced-motion: reduce` coupe tous les déplacements (transform, clip-path, vol, frisson, schéma animé) ; les fondus d'opacité restent. La courbe saute alors directement à sa valeur, sans vol de pixels ni frisson.

### 8.1 Écran de lancement

Le grain se construit, puis se défait pour construire la page. Pas de coupure : ce sont les mêmes pixels.

| Temps | Ce qui se passe |
|---|---|
| 0 – 1 040 ms | 210 pixels dispersés se rassemblent en grain (Bayer, ambre `#F7A928`) |
| 900 / 1 100 ms | Le mot `tadose` apparaît, puis la tagline |
| 1 420 – 1 640 ms | Le mot et la tagline s'effacent en remontant de 6 px |
| 1 480 – 2 340 ms | Chaque pixel quitte le grain pour une cellule sous la courbe du jour, de gauche à droite (décalage de 0 à 300 ms selon la colonne), en rétrécissant de 6 à 2,8 px (0,8 cellule) |
| 1 520 – 1 940 ms | Le fond espresso s'efface : l'app apparaît dessous |
| dès 1 520 ms | L'app entre par blocs : en-tête, carte du graphique, Coucher, Prises, dock. Chaque bloc fait un fondu (.4 s `ease-out`) et monte de 14 px (.45 s), avec 60 ms d'écart entre deux blocs. Le graphique se découvre de gauche à droite (`clip-path`, .45 s `cubic-bezier(.77,0,.175,1)`, après 120 ms). |
| 2 120 – 2 410 ms | Les pixels volants s'effacent : la vraie courbe a pris leur place |
| 2 420 ms | Fin. L'app répond aux touchers dès 1 700 ms. |
- **Au premier chargement de la session seulement**, et **2,5 s au plus**. Il n'y a ni bouton « passer » ni rejouer.
- Avec mouvement réduit : le grain et le nom sont déjà en place, puis tout se fond en 300 ms après 1,1 s. L'app s'affiche sans entrée par blocs.

### 8.2 Ajout : les pixels qui volent

Inspiré de l'exploration « a thinking state that isn't a spinner » : **une seule matière qui change d'état**. Quand on touche un raccourci, la boisson entre littéralement dans la courbe.

| Étape | Valeur |
|---|---|
| Source | Les pixels du pictogramme du raccourci touché (carte 16 × 16 de `pictograms.json` ; un pixel `+` part avec une chance sur deux, `:` une sur quatre, `.` une sur huit), à leur place exacte à l'écran |
| Cible | Une cellule tirée au hasard (graine fixe) dans **la zone que la prise ajoute** : entre l'ancienne et la nouvelle courbe, colonne par colonne. Cette zone est surtout dans les heures qui viennent, car la caféine met du temps à monter : les pixels montrent où la boisson va compter. |
| Départ | Décalé par pixel : `60 ms · nz + 5 ms × (15 − ligne)` (le bas du pictogramme part en premier) |
| Trajet | 320 ms, `ease-in-out` cubique (mouvement à l'écran). Courbe de Bézier quadratique avec un point de contrôle tiré au hasard : jusqu'à ±60 px à l'horizontale, 30 à 140 px au-dessus du plus haut des deux points. Chaque pixel a son arc : c'est le côté chaotique. |
| Taille | De 1 px (taille du pictogramme) à 0,8 cellule du graphique |
| Arrivée | Le pixel disparaît en touchant sa cellule ; la courbe, qui a commencé à se transformer **150 ms après le toucher**, l'a déjà remplie |
| Pictogramme du raccourci | Opacité 0 pendant le vol (≈ 380 ms, transition .18 s `ease-out`), puis revient |
| Couleur | `--past` |
| Calque | Un SVG plein écran, `pointer-events: none`, au-dessus du dock et sous les feuilles et les toasts |

- **Seulement au toucher ou au clic.** Pas de vol pour un ajout au clavier (Entrée sur un raccourci), ni par la feuille Ajouter, ni par glisser-déposer (le pictogramme suit déjà le doigt). Pas de vol avec « réduire les animations ».
- Durée totale ≈ 500 ms : au-delà de la règle des 300 ms, acceptable parce qu'un ajout arrive quelques fois par jour et que le mouvement dit ce qui se passe.
- Implémentation : positions calculées une fois au toucher (`getBoundingClientRect` du pictogramme et du graphique, ramenés à l'échelle de la racine), puis animées dans une boucle `requestAnimationFrame` qui écrit un seul attribut `d` de `<path>`. Les cibles se calculent à la première image, quand l'ancienne et la nouvelle courbe sont connues.

## 9. Ton éditorial et langue

- Tutoiement, phrases courtes, aucun jugement (pas de « trop », « bien », « mauvais »).
- Les repères EFSA sont des **seuils de sécurité, jamais des objectifs**.
- Toutes les chaînes viennent de `i18n/fr.json` et `i18n/en.json` (309 clés, format ICU). L'option Auto suit `navigator.language`.
