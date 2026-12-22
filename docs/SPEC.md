# SPEC.md — tadose

Spécification fonctionnelle de la v1.0. Elle se lit avec **DESIGN.md** (l'apparence), **SCIENCE.md** (les calculs) et **i18n/** (tous les textes). En cas de conflit, SCIENCE.md tranche les chiffres, DESIGN.md le visuel, et cette spec le comportement. Le prototype du canevas (page v4 · Mona Sans, ambre poussé) ne départage que si les docs se taisent.

> Une chose, bien faite : rendre visible la caféine dans l'organisme.

---

## 1. Contrat produit

- Gratuit. Pas de compte, de tracking, de pub, de backend ni d'IA.
- 100 % front, **offline-first**, PWA installable.
- Les données restent sur l'appareil. Export et import en JSON. L'image « Partager ma journée » est faite sur l'appareil et ne part que par le choix de la personne.
- FR et EN. Thème Auto, Clair ou Sombre.
- Soutien facultatif via Ko-fi (`https://ko-fi.com/andrealarboulletmarin`), jamais en interruption.
- **Hors périmètre v1** : notifications, gamification (séries, badges de réussite), objectifs, synchronisation, intégration santé, widgets. Les **boissons personnalisées** (« Ma boisson »), d'abord écartées, sont dans l'app (§6).

## 2. Stack et conventions

| Sujet | Choix |
|---|---|
| Interface | React + TypeScript strict |
| Build | Vite avec `vite-plugin-pwa` en `registerType: 'prompt'` (§9.4). Les icônes sont générées depuis `src/brand/bean.ts`. |
| Police | Mona Sans variable (largeur 75–125, graisse 200–900), woff2 auto-hébergé, sous-ensemble latin étendu |
| Styles | CSS pur et variables CSS, sans bibliothèque |
| Graphique | SVG natif, un `<path>` par calque |
| Stockage | IndexedDB via `idb-keyval` |
| i18n | `i18n/fr.json` et `i18n/en.json` (ICU MessageFormat), avec un `t()` maison ou `@formatjs/intl-messageformat` si le pluriel l'exige |
| Tests | Vitest pour le moteur à 100 %, les helpers de dates et l'i18n. Playwright pour le zéro scroll et les feuilles. |
| Hébergement | Statique |
| Licence | AGPL-3.0 |
| Code | En anglais, commentaires en français, brefs |
| Changelog | `CHANGELOG.md` mis à jour à chaque version |

## 3. Structure

```
src/
├── engine/        # pur TS : model.ts (Bateman), series.ts, daily.ts (journée 06:00 → 02:00) + tests
├── chart/         # dither.ts (Bayer, paths, pur), DitherChart.tsx, marks (repères), scrub, drop zone
├── brand/         # bean.ts, drinks.ts (pictogrammes 16 × 16), Logo.tsx, Pictogram.tsx
├── screen/        # Header, ChartCard, BedRow, RecentIntakes, Dock, Toast, Splash
├── sheets/        # SheetHost (pile, gestes, focus, historique), Add, Edit, Journal, Bed, Learn,
│                  # Settings, Shortcut, Sources, Legal
├── desktop/       # AddPanel permanent, Footer
├── data/          # beverages.ts, references.ts
├── storage/       # repository IndexedDB, migrations, export / import
├── i18n/          # fr.json, en.json, t(), formatTime()
└── styles/        # tokens.css, base.css, un CSS par composant
```

## 4. Modèle de données

```ts
type Intake = {
  id: string;          // uuid
  drinkId: string;     // 'esp', 'dbl', … (DESIGN.md §6), ou l'id d'une boisson perso
  name: string;        // copié au moment de la prise
  mg: number;          // copié au moment de la prise
  takenAt: number;     // epoch ms
};

type Settings = {
  halfLifeH: 3 | 5 | 7;
  bedtime: string;                         // 'HH:MM', de 12:00 à 11:30 le lendemain, par pas de 30 min
  theme: 'auto' | 'light' | 'dark';
  lang: 'auto' | 'fr' | 'en';
  shortcuts: [string, string, string];     // drinkId (catalogue ou boisson perso), sans doublon
};

type CustomDrink = {
  id: string;          // uuid
  name: string;        // 1 à 40 caractères
  mg: number;          // dose d'une portion, entier de 0 à 500
  mgPer100?: number;   // avec volumeMl (1 à 2000) : saisie en mg/100 ml × volume, gardée pour la modifier
  volumeMl?: number;
};

type ExportFile = {
  app: 'dose';
  format: 2;           // 1 : fichiers d'avant les boissons perso, toujours lus
  exportedAt: string;   // ISO 8601
  settings: Settings;
  intakes: Intake[];
  drinks: CustomDrink[];
};
```

Les boissons perso sont gardées à part (clé `dose:v1:drinks`). Une prise copie leur nom et leur dose : les modifier ou les supprimer ne change jamais une prise passée. Un raccourci perso n'est valide que si sa boisson existe.

Le prototype exporte `entries: [{ drink, name, mg, at }]`, où `at` est une heure relative au jour affiché. L'app réelle utilise `intakes` et `takenAt` en epoch ms.

## 5. Écran principal

Voir DESIGN.md §5.2. Un seul écran, sans scroll. Il comprend :

- l'en-tête, avec le bouton Suivi ;
- la carte du graphique, avec la tête de lecture « Maintenant » (colonne de pixels accent et étiquette) à l'heure actuelle ;
- la rangée Coucher ;
- les dernières prises : 2 en 390 × 844, de 1 à 4 selon la hauteur sur mobile, 2 sur tablette et desktop ;
- le dock.

Sur desktop, s'ajoutent le panneau d'ajout permanent et un footer.

### 5.1 Journée d'exemple

Quand aujourd'hui n'a aucune prise, « Voir un exemple » ouvre une journée type : espresso à 8h, double à 10h30, espresso à 22h. Le bouton est dans la liste vide et à l'étape 1 de la visite. Il n'existe ni sur une journée qui a des prises, ni sur un jour passé.

- **À part** : l'exemple vit en mémoire. Rien n'est enregistré, et l'export, le Journal et le suivi ne le voient jamais. Si une vraie prise apparaît aujourd'hui, il se ferme.
- **Marqué** : le titre de l'écran devient « Exemple » (« Example ») tant qu'il est ouvert, à la place du jour. Une croix remplace les boutons de l'en-tête.
- **Réglages fixes** : coucher à 23h00 et demi-vie de 5 h, quels que soient ceux de la personne. La lecture se fait au coucher, sans trait « Maintenant » : environ 90 mg estimés, 32 mg sans l'espresso de 22h.
- **Gestes** : explorer la courbe, sélectionner, déplacer ou supprimer une prise. Pas d'ajout, pas de modification, aucune feuille. Toucher une ligne de la liste sélectionne son repère.
- **À la place du dock** (et du panneau d'ajout sur desktop) : le reste estimé au coucher, et `Retirer l'espresso de 22h00`, qui devient `Le remettre`.
- **Sortie** : la croix, Échap (qui désélectionne d'abord une prise) ou le retour du téléphone (§8.4). On retrouve sa vraie journée, même au milieu d'un geste : ni l'heure choisie, ni un toast `Annuler` ne passent d'un côté à l'autre. Ouvert depuis la visite, l'exemple y ramène, à l'étape 1.

## 6. Interactions

| Action | Geste | Résultat |
|---|---|---|
| Ajout rapide | Toucher un raccourci | Prise ajoutée maintenant, ou à l'heure choisie sur la courbe. Les pixels du pictogramme volent jusqu'à la zone que la prise ajoute sous la courbe (DESIGN §8.2), la courbe se transforme puis son grain frissonne et se fige, et un toast `Espresso ajouté · Annuler` reste 5 s. Pas de vol au clavier ni en mouvement réduit. |
| Autre boisson | Bouton **+** | Feuille Ajouter : catégories, grille de boissons, heure ±15 min, impact au coucher. La courbe montre l'aperçu en pointillés. |
| Créer une boisson | Ajouter, puis `Perso`, puis `Créer ma boisson` ; ou Réglages, puis Mes boissons | Feuille Ma boisson : un nom, puis la caféine **par portion** (mg) ou **pour 100 ml** (mg/100 ml × volume bu), dans les bornes de SCIENCE §7 (0 à 500 mg par portion, 1 à 2000 ml ; virgule ou point). La dose calculée s'affiche pendant la saisie, arrondie au mg. Le bouton reste inactif sans nom ou hors bornes. Au retour dans Ajouter, la boisson est cochée et l'heure choisie est gardée. Elle se choisit, se glisse sur la courbe et devient un raccourci comme une boisson du catalogue, avec le pictogramme `perso`. |
| Modifier ou supprimer une boisson | Réglages, puis Mes boissons | Les prises passées gardent leur nom et leur dose ; un raccourci suit la nouvelle version. Supprimée, elle laisse son raccourci à la première boisson par défaut encore libre (Espresso, Double espresso, Thé noir). Toast `Mon café supprimé · Annuler` : Annuler remet la boisson et son raccourci. |
| Ajouter à une heure | Toucher ou glisser sur la courbe, puis `+ Ajouter à 17h30`, + ou un raccourci. Sur desktop, pas de `+ Ajouter à` : le panneau d'ajout reprend l'heure, on y choisit la boisson | L'heure est **gardée et visible** sur la courbe (trait pointillé accent et bulle) tant que l'ajout est ouvert |
| Glisser-déposer | Maintenir un raccourci ou une boisson, la glisser sur la courbe, puis lâcher | Pendant le geste, le pictogramme suit le doigt et la bulle affiche `17h30 · +12 mg au coucher`. La prise est ajoutée à l'heure du lâcher, passée ou future (comme `+ Ajouter à 22h00`). Fonctionne au doigt, avec les Pointer Events. |
| Sélectionner une prise | Toucher son repère | L'en-tête de la carte passe en mode prise : pictogramme, nom, heure, reste au coucher. Il propose aussi Modifier et Supprimer. |
| Déplacer une prise | Glisser son repère | Pas de 15 min, passé ou futur. La courbe suit. |
| Désélectionner | Toucher ailleurs, retoucher le repère, ou `Fermer` | Ce toucher sert seulement à désélectionner, il ne choisit pas d'heure |
| Modifier une prise | Double toucher sur le repère, crayon, ou ligne de la liste | Feuille Modifier : catégories et boissons préréglées (en choisir une remplace la boisson, son nom et sa dose), quantité ±10 mg (5 à 500), heure ±15 min, supprimer. La courbe suit chaque changement. |
| Supprimer une prise | Corbeille, ou bouton dans Modifier | Toast `Espresso supprimé · Annuler` |
| Supprimer plusieurs | Journal, puis `Sélectionner` | Cases à cocher, `Tout sélectionner`, `Supprimer (n)` |
| Changer un raccourci | Appui long (550 ms) sur un raccourci, ou Réglages, puis Raccourcis | Liste par catégorie. Une boisson déjà placée en raccourci est échangée avec l'autre emplacement. |
| Changer de jour | Chevrons de l'en-tête | Jour passé consultable et modifiable. On ne peut pas avancer au-delà d'aujourd'hui. |
| Comprendre | Pastille de tendance, ou `Comprendre` sur desktop | Feuille contextuelle (§7) |
| Suivi | Icône à barres de l'en-tête, ou Journal, puis « Suivi de la semaine et du mois » | Feuille Suivi (§7 bis) |
| Partager ma journée | Journal, puis « Partager ma journée » | Une image carrée (PNG 1080 × 1080) du jour affiché est faite **sur l'appareil**, sans requête réseau : wordmark, total bu, nombre de prises et heure de la dernière, reste estimé au coucher et sa zone, repère EFSA au-delà de 400 mg, courbe tramée (maintenant et projection aujourd'hui seulement), `tadose.app`. Elle part par la feuille de partage du système ; sans partage de fichiers (desktop), elle se télécharge (`tadose-AAAA-MM-JJ.png`). Annuler la feuille ne fait rien : ni erreur ni toast. Un jour vide se partage aussi. |

**Clavier** (desktop et tablette avec clavier) :

| Contexte | Touche | Effet |
|---|---|---|
| Courbe | ← → | Explorer l'heure |
| Prise sélectionnée | ← → | ±15 min |
| Prise sélectionnée | Suppr ou Retour arrière | Supprimer |
| Prise sélectionnée | Entrée | Modifier |
| Prise sélectionnée | Échap | Désélectionner |
| Desktop, boisson choisie ou heure explorée | Échap | Revenir à la lecture : aucune boisson, heure actuelle (comme `Annuler` du panneau) |
| Feuille | Échap | Retour, ou fermeture |
| Journée d'exemple | Échap | Désélectionner, sinon quitter l'exemple |

## 7. Comprendre

La première section dépend de l'état : absorption en cours, élimination, au repos, ou aperçu d'une boisson. Les sections suivantes sont fixes :

- mécanisme (adénosine) ;
- phases ;
- demi-vie ;
- repères EFSA, formulés comme des seuils et non comme des objectifs ;
- limites du modèle ;
- lien vers « Méthode, études et sources ».

En tête de la feuille, le **schéma animé** « Comment ça agit » (DESIGN §5.4 bis) : la tasse, les grains qui passent dans le sang, puis s'effacent ; légende avec la demi-vie réglée. Il ne s'anime que feuille ouverte et page visible.

La liste des phases porte à gauche la **colonne de barres de pixels** (DESIGN §5.4 bis) : phase en cours en accent, et « · maintenant » dans son titre.

Tous les textes viennent de SCIENCE.md, puis de l'i18n.

## 7 bis. Suivi de la semaine et du mois

- **Semaine** (du lundi au dimanche) et **Mois** (mois civil). Chevrons pour la période précédente. On ne peut pas aller au-delà de la période en cours.
- La journée compte de 06:00 à 06:00, comme partout.
- Pour chaque jour passé (ou aujourd'hui), on calcule par le moteur (SCIENCE §3.5) :
  - les mg bus (`dailyIntake`) ;
  - la caféine au coucher, prises de la veille comprises ;
  - l'heure de la dernière boisson.
- **Toucher un jour** affiche son détail. `Voir ce jour` ferme la feuille et affiche ce jour sur l'écran principal. Les prises y restent modifiables.
- **Tuiles** sur les jours de la période qui sont passés, à partir du jour de la première prise enregistrée (« — » si la période est antérieure) :
  - mg par jour en moyenne ;
  - caféine au coucher en moyenne, et sa zone ;
  - heure moyenne de la dernière boisson ;
  - nombre de nuits à 100 mg ou plus au coucher, « sur » le nombre de jours.
- **Ton** : aucun score, aucune série, aucune couleur de réussite ou d'échec. Le 400 mg est un trait de repère, pas une cible.
- Accessibilité : chaque barre ou case est un bouton nommé (« Mar. 1 déc., 180 mg, 61 mg au coucher »). Le graphique de la semaine a aussi un résumé textuel.
- Le prototype génère les jours antérieurs à hier pour la démonstration. L'app réelle n'affiche que les vraies données, et un jour sans donnée est vide. La journée d'exemple (§5.1) n'y entre jamais.

## 8. Feuilles

### 8.1 Pile de navigation

- Ouvrir une feuille depuis une autre l'empile. C'est le cas de :
  - Réglages vers Sources, Mentions, Raccourci ou Ma boisson ;
  - Ajouter vers Ma boisson ;
  - Mentions vers Sources ;
  - Journal vers Modifier ;
  - Comprendre vers Sources.
- L'en-tête affiche alors `‹ Réglages` (le libellé court de la feuille précédente), et le titre passe de 20 à 17 px.
- **Retour** dépile. **La croix, le voile, Échap sur la dernière feuille ou un glissement vers le bas** ferment tout.
- Choisir un raccourci depuis les Réglages revient aux Réglages.

### 8.2 Gestes

- **Glisser pour fermer**, depuis la poignée ou l'en-tête. La feuille suit le doigt. Si on la relâche au-delà de 25 % de sa hauteur, ou vite (> 0,6 px/ms et > 40 px), elle se ferme. Sinon, elle revient en place.
- Un geste vers le haut ou de moins de 6 px n'est pas un glissement : les boutons de l'en-tête restent cliquables.
- Desktop : pas de glissement. La boîte de dialogue se ferme par la croix, le voile ou Échap.

### 8.3 Défilement et hauteur

- Le contenu défile **dans** la feuille, avec `overscroll-behavior: contain` : pas d'effet élastique sur la page, pas de « tirer pour rafraîchir ».
- L'en-tête (poignée, retour, titre, croix) reste collé en haut.
- Hauteur maximale : `100dvh − 44px`. Marge du bas : `max(34px, env(safe-area-inset-bottom) + 16px)`.

### 8.4 Bouton retour du téléphone (PWA installée)

- À l'ouverture de la première feuille, on ajoute une entrée d'historique : `history.pushState({ doseSheet: 1 }, '')`.
- `popstate` dépile la feuille ou la ferme. Si une feuille reste ouverte, on ajoute à nouveau une entrée.
- Une fermeture par l'interface consomme l'entrée avec `history.back()`.
- La journée d'exemple (§5.1) compte comme une feuille : le retour la quitte.
- Ce comportement est actif seulement en `display-mode: standalone`. Dans un onglet, le retour garde son sens de navigateur.

### 8.4 bis Performance des gestes

- Pendant un glisser (feuille, repère de prise, boisson tirée vers la courbe), on écrit `transform: translate3d(…)` **directement sur l'élément**, via une ref, avec `will-change: transform` le temps du geste. On ne passe ni par l'état React ni par une variable CSS posée sur un parent. L'état n'est mis à jour qu'au relâchement. Le prototype, lui, passe par l'état : ce n'est pas un modèle à suivre.
- Le morphing de la courbe (350 ms) recalcule les `d` des calques SVG dans une boucle `requestAnimationFrame` qui écrit sur les `<path>`, sans re-rendre l'écran. Le chiffre principal suit par la même boucle.
- Toutes les transitions sont interruptibles : un nouvel ajout pendant un morphing repart de l'affichage courant.

### 8.5 Accessibilité

- `role="dialog"` et `aria-modal="true"`. Le fond porte `aria-hidden`.
- À l'ouverture, le focus va sur la feuille (`tabindex="-1"`). Il est piégé dans la feuille, puis **rendu au bouton d'origine** à la fermeture.
- Échap : retour, ou fermeture.

## 9. États

| État | Comportement |
|---|---|
| Premier lancement | Visite guidée en 5 étapes (DESIGN §5.2 bis), que l'on peut passer à tout moment. Elle n'est montrée qu'une fois : `tourDone` est stocké. On la relance depuis Réglages, puis « Revoir la prise en main ». Accessibilité : la carte est un `role="dialog"` qui prend le focus. Échap passe la visite, ← et → changent d'étape. Si aujourd'hui est vide, l'étape 1 propose « Voir un exemple » (§5.1). |
| Aujourd'hui sans prise | La liste dit « Aucune prise ce jour. Touche une dose en bas pour commencer. » (« Aucune prise ce jour. » si la place manque) et propose « Voir un exemple » (§5.1) |
| Journée d'exemple | §5.1 |
| Résidu de la veille | La courbe décroissante s'affiche et la lecture montre ce résidu |
| Tendance | `▲ En hausse`, `▼ En baisse`, `Au repos` (< 1 mg) : texte et glyphe |
| Heure explorée | La lecture affiche l'estimation à cette heure, avec `+ Ajouter à 17h30` (mobile et tablette) et `Maintenant` |
| Prise sélectionnée | Mode prise (§6) |
| Aperçu | Boisson choisie dans Ajouter : trame crème en pointillés et impact au coucher |
| Jour passé | Prises modifiables, pas de trait « maintenant », lecture au coucher |
| Minuit | Pas de remise à zéro. La journée commence à 06:00 : entre 00:00 et 06:00, « aujourd'hui » est encore la veille. |
| Plus de 400 mg par jour, ou plus de 200 mg par prise | Mention neutre « au-delà du repère EFSA ». Pas d'alerte ni de rouge. |
| Stockage indisponible | Bandeau « Les données ne seront pas conservées ». L'app fonctionne en mémoire. |

### 9.1 Toast

Pile façon Sonner (DESIGN §5.4) : 3 toasts visibles au plus, dépliables, chacun avec son minuteur et son `Annuler`, que l'on ferme en les glissant vers le bas. Annuler un toast de derrière n'annule que sa prise. Le minuteur est en pause quand la pile est dépliée, touchée, cachée par une feuille, ou quand l'onglet est en arrière-plan. Les toasts sont cachés tant qu'une feuille est ouverte.

- **Chaque toast garde son nœud DOM toute sa vie** : clé React = id du toast, jamais l'index. Sinon, quand un toast disparaît, les nœuds se décalent et un toast remonte d'en bas vers sa place.
- Implémentation : un petit store observable (`toast()` appelable de partout, un seul `<Toaster />`), sans Context React. Positions et glissement en `transform` sur chaque élément (§8.4 bis). Montage avec un drapeau `data-mounted` posé après le premier rendu, ou `@starting-style`.
- Accessibilité : `role="region"` (« Notifications »), chaque toast en `role="status"`. Le contenu des toasts masqués est retiré de l'ordre de tabulation.

| Type | Texte | Action | Durée |
|---|---|---|---|
| Ajout | `Espresso ajouté` ou `Espresso ajouté à 17h30`. La même boisson ajoutée encore pendant que son toast est devant : `Espresso ajouté · ×3`, minuteur relancé. | Annuler (retire toutes les prises du toast) | 5 s |
| Suppression | `Espresso supprimé`, `3 prises supprimées` | Annuler | 6 s |
| Import | `12 prises ajoutées`, ou `3 ajoutées · 9 déjà là` quand le fichier contient des prises déjà présentes (forme courte : le toast tient sur une ligne). Suivi de `· 2 boissons` si le fichier en apporte | Annuler, ce qui retire les prises et les boissons ajoutées par cet import, et seulement elles : ce qui a été fait depuis reste | 8 s |
| Import invalide | `Fichier non reconnu` | OK. Rien n'est modifié. | 8 s |
| Nouvelle version | **tadose 1.1** est prête | `Recharger` (pastille), `Nouveautés` (lien), `×` (plus tard) | Jusqu'à l'action |

### 9.2 Export

- Réglages, puis Données, puis `Exporter mes données` (la ligne affiche `12 prises · JSON`).
- Fichier `dose-AAAA-MM-JJ.json`, créé via un `Blob` et `<a download>`.
- Message sous le groupe : « Fichier enregistré dans tes téléchargements. »

### 9.3 Import

- `Importer un fichier`, avec un vrai `<input type="file" accept="application/json,.json">`.
- Validation : `app === 'dose'`, `format` 1 ou 2, chaque prise avec `mg` et `takenAt` finis, chaque boisson perso (format 2) avec un `id` et un `mg` fini. Une seule ligne illisible rejette tout le fichier. On borne `mg` entre 0 et 1 000 et le nom à 40 caractères. Un réglage inconnu est ignoré, et l'actuel est conservé.
- **Fusion** : les prises du fichier s'ajoutent à celles de l'appareil. Les réglages de l'appareil restent en place, ceux du fichier sont ignorés. Annuler dans le toast retire les prises que cet import a ajoutées, comme le toast d'un ajout retire sa prise : une prise ajoutée ou un autre import fait depuis restent.
- Une prise du fichier est **déjà là**, donc ignorée, si son `id` existe sur l'appareil (même si son contenu diffère : l'appareil gagne), ou si une prise de l'appareil a la même heure (`takenAt`), la même boisson, le même nom et la même dose. Cette seconde règle reconnaît les prises sans `id`, qui reçoivent un `id` neuf à chaque lecture. Chaque prise de l'appareil n'excuse qu'une prise du fichier : deux espressos identiques dans le fichier contre un seul sur l'appareil, le second est ajouté.
- **Boissons perso** : celles dont l'`id` est inconnu de l'appareil s'ajoutent, les autres sont ignorées (l'appareil gagne). Les raccourcis du fichier sont ignorés, comme ses autres réglages.
- Pas d'option « Remplacer » : pour repartir du fichier seul, on supprime d'abord tout depuis le Journal (Sélectionner, puis Tout sélectionner).

### 9.4 Mise à jour

- `vite-plugin-pwa` en mode `prompt`. Quand `onNeedRefresh` se déclenche, on affiche le toast de mise à jour, sur le modèle de l'avis « prête · Redémarrer · Ce qui a changé · × » de herdr.
  - Texte : **tadose 1.1** est prête. Le numéro de version est en gras.
  - `Recharger` : une pastille inversée (fond `--bg`, texte `--fg`). Elle appelle `updateSW(true)` : le service worker en attente prend la main, puis la page se recharge.
  - `Nouveautés` : un lien souligné qui ouvre la feuille Nouveautés (§9.5). Le toast se cache pendant que la feuille est ouverte, puis revient à sa fermeture.
  - `×` (« Plus tard ») : cache le toast pour la session. La nouvelle version s'installe d'elle-même au prochain lancement à froid. Une pastille carrée accent reste sur la ligne Nouveautés des Réglages.
- Pas de rechargement automatique : une saisie en cours ne doit jamais être perdue.
- La version vient de `package.json`, injectée au build (`__APP_VERSION__`). Le service worker en attente transmet la sienne par `postMessage`, pour que le toast puisse l'afficher.

### 9.5 Nouveautés

- **Source unique : `CHANGELOG.md`**, au format Keep a Changelog. Au build, un script en tire `changelog.json` : version, date et sections. Seules les sections destinées aux personnes qui utilisent l'app sont gardées : Nouveau (Added), Amélioré (Changed), Corrigé (Fixed), plus « Première version » pour la 1.0. Le reste (Interne, Dépendances) n'entre pas dans l'app.
- Les entrées s'écrivent pour la personne qui utilise l'app : tutoiement, une phrase, pas de jargon (« Glisse une feuille vers le bas pour la fermer. »). Le changelog anglais vit dans `CHANGELOG.en.md`, ou en clés i18n si on préfère.
- Feuille `Nouveautés` (640 px), ouverte depuis le toast ou depuis Réglages, puis Nouveautés. Elle contient :
  - quand une version attend, une carte en haut : grain, « tadose 1.1 est prête », « Recharge pour l'installer. Tes données ne bougent pas. », et le bouton `Recharger` ;
  - puis, par version, de la plus récente à la plus ancienne : « Version 1.1 » et sa date (ou « Prête à installer », ou « · installée »), les groupes Nouveau, Amélioré, Corrigé, et des puces carrées de 5 px en accent ;
  - en pied : « L'historique complet est dans CHANGELOG.md, sur le dépôt. »
- On n'ouvre jamais Nouveautés d'office après une mise à jour : pas d'écran « Quoi de neuf » imposé.

## 10. Réglages

Les groupes, dans l'ordre :

1. **À propos** : grain plein, `tadose`, `Version 1.1 · Vois ce que tu bois.`, puis quatre lignes :
   - Nouveautés, avec `Version 1.1 ›` à droite, ou une pastille accent et `1.2 prête ›` si une mise à jour attend ;
   - Méthode, études et sources ;
   - Mentions légales et crédits ;
   - Soutenir tadose, avec le pictogramme espresso dans un rond accent. Le lien Ko-fi s'ouvre dans un nouvel onglet.
2. **Ton corps** : la vitesse d'élimination (Rapide 3 h, Moyenne 5 h, Lente 7 h), avec une phrase d'explication pour chacune. Puis l'heure du coucher, par pas de 30 min, de 12h00 à 11h30, en boucle.
3. **Raccourcis du bas** : les 3 lignes. L'astuce de l'appui long en dessous.
4. **Mes boissons** : une ligne par boisson perso (pictogramme, nom, dose), puis `Créer ma boisson`.
5. **Affichage** : Thème (Auto, Clair, Sombre) et Langue (Auto, Français, English).
6. **Données** : Exporter et Importer, puis la phrase sur la conservation locale.

## 11. Mentions légales et crédits

La feuille liste, dans l'ordre :

- l'éditeur : responsable, statut de particulier non commercial, contact, directeur de la publication ;
- l'hébergeur : nom, adresse, téléphone ;
- tes données : aucune collecte ;
- la santé : estimations, ce n'est pas un dispositif médical, avec un lien vers les sources ;
- la licence : AGPL-3.0, et le dépôt ;
- les crédits : conception et code, Mona Sans (GitHub, SIL OFL 1.1), créations originales, sources, Ko-fi ;
- la version et la date de mise à jour.

Les champs non remplis sont marqués `à compléter` dans le prototype, et **doivent être remplis avant la mise en ligne**. Rappel (LCEN, art. 6) :

- un particulier non professionnel peut publier sans afficher son identité, à condition d'indiquer le nom, l'adresse et le téléphone de l'hébergeur, et de lui avoir communiqué ses coordonnées ;
- l'hébergeur figure dans tous les cas.

À faire vérifier : ceci n'est pas un avis juridique.

## 12. Langues

- **Aucune concaténation de morceaux de phrase dans le code.** Chaque phrase est une clé avec des paramètres (`{drink}`, `{time}`, `{mg}`), et les pluriels passent par l'ICU (`{n, plural, one {…} other {…}}`).
- Mise en forme : les balises ICU (`<b>…</b>`) servent au gras dans une phrase, par exemple « **tadose 1.1** est prête ». Le gras ne s'obtient jamais en découpant la phrase.
- Heures : `formatTime(date, lang)`. En français `14h20`, en anglais `2:20 pm`.
- Nombres : `Intl.NumberFormat`. Virgule décimale en français (`3,5 h`), point en anglais.
- Option Auto : `navigator.language` commence par `fr` → français, sinon anglais.
- Test : les deux fichiers ont les mêmes clés et les mêmes paramètres.
- Le prototype est **en français seulement** : il n'applique pas le réglage de langue. Le catalogue `i18n/` contient les 309 chaînes en FR et en EN, dont les mentions légales, Ko-fi, l'export et l'import, la mise à jour et les sources.

## 13. Responsive

| Format | Disposition |
|---|---|
| Mobile (< 640 px) | Écran DESIGN.md §5.2 |
| Tablette (640–1023 px) | Même écran en plus large, avec une feuille de 640 px |
| Téléphone couché (paysage, 500 px de haut au plus, < 1024 px) | La courbe à gauche, sur toute la hauteur ; la rangée Coucher et les prises à droite |
| Desktop (≥ 1024 px) | Grille `1fr 400px`, panneau d'ajout permanent, footer, boîtes de dialogue centrées. Dans le panneau, retoucher la boisson cochée la désélectionne, et `Annuler` (ou Échap) revient à la simple lecture |

Le **zéro scroll** est obligatoire. Test Playwright : `scrollHeight ≤ clientHeight` sur le conteneur principal en 320 × 568, 375 × 553, 375 × 667, 390 × 844, 430 × 932, 820 × 1180, 1280 × 800 et 1440 × 900, et en paysage de 568 × 320 à 932 × 430.

## 14. Accessibilité

- WCAG 2.2 AA.
- Graphique : `role="img"` avec un résumé à jour. L'exploration passe par un vrai `<input type="range">` superposé, avec `aria-valuetext`.
- Repères de prise : de vrais `<button>`, avec nom, heure et commandes clavier dans `aria-label`.
- Toast : `role="status"` et `aria-live="polite"`.
- Feuilles : §8.5.
- Cibles de 44 px minimum. Jamais d'information portée par la couleur seule.

## 15. Critères d'acceptation v1.0

- [x] Le moteur passe les valeurs de contrôle de SCIENCE.md : 99 mg à 14:20, 30 mg au coucher, 77 mg avec un double à 16:00.
- [x] Un raccourci ajoute une prise en un toucher, et on peut l'annuler pendant 5 s.
- [x] Dix touchers rapides sur le même raccourci donnent un seul toast « ×10 », dont l'Annuler retire les 10 prises.
- [x] Trois ajouts rapides empilent trois toasts. La pile se déplie, chaque `Annuler` n'annule que sa prise, un glissement vers le bas ferme un toast, et le minuteur s'arrête quand la pile est dépliée.
- [x] L'heure choisie sur la courbe reste visible pendant tout l'ajout.
- [x] La tête de lecture « Maintenant » (colonne de pixels accent) est à l'heure actuelle. Son étiquette accent se masque quand une autre bulle occupe le haut du graphique ; la colonne reste.
- [x] **v4** — Mona Sans auto-hébergée ; la version élargie (`wdth` 125) n'apparaît que sur la valeur principale et le wordmark. Tailles de DESIGN §3.
- [x] **v4** — Tokens de DESIGN §2.2 dans les deux thèmes ; contrastes de §2.3 vérifiés par un test.
- [x] **v4** — Le graphique et le suivi utilisent le grain stochastique (`src/chart/noise.ts`, testé) : le même état donne toujours les mêmes pixels, aucun damier régulier.
- [x] **v4** — Toucher un raccourci : les pixels du pictogramme volent jusqu'à la courbe en ≈ 500 ms, puis le grain se fige. Rien au clavier, rien en mouvement réduit.
- [x] **v4** — Filet de pixels au bord du dock (le panache tramé au-dessus a été retiré : la liste le touchait toujours). Aucune trame sous du texte, aucun fond tramé.
- [x] **v4** — Comprendre : schéma animé (feuille ouverte seulement, image fixe en mouvement réduit) et colonne des phases.
- [x] **v4** — Au repos, rien ne bouge à l'écran (vérifié par un test Playwright : deux captures à 2 s d'écart sont identiques).
- [x] Prise en main : 5 étapes, `Passer` à tout moment, relançable depuis Réglages. Rien n'est posé par-dessus l'écran hors de la visite.
- [x] Suivi : semaine et mois, détail d'un jour, `Voir ce jour`. Les moyennes sont recalculées par le moteur.
- [x] Modifier : choisir un préréglage remplace la boisson, le nom et la dose. La quantité se règle par 10 mg.
- [x] Lancement : le grain se défait en pixels qui rejoignent la courbe pendant que l'app entre par blocs. Durée de 2,5 s au plus. Mouvement réduit respecté.
- [x] Le glisser-déposer fonctionne au doigt sur iOS et sur Android.
- [x] Une prise se sélectionne, se déplace, se modifie et se supprime **sans clavier**.
- [ ] Les feuilles :
  - [x] se ferment en glissant ;
  - [x] ramènent à la feuille précédente avec Retour ;
  - [ ] ferment la feuille, sans quitter l'app, quand on fait retour sur Android en PWA installée ;
  - [x] rendent le focus au bouton d'origine.
- [x] Aucune feuille ne dépasse de l'écran en 320 × 568. Pas d'effet élastique sur la page derrière.
- [x] L'export suivi d'un import redonne des données identiques. Un import invalide ne modifie rien.
- [x] Le toast de nouvelle version affiche le numéro, et Recharger active la nouvelle version. Nouveautés ouvre le changelog, et × le reporte.
- [x] `changelog.json` est généré depuis `CHANGELOG.md` au build, et la feuille Nouveautés l'affiche.
- [x] FR et EN sont complets : test de parité des clés.
- [x] Les mentions légales sont remplies, sans aucun `à compléter`.
- [x] Le zéro scroll tient sur toutes les tailles du §13.
- [x] Le CSS ne contient aucun `gradient`, aucune police monospace, aucun `text-transform: uppercase` (vérification `grep` en CI).
- [x] « tadose » n'apparaît jamais avec un point final ni une capitale initiale.
- [ ] L'app fonctionne hors ligne après la première visite et s'installe sur iOS, Android et desktop.
- [ ] Lighthouse : PWA ✓, Accessibilité ≥ 95, SEO 100. (Accessibilité et SEO mesurés à 100 en mobile et desktop ; Lighthouse n'a plus de catégorie PWA : l'installabilité se vérifie sur appareil.)
