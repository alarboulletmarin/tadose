# Changelog

Toutes les évolutions notables de tadose. Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), et les versions suivent [SemVer](https://semver.org/lang/fr/).

**Ce fichier alimente l'app.** Au build, `scripts/changelog.ts` le convertit en `src/data/changelog.json`. Seules les sections **Nouveau**, **Amélioré** et **Corrigé** passent dans l'app (feuille Nouveautés, SPEC §9.5). Règles d'écriture de ces trois sections :

- On écrit pour la personne qui utilise tadose, pas pour le développeur.
- Tutoiement, une phrase par entrée, verbe d'action ou constat simple.
- Pas de jargon technique : pas de nom de composant, de bibliothèque ou de ticket.

Le reste (dépendances, refactor, CI) va dans **Interne**, qui ne s'affiche pas dans l'app.

## [Unreleased]

### Nouveau

- Ta journée est vide ? Touche « Voir un exemple » pour essayer la courbe : retire l'espresso de 22h et regarde ce qui reste au coucher, sans rien enregistrer.
- Tu peux créer ta boisson avec son nom et sa dose, en mg par portion ou d'après l'étiquette (mg pour 100 ml) : elle t'attend dans Ajouter, sous « Perso », et peut devenir un raccourci.

### Amélioré

- tadose demande à ton navigateur de garder tes prises, pour qu'il ne les efface pas de lui-même.

### Corrigé

- Si tu laisses tadose ouverte pendant la nuit, elle passe bien au nouveau jour à 6h au lieu de rester sur « Hier ».
- Téléphone couché, la courbe retrouve sa taille : elle est à gauche, ton coucher et tes prises à droite.
- Dans le suivi, tes moyennes commencent au jour de ta première prise, au lieu de compter les jours où tu n'utilisais pas encore tadose.

### Interne

- Titre et description de la page plus parlants pour les moteurs de recherche.
- L'export passe au `format: 2`, avec les boissons perso ; les fichiers au format 1 s'importent toujours.

## [0.1.4] - 2026-12-15

### Nouveau

- Tu peux partager ta journée en image depuis le Journal : ta courbe, ton total et le reste estimé au coucher, faits sur ton téléphone sans rien envoyer.

### Amélioré

- Importer un fichier ajoute ses prises aux tiennes sans rien écraser : celles que tu as déjà ne sont pas doublées, et tes réglages restent les mêmes.

## [0.1.3] - 2026-12-15

### Corrigé

- Sur téléphone, le grain au-dessus des raccourcis ne déborde plus sur ta dernière prise : il est retiré, seul le filet de pixels reste.
- Sur un petit écran, la courbe garde sa forme : le sommet est plein et plus épais, la projection plus dense, et en sombre le trait du haut se détache du grain.
- Dans Ajouter, tu peux lire les noms des boissons en entier, en français comme en anglais, sur téléphone et sur ordinateur.
- Avec « réduire les animations », le schéma de Comprendre montre une image fixe lisible, avec les grains regroupés dans le sang, au lieu d'un nuage de points épars.

## [0.1.2] - 2026-12-15

### Corrigé

- Au doigt, tu peux glisser une boisson de la feuille Ajouter une dose jusqu'à la courbe, dans toutes les directions, et la feuille s'efface le temps du geste pour te laisser voir la courbe.
- Sur un écran bas, comme dans Firefox sur iPhone, le graphique prend de nouveau toute la largeur de sa carte.

## [0.1.1] - 2026-12-10

### Amélioré

- On parle maintenant de dose : « Ajouter une dose », « Choisis ta dose ».
- Sur ordinateur, cliquer sur la courbe règle l'heure du panneau d'ajout ; retouche la boisson cochée, « Annuler » ou Échap pour revenir à la simple lecture.

## [0.1.0] - 2026-12-10

### Nouveau

- dose s'appelle désormais tadose, à l'adresse tadose.app ; l'ancienne adresse t'y renvoie et t'explique comment garder tes prises.
- La courbe de caféine estimée dans ton corps, de 6h à 2h.
- Trois raccourcis pour ajouter une boisson en un toucher.
- Ce qu'il te restera au coucher, et pourquoi.
- Les mentions légales et les crédits sont complets.
- Un lien vers tadose partagé sur les réseaux s'affiche avec un aperçu de la courbe.
- Quand tu ajoutes une boisson, les pixels de son icône s'envolent jusqu'à la courbe, puis le grain frissonne et se fige.
- Un nouvel écran de lancement : le grain de café se défait en pixels qui rejoignent ta courbe.
- Dans Comprendre, un schéma animé montre la caféine passer dans le sang puis s'éliminer, selon ta demi-vie.
- Un ajout rapide qui dépasse 400 mg dans la journée, ou 200 mg en une prise, l'indique en une ligne neutre dans le message.
- Le suivi de ta semaine et de ton mois s'ouvre depuis l'icône à barres en haut de l'écran ou depuis le Journal : touche un jour pour voir ce que tu as bu et ce qu'il restait au coucher, puis affiche-le.
- Découvre tadose en cinq étapes à ton premier lancement, avec des zones que tu peux vraiment essayer, et relance cette prise en main quand tu veux depuis les Réglages.
- Dans Modifier, choisis une autre boisson : son nom et sa dose remplacent ceux de la prise.
- Au-delà de 200 mg par prise ou de 400 mg par jour, un repère EFSA neutre s'affiche quand tu ajoutes ou modifies une boisson.
- Les Nouveautés s'affichent en anglais quand dose est en anglais.
- Un repère « Maintenant » marque l'heure actuelle sur le graphique.

### Amélioré

- Les teneurs en caféine des boissons s'appuient désormais sur des sources scientifiques et institutionnelles.
- Les flèches, les coches et les tendances sont dessinées comme toutes les autres icônes.
- Pour un jour passé, la date ne s'affiche plus qu'une fois, en entier.
- Quand tu explores la courbe, le résumé lu suit l'heure choisie ; les raccourcis et les valeurs estimées sont mieux annoncés.
- Tu retrouves les décimales de tes prises importées, avec la virgule en français.
- Dans Comprendre et Sources, tu retrouves un rappel de la variabilité réelle du café.
- Tu peux glisser une boisson ou déplacer une prise dans le futur, pour prévoir ta journée.
- Sur ordinateur, les repères des prises sous le graphique sont plus grands.
- Les confirmations s'empilent : touche-les pour les déplier, glisse-les vers le bas pour les fermer, et plusieurs ajouts d'une même boisson se regroupent en un seul message.
- Dans Modifier, la quantité se règle par 10 mg avec − et +, sans clavier.
- Une feuille ou un repère que tu glisses suit ton doigt sans à-coups.
- Le Journal renvoie vers le suivi au lieu de ses 7 barres.
- Quand ta journée est vide, une indication t'invite à toucher une boisson pour commencer.
- Sur un petit écran, le jour affiché s'écrit en entier en haut de l'écran.
- tadose adopte une nouvelle typographie, Mona Sans, avec un grand chiffre élargi et des couleurs d'espresso plus profondes.
- Le logo et l'icône de l'app passent à un ambre plus franc sur fond espresso.
- Le graphique prend un grain plus naturel, avec quelques grains qui s'échappent de la courbe.
- Un fin nuage de grain monte vers les raccourcis du bas, et s'efface quand un message passe dessus.

### Corrigé

- Quand une nouvelle version tarde à se présenter, son numéro s'affiche dès qu'elle répond.
- Le délai d'une confirmation s'arrête tant qu'une feuille la cache.
- Le pictogramme de la boisson s'affiche bien en haut de Modifier.
- Si l'enregistrement échoue, tu es prévenu que tes données ne seront pas conservées.

### Interne

- Durées et courbes d'animation alignées sur le design, sans animation en boucle.
- Tokens de couleur, test des contrastes, police Instrument Sans retirée, grain stochastique (`noise.ts`).
- Socle Vite, React, TypeScript et PWA ; recettes e2e des cibles de 44 px, du zéro scroll et des textes ; `robots.txt`.
