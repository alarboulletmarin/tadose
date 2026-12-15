# CLAUDE.md — tadose

PWA qui rend visible la caféine dans l'organisme. Front-only, offline, sans compte. Ce fichier va à la racine du dépôt.

## Lire avant de coder

| Document | Rôle | Fait foi pour |
|---|---|---|
| `docs/SPEC.md` | Fonctionnel : interactions, feuilles, données, états, critères de recette | Le comportement |
| `docs/DESIGN.md` | Design system : tokens, rayons, typo, graphique, composants, mouvement | Le visuel |
| `docs/SCIENCE.md` | Modèle de Bateman, paramètres, valeurs de contrôle, sources | Les chiffres |
| `src/i18n/fr.json`, `en.json` | Les 309 textes de l'interface | Les mots |
| Prototype v4 en ligne (claude.ai/artifact/L2iZzcWx9Xcy4H7j4Bdiqn) | Prototype jouable (Claude Design) | En cas de doute sur un geste |

En cas de conflit : SCIENCE.md tranche les chiffres, DESIGN.md le visuel, SPEC.md le comportement. Le prototype ne départage que si les docs se taisent.

Prototype en ligne : https://claude.ai/artifact/L2iZzcWx9Xcy4H7j4Bdiqn (page « v4 · Mona Sans, ambre poussé »).

## Stack

- Vite + React + TypeScript strict, pnpm, `vite-plugin-pwa` en mode `prompt`.
- CSS pur et variables CSS. **Aucune** bibliothèque de style ou de composants.
- IndexedDB via `idb-keyval`. Aucune autre dépendance de données.
- Vitest pour le moteur, la trame, l'i18n et le stockage. Playwright pour le zéro scroll, les feuilles et les gestes.
- Mona Sans (variable, largeur et graisse) en woff2 auto-hébergé. Jamais de Google Fonts à l'exécution.

## Règles non négociables

- **Aucun dégradé CSS**, aucune ombre, aucun flou, aucune police monospace, aucun `text-transform: uppercase`. Un `grep` en CI le vérifie.
- **Zéro scroll** sur l'écran principal (SPEC §13). Seules les feuilles défilent.
- Grain stochastique (`src/chart/noise.ts`) pour le graphique, le suivi et le schéma de Comprendre ; Bayer 4×4 pour les pictogrammes et le logo. Le reste de l'interface est en aplats. **Jamais de trame sous du texte, pas de fond tramé.**
- **Rien ne bouge au repos.** Le mouvement n'arrive qu'avec un évènement (ajout, ouverture de Comprendre, lancement) et respecte `prefers-reduced-motion`.
- La version élargie de Mona Sans (`wdth` 125) est réservée à la valeur principale et au wordmark.
- Jamais d'information portée par la couleur seule. Cibles de 44 px minimum. WCAG 2.2 AA.
- « tadose » toujours en minuscules, sans point final.
- Chaque valeur issue du modèle est dite « estimée ». Les repères EFSA sont des seuils, jamais des objectifs.
- **Aucune phrase assemblée par morceaux dans le code** : tout passe par `t('clé', { params })` (ICU).
- Ni emoji, ni bibliothèque d'icônes. SVG maison et pictogrammes en pixels (`src/brand/pictograms.json`).

## Code

- Code en anglais. Commentaires en français, rares et brefs.
- `src/engine/`, `src/chart/dither.ts` et `src/chart/noise.ts` sont **purs** (ni DOM ni React) et testés à 100 %.
- Les animations image par image (vol des pixels, frisson, schéma) vivent dans leur propre composant et écrivent un attribut `d` par image, sans rendu de l'écran entier. Chaque minuteur, `requestAnimationFrame` ou écouteur est nettoyé.
- Petits composants, un fichier CSS par composant, tokens dans `src/styles/tokens.css`.
- Toutes les animations passent par les valeurs de DESIGN.md §8 et respectent `prefers-reduced-motion`.
- `CHANGELOG.md` mis à jour à chaque version. Les sections Nouveau, Amélioré et Corrigé s'affichent dans l'app (feuille Nouveautés) : on les écrit pour la personne qui utilise tadose, au tutoiement, une phrase par entrée. Le technique va dans Interne.

## Commandes

```bash
pnpm dev        # serveur de dev
pnpm test       # Vitest
pnpm e2e        # Playwright (zéro scroll, feuilles, gestes)
pnpm lint       # ESLint et greps interdits (gradient, monospace, uppercase)
pnpm build      # build PWA, icônes générées depuis src/brand/bean.ts
```

## Branches et releases

`develop` est la branche de travail et celle par défaut sur GitHub : toute PR la vise. `main` est la production et ne reçoit que les PR de release. Chaque changement visible s'écrit dans `## [Unreleased]` de `CHANGELOG.md` au moment où il entre. Pour publier, depuis un `develop` propre et à jour : `DRY_RUN=1 scripts/release.sh X.Y.Z`, puis `scripts/release.sh X.Y.Z`. Le script date la section, monte `package.json`, régénère `changelog.json`, passe les contrôles de la CI et ouvre `release/X.Y.Z` → `main`. Fusionner cette PR, c'est publier : `release.yml` pose le tag `vX.Y.Z`, crée la Release GitHub depuis la section du changelog et ramène `main` dans `develop`. Jamais de tag à la main.

## Façon de travailler

- Avancer **étape par étape**. Chaque étape finit verte : tests, lint, build, et sa recette.
- Avant de livrer un écran, le comparer à l'artboard correspondant du prototype v4.
- Si une règle des docs gêne l'implémentation, le signaler plutôt que la contourner.
