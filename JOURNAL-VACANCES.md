# Journal des vacances (sessions automatiques de nuit)

Une entrée par nuit. Branche `vacances` uniquement ; `main` et le site en ligne ne changent pas.

## Bilan pour Yannick (nuit 7, 25 décembre 2026)

Bon retour ! Tout ce qui suit est **sur la branche `vacances` seulement** : le site en ligne (GitHub Pages, servi depuis `main`) n'a pas bougé. Rien n'a été fusionné. Aucun ours, point d'intérêt, spot photo ni texte d'histoire n'a été ajouté ou modifié ; aucun fichier `data/` n'a changé ; les règles du miel n'ont pas été touchées.

### Ce qui a été fait, nuit par nuit

| Nuit | Date | Résultat |
|---|---|---|
| 1 | 19/12 | Accueil : le menu « Circuit » devient des **cartes de boucles** (nom, distance, durée, dénivelé, départ), triées par distance, au clavier et au doigt. Puis, avec toi à midi : retrait de « Choisir le parcours », un seul bouton **« Voir le parcours »** sous les cartes. |
| 2 | 20/12 | Démo complète de `garenne`, `clisson-centre`, `sevre-garenne` + marche GPS simulée. **Bug corrigé** : arrivée presque jamais fêtée sur « La Sèvre depuis la Garenne » (trace ouverte de 27,7 m) ; les autres boucles sont inchangées. |
| 3 | 21/12 | Même vérification pour `sevre-moine`, `rousselin`, `sevre`, `clisson`. **La première boucle se comporte exactement comme sur le site en ligne** (19 000 positions comparées, 0 différence). Aucun code de l'appli modifié. |
| 4 | 22/12 | Accueil sur 375 px : la pastille « AVENTURE À CLISSON » n'est plus cachée par le compteur 🍯, l'intro passe au-dessus du compteur, cartes lisibles jusqu'à 320 px, ligne « 7 boucles · fais glisser pour les voir → ». |
| 5 | 23/12 | Carte en balade sur 375 px : bandeau DÉMONSTRATION et **alerte hors trace** (« Rejoins le point de départ ») ne sont plus cachés sous l'en-tête, « Recentrer » ne couvre plus +, PAUSE en bas d'écran (CARNET de nouveau touchable), onglet « COMMERÇANTS » entier, « 1 point » au singulier. |
| 6 | 24/12 | Hors ligne vérifié sur les 7 boucles, réseau coupé. **Bug corrigé** : logo détouré absent du cache (image cassée en mode avion ; le bug existe aussi sur le site en ligne). |
| 7 | 25/12 | Ce bilan. Tous les contrôles relancés : OK. Aucun changement de code. |

Fichiers de l'appli modifiés dans la semaine : `index.html`, `navigation.js`, `loop-navigation.js` (6 lignes, arrivée sur boucle ouverte), `interface-v7.js`, `partners-v7.js`, `sw.js` (version de cache `-17-carte-55-hors-ligne-logo`), nouveau `choix-boucles.css`. Outils de vérification (jamais chargés par l'appli) dans `outils/` : `verif-boucles.js`, `demo-complete.js`, `ux-accueil.js`, `ux-balade.js`, `verif-hors-ligne.js`, `denivele-boucles.js`.

### Comment tester sur le téléphone

Le site en ligne montre encore l'ancienne version (`main`). Pour voir la branche `vacances` :
1. Sur l'ordinateur : `git checkout vacances`, puis `python3 -m http.server 8000` dans le dossier de l'appli.
2. Sur le téléphone (même Wi-Fi) : ouvrir `http://<adresse-de-l-ordinateur>:8000/`. Le GPS du navigateur exige en général une adresse `https` ou `localhost` : sur le Wi-Fi local, la démo et l'accueil marchent, le vrai GPS peut être refusé. Pour la vraie balade, le plus simple est de publier `vacances` quand tu l'auras validée (ou une copie de test sur GitHub Pages).
3. Si une ancienne version s'affiche : fermer et rouvrir l'appli (mise à jour du cache hors ligne).

À regarder, dans l'ordre (5 minutes) :
- **Accueil** : pastille « AVENTURE À CLISSON » entière ; descendre jusqu'à « Choisis ta boucle » ; faire glisser les 7 cartes ; toucher « Choisir cette boucle » sur une autre (rechargement, carte en terre cuite).
- **« Voir le parcours »** : bandeau orange « DÉMONSTRATION · ×10 · GPS INACTIF » visible sous l'en-tête, « ➤ Recentrer » sous + et −. ⚠ La démo ramasse le miel de la boucle pour de bon (question 7) : ne pas la lancer juste avant une vraie balade sur la même boucle.
- **Pause** : le panneau s'ouvre en bas ; CARNET touchable ; onglet COMMERÇANTS entier.
- **Mode avion** (après une ouverture en ligne) : logo visible, chaque boucle se choisit, la démo démarre (fond de carte vide, normal).

### À vérifier sur le terrain

- **Arrivée** : en revenant au départ, l'écran « ARRIVÉE » doit venir en quelques secondes. Sur « La Sèvre depuis la Garenne », il doit venir au parking d'arrivée sans revenir au point exact. Sur les autres boucles, si rien ne vient, faire quelques mètres de plus (question 9).
- **Alerte hors trace** : en t'écartant du chemin, « Rejoins le point de départ » doit s'afficher sous l'en-tête (elle était invisible avant la nuit 5).
- **Ours à l'écart du tracé** sur les nouvelles boucles (question 8) : voir s'il faut vraiment quitter le chemin pour VALENTIN, HERVÉ, ANTONIO, ÉCHO, FOULON…
- **Compteur « restant »** : petit bond de 70–80 m dans certains détours avec un GPS médiocre (question 10), sans gravité a priori.
- **Boutons + et −** lisibles sur la carte (question 17).

### Questions en attente (détail dans la section suivante)

Les plus importantes d'abord :
1. **Q1 + Q16 — `style.css` cassé depuis la V17.17** : une règle tronquée ligne 447 empêche tout le bas de la feuille de style de s'appliquer. À corriger ensemble avec « Prochain repère », qui deviendrait visible mais donnerait des distances fausses hors de la première boucle.
2. **Q5 + Q7 — Miel et démo** : la démo vide le miel de la boucle et peut faire entrer des ours dans le carnet. Rien touché (consigne miel).
3. **Q4 + Q11 — Ordre de l'accueil** : sur un petit téléphone, les cartes de boucles sont sous la ligne de flottaison ; on peut partir sans savoir qu'on peut choisir.
4. **Q9 — Arrivée** : une petite tolérance commune réglerait les 4 boucles concernées mais modifierait `clisson`.
5. **Q8 — Ours à l'écart** des nouvelles boucles (19 à 52 m).
6. Plus légères : Q2 (dénivelé de `clisson`), Q3 (lieux de départ), Q10 (détours coupés), Q12 et Q13 (choix réversibles de mise en page), Q14 et Q15 (écran de fin), Q17 (boutons + et −), Q18 (fichiers hors cache).

**Fin des sessions de nuit** : le planning est terminé. La tâche planifiée peut être supprimée (elle s'arrête d'elle-même après le 25/12).

## Questions pour Yannick

1. **Feuille de style : bug ancien trouvé (non corrigé).** Dans `style.css`, ligne 447, une règle est tronquée (`@keyframes miel-bump{0` sans fin, doublon cassé du bloc « Compteur de gouttes de miel », depuis la V17.17 du 17/11). Résultat : **tout ce qui suit dans `style.css` n'est jamais appliqué** — « Prochain repère » en bas d'écran, cartes des photos de spots, galerie de plusieurs photos, boutons de sauvegarde du carnet, style du menu « Circuit ». Corriger (supprimer les lignes 443 à 447, le bloc correct est juste en dessous) activerait d'un coup ces styles que tu n'as peut-être jamais vus sur le téléphone : je ne l'ai pas fait seul. À décider ; la nuit 5 (UX carte/carnet/photos) peut s'en charger si tu es d'accord. En attendant, le style des cartes de boucles est dans un fichier à part, `choix-boucles.css`.
2. **Dénivelé de « La Méditation de Papa Ours » (clisson).** Le fichier `data/parcours.json` n'a pas d'altitudes (toutes à 42 m). La carte affiche « ≈ 150 m », repris du champ `denivele_positif_estime_m` (149 m) du même fichier, mais ce chiffre venait de la trace GPS d'origine (15,2 km), pas de la trace recalée de 12,3 km. À confirmer ou corriger.
3. **Lieux de départ affichés sur les cartes** : repris de `gpx-a-integrer/LISEZMOI.md` ; pour `clisson` et `sevre` (pas dans ce tableau), j'ai mis simplement « Clisson ». Tu voudras peut-être un repère plus précis (parking, place…).
4. **Ordre sur l'accueil** : les cartes sont sous le bouton « Partir à l'aventure » (place de l'ancien menu). Les mettre au-dessus du bouton serait plus logique (on choisit, puis on part), mais c'est un choix de mise en page : je n'ai pas bougé le bouton.
5. **Miel (réflexion en cours, ne rien modifier).** Aujourd'hui, les gouttes ramassées sont gardées pour toujours (`bear-miel-v2` ne stocke que leurs identifiants) : une goutte ramassée ne réapparaît jamais, donc refaire la même boucle ne rapporte plus de miel. Yannick hésite à les remettre sur le parcours. Les sessions de nuit ne touchent pas au miel. Consigne confirmée par Yannick le 19/12 : « ne touche pas aux règles du miel » (ajoutée aux règles de ROADMAP-VACANCES.md).
6. ~~« Mode démo » en double~~ : **réglé le 19/12**, voir plus bas.
7. **Miel et ours ramassés pendant la démo (signalé, non corrigé : règles du miel).** « Voir le parcours » ramasse pour de bon toutes les gouttes de la boucle : elles sont enregistrées dans `bear-miel-v2` comme si on avait marché (testé : 160/160 gouttes sur Garenne Lemot, 399/399 sur Clisson château, 440/440 sur la Sèvre depuis la Garenne). Comme une goutte ramassée ne revient jamais (question 5), **regarder la démo d'une boucle avant d'y aller vide son miel** pour la vraie balade. De même, un ours qui passe en « 🧸 est là ! » pendant la démo peut être touché et entre alors dans le carnet sans y être allé. À trancher avec la question 5 (par exemple : la démo ne ramasse rien, ou ce qu'elle ramasse n'est pas gardé).
8. **Ours un peu à l'écart des nouvelles boucles.** Les ours sont placés sur la trace de la première boucle ; sur les nouvelles boucles, le chemin passe parfois à côté. Attrapables en marchant (rayon 13 m + moitié de la précision GPS) : 6 ours sur 6 proches de Garenne Lemot ; 14 sur 24 proches de Clisson château — à l'écart de 19 à 44 m : VALENTIN, LEGENDIA, GUILLAUME, HERVÉ, SPIRIT, JEANNE, ANTONIO, MICKAEL, JIPÉ BODY, CUCHAUD ; 14 sur 19 proches de la Sèvre depuis la Garenne — à l'écart : DIANE 18 m, HERVÉ 21 m, FOULON 32 m, ANTONIO 36 m, ÉCHO 52 m. Il faut faire quelques pas hors du tracé pour eux (le mode secours « 2 min à moins de 60 m » ne se déclenche pas en passant). C'est voulu ou pas ? Je n'ai déplacé aucun ours.
9. **Arrivée non fêtée sur la première boucle si l'on s'arrête pile au dernier point** (à voir nuit 3). Marche simulée en s'arrêtant sur le dernier point du tracé sans rejoindre le premier : l'« ARRIVÉE » s'affiche 3 fois sur 10 sur `clisson` (dernier point à 13,6 m du premier) et 6 fois sur 10 sur `sevre` (8 m). J'ai corrigé le cas grave de `sevre-garenne` (27,7 m, voir nuit 2) sans toucher au comportement de ces deux boucles ; abaisser le seuil de 15 m les corrigerait aussi, mais changerait la première boucle : à toi de dire. **Complété nuit 3** (10 marches simulées, arrêt pile sur le dernier point) : `clisson` 3/10, `sevre` 6/10, `rousselin` 7/10 (pourtant fermée à 1,3 m : il suffit que le GPS place le marcheur 2 ou 3 m avant la fin), `sevre-moine` 9/10. Sur le terrain on dépasse en général le point de départ de quelques mètres, et là l'arrivée est fêtée à chaque fois. Une petite tolérance commune (par exemple 10 m avant la fin) réglerait les quatre boucles, mais modifierait `clisson` : je n'y ai pas touché.

11. **Accueil sur petit téléphone : le choix de la boucle est sous la ligne de flottaison (constat nuit 4, rien déplacé).** Sur un écran de 375×667 (iPhone SE/8), le premier écran montre la photo, le logo, le titre et tout juste « Partir à l'aventure » (en bas, à 599 px) ; les cartes de boucles commencent à 681 px, donc **invisibles sans faire défiler**. Même à 375×812, on ne voit que leur titre. Au premier lancement, on risque donc de toucher « Partir à l'aventure » sans savoir qu'on peut choisir une boucle (on part sur celle déjà choisie, « La Méditation de Papa Ours » par défaut). Pistes, à toi de choisir (lié à la question 4) : réduire la photo et le logo sur les petits écrans, mettre les cartes au-dessus de « Partir à l'aventure », ou rappeler la boucle choisie dans le bouton (« Partir · Garenne Lemot »). Je n'ai rien déplacé.
12. **Compteur de miel par-dessus l'accueil et l'intro (corrigé côté accueil, compteur non touché).** Le compteur 🍯 (fixe en haut à droite) cachait la fin de la pastille « AVENTURE À CLISSON » et s'affichait sur le ciel de l'intro « Bienvenue ». J'ai décalé la pastille à gauche du compteur et fait passer l'intro au-dessus du compteur (il apparaît dès la fin de l'intro). Rien changé au compteur ni au miel. Si tu préférais voir le compteur pendant l'intro, il suffit de retirer la ligne `#intro{z-index:60}` de `choix-boucles.css`.

13. **Pause en bas d'écran (choix fait nuit 5, réversible).** L'écran PAUSE s'ouvrait en haut, sous l'en-tête (le mot « PAUSE » et le haut du titre étaient cachés) et le bouton doré « ◆ … touche pour lire son histoire » recouvrait **CARNET**, qu'on ne pouvait plus toucher. Je l'ai placé en bas d'écran comme tous les autres panneaux (carnet, spots, fin…), toujours non bloquant. Si tu le préférais en haut, retire la ligne `#pause-sheet[open]{…}` de `choix-boucles.css` (le problème de recouvrement reviendra).
14. **Fin de balade : l'écran « Ta balade est enregistrée » ne se voit presque jamais (constat, rien changé).** Pause → TERMINER → OUI archive la balade puis recharge aussitôt l'appli : on revoit l'intro, sans confirmation à l'écran. L'écran de fin n'apparaît que par « Tu as une balade en cours » → TERMINER. Voulu (commentaire « l'écran repart du début, comme à la première ouverture ») ou faut-il montrer l'écran de fin avant de recharger (par exemple au toucher de ✕) ?
15. **Texte de l'écran de fin un peu technique (choix de texte, rien changé).** Il affiche « 2,44 km parcourus · 1 point · démarrée le 22/12/2026 23:55 · identifiant balade-20261222-… ». Les « points » (mesures GPS) et l'identifiant parlent peu à une famille ; tu voudras peut-être plutôt la durée, les ours rencontrés, les gouttes de miel… J'ai seulement corrigé « 1 points » → « 1 point ».
16. **« Prochain repère » : à revoir avant de corriger la question 1.** Aujourd'hui il est invisible (son style est après la ligne cassée de `style.css` ; sans style, il se retrouve sous l'en-tête de la carte). Si la question 1 est corrigée, il apparaîtra au-dessus de « Pause ». Mais il calcule la distance avec le kilomètre de chaque ours **sur la première boucle** (`km` des ours) : sur les 6 autres boucles, « Prochain repère : X, dans 1,2 km » serait faux. À régler en même temps (le cacher hors `clisson`, ou calculer la distance sur la boucle choisie) : je n'ai touché ni aux ours ni à ce calcul.
17. **Boutons + et − sans fond** (style V17 « carte nue », non modifié) : sur la carte chargée, ils peuvent se perdre parmi les repères et les étiquettes (« DÉPART » passe parfois juste derrière le −). À regarder sur le téléphone.

18. **Fichiers non mis en cache, volontairement laissés de côté (constat nuit 6, rien changé).** `replay.html` (outil de relecture d'une balade) et les icônes de `assets/balade-a-clisson/` ne sont pas dans la liste hors ligne de `sw.js` ; l'appli ne les demande jamais pendant une balade. Si `replay.html` doit marcher hors ligne sur le téléphone, il faudra l'ajouter (et `data/parcours.json`, déjà en cache, lui suffit). Les icônes de `assets/balade-a-clisson/` ne sont utilisées nulle part : à garder ou supprimer, à toi de voir.

## 19 décembre, midi — retour de Yannick (session en direct)

- Yannick : « le bouton Choisir le parcours ne sert à rien, il fait la même chose que Partir à l'aventure ». **Retiré** (`index.html`, `interface-v7.js`, `partners-v7.js`) ; « Mode démo » prend toute la largeur (`choix-boucles.css`). `VERSION` de `sw.js` → `-17-carte-50-sans-choisir-parcours`. Les 7 circuits se chargent, démo OK, aucune erreur JS.
- Remarque : les captures d'écran de Yannick montrent le site en ligne (`main`) avec l'ancien menu : les cartes de la nuit 1 ne sont que sur la branche `vacances`.

- Yannick : « je ne veux qu'un seul bouton, il s'appellera Voir le parcours ». Les boutons « Démo » des cartes sont retirés ; le bouton sous les cartes (`#try-demo`) s'appelle **« Voir le parcours »** et lance la démonstration de la boucle choisie. Pour voir une autre boucle : la choisir sur sa carte, puis « Voir le parcours ». Le lancement automatique par `#demo` est supprimé. `VERSION` → `-17-carte-51-voir-le-parcours`. Tests : 7 circuits OK, démo OK, aucune erreur JS.

## Nuit 1 — samedi 19 décembre 2026 (≈ 01 h, heure de Paris)

**Fait : écran de choix du parcours en cartes.**
- Sur l'accueil, le menu déroulant « Circuit » est remplacé par une rangée de **cartes de boucles** qui défile horizontalement au doigt (la carte de la boucle choisie est mise en avant en terre cuite et visible d'emblée). Triées par distance : Garenne Lemot 2,4 km → Clisson château 6 km → Sèvre en boucle 8,2 km → Sèvre depuis la Garenne 8,5 km → Rousselin 12,1 km → Méditation de Papa Ours 12,3 km → Sèvre–Moine 13,6 km.
- Chaque carte : nom, distance, durée estimée (les mêmes textes que l'ancien menu, qui reste la source), dénivelé positif, lieu de départ, bouton « Choisir cette boucle » et bouton « Démo ».
- « Démo » sur une autre boucle : enregistre la boucle, recharge, puis lance tout seul la démonstration dès que la trace est prête (adresse `#demo`, effacée aussitôt ; rien de plus n'est stocké). Sur la boucle déjà chargée, « Démo » fait comme le bouton « Mode démo ».
- Règle conservée : pendant une balade en cours, changer de boucle est refusé, avec le message « Termine ou réinitialise la balade en cours avant de changer de circuit. » affiché sous le titre des cartes.
- Accessibilité : vrais boutons (Tab / Entrée), libellés vocaux explicites, contour de focus bleu, boutons de 48 px de haut.
- Si le script des cartes échoue, l'ancien menu déroulant réapparaît (il est seulement masqué).
- Dénivelés calculés depuis les altitudes des JSON par le nouvel outil `outils/denivele-boucles.js` (seuil 3 m contre le bruit, arrondi à 5 m) : garenne 30 m, clisson-centre 110 m, sevre 100 m, sevre-garenne 115 m, rousselin 145 m, sevre-moine 170 m, clisson ≈ 150 m (voir question 2). Valeurs dans `CIRCUIT_INFOS` (navigation.js).
- Fichiers : `index.html`, `navigation.js`, nouveau `choix-boucles.css` (ajouté à `SHELL`), `sw.js` (`VERSION` → `-17-carte-49-choix-boucles`), `outils/denivele-boucles.js`. Aucun fichier `data/` modifié, aucun ours, point d'intérêt ou texte ajouté.

**Tests faits (Chrome sans écran, 390×844 et 375×667)** : les 7 circuits se chargent (empreinte et nombre de points vérifiés en Node et dans le navigateur), « Mode démo » actif sur chacun, démo lancée depuis la carte d'une autre boucle (Garenne Lemot), choix d'une boucle par sa carte, refus pendant une balade en cours, aucune erreur JavaScript. `node --check` sur les JS modifiés.

**Reste / à surveiller** : rien d'incomplet pour cette tâche. Voir les questions 1 à 4 ci-dessus.

**Tester sur le téléphone** : ouvrir l'appli depuis la branche `vacances` (en local : `python3 -m http.server` dans le dossier, puis l'adresse de l'ordinateur sur le téléphone). Sur l'accueil, faire glisser les cartes, toucher « Choisir cette boucle » sur une autre boucle (la page se recharge, la carte choisie passe en terre cuite), puis « Démo » sur une troisième : la démonstration doit démarrer seule sur cette boucle. Si l'ancienne version s'affiche, fermer et rouvrir l'appli (mise à jour du cache hors ligne).

**Nuit suivante (Nuit 2)** : démo complète, du départ à l'arrivée, de `garenne`, `clisson-centre` et `sevre-garenne`.

## Nuit 2 — dimanche 20 décembre 2026 (≈ 01 h, heure de Paris)

**Fait : démo complète et marche simulée de `garenne`, `clisson-centre` et `sevre-garenne`.**
- **Démo de bout en bout dans Chrome sans écran (390×844)**, horloge accélérée (la démo elle-même n'a pas été modifiée, vitesse ×10 normale) : les trois boucles vont jusqu'à « DÉMONSTRATION · TERMINÉE », compteurs 0,00 km restant / distance totale parcourue, **aucune erreur JavaScript**.
  - Garenne Lemot (2,44 km) : 160 gouttes de miel sur 160 ramassées ; les 6 ours proches passent en « est là ! » (CRUCY, LEMOT, VESTA, CLEEMPUTTE, GUILLAUME, DIANE).
  - Clisson château (5,97 km) : 399/399 gouttes ; 13 ours sur les 14 attrapables passent en « est là ! ». ÉCHO (16 m du tracé) est sauté en démo : la position n'est lue que toutes les 2 s, soit tous les 28 m à la vitesse de la démo. En marchant (1 m par seconde environ), il est attrapable. Pas une erreur, je n'ai rien changé.
  - Sèvre depuis la Garenne (8,46 km) : 440/440 gouttes ; les 14 ours attrapables passent en « est là ! ».
- **Pas de saut de l'aller au retour.** En démo, la position suit le tracé et ne peut pas sauter. J'ai donc aussi simulé une **vraie marche GPS** (1,3 m/s, une mesure par seconde, bruit de 3 m puis de 7 m) avec le même calcul que l'appli. Sur les tronçons parcourus deux fois (Garenne : 4 courts passages ; Clisson château : 3 allers-retours de 30 à 140 m ; Sèvre–Garenne : un passage de 120 m vers 1 km / 5,8 km), **aucun saut de l'aller au retour**, sens bien détecté, arrivée détectée, 0 à 2 mesures « ambiguës » par boucle. Avec un GPS médiocre, le compteur « restant » peut bouger de 20 à 40 m d'une seconde à l'autre dans les lacets (bruit, rien à corriger).
- **Bug corrigé : arrivée jamais fêtée sur la Sèvre depuis la Garenne.** Le dernier point de cette trace est à 27,7 m du premier (le GPX n'est pas tout à fait fermé). Si l'on s'arrête au bout du tracé, l'« ARRIVÉE » ne s'affichait que 2 fois sur 20 en simulation. Correction dans `loop-navigation.js` (fonction `advance`) : quand la boucle n'est pas fermée à 15 m près, l'arrivée est acceptée jusqu'à (écart − 15 m) avant la fin, avec toujours l'obligation d'être revenu à moins de 25 m du point de départ. Résultat : 20 sur 20. **Les boucles fermées à 15 m près (les 6 autres, dont `clisson`) ont exactement le même comportement qu'avant** (tolérance 0). `VERSION` de `sw.js` → `-17-carte-52-arrivee-boucle-ouverte`.
- Nouveaux outils (non chargés par l'appli) : `outils/verif-boucles.js` (empreintes, boucle fermée, tronçons doubles, marche GPS simulée, arrivée, ours et miel atteignables ; `node outils/verif-boucles.js garenne`) et `outils/demo-complete.js` (démo complète dans Chrome sans écran).
- Aucun fichier `data/` modifié, aucun ours, point d'intérêt, photo ou texte ajouté ; miel non touché.

**Tests** : `node --check` sur `loop-navigation.js`, `sw.js` et les deux outils ; empreinte et nombre de points des 7 circuits vérifiés (Node) ; les 7 circuits se chargent dans Chrome 390×844, « Voir le parcours » (`#try-demo`) lance la démo sur chacun, aucune erreur JS.

**Reste / à surveiller** : questions 7, 8 et 9 ci-dessus. Pour la nuit 3, `outils/verif-boucles.js` signale déjà sur `clisson` et `sevre-moine`, avec un GPS médiocre (bruit 7 m), un écart passager de 70 à 90 m entre la position calculée et la vraie position (vers 4,75 km et 2,25 km) : à examiner.

**Tester sur le téléphone** : sur l'accueil, choisir « La Sèvre depuis la Garenne Lemot », toucher « Voir le parcours » et laisser la démo aller au bout (≈ 10 min) : elle doit finir sur « DÉMONSTRATION · TERMINÉE » avec 0,00 km restant. ⚠ La démo ramasse le miel de la boucle pour de bon (question 7) : à éviter juste avant une vraie balade sur cette boucle. Sur le terrain, en fin de Sèvre–Garenne, s'arrêter au parking d'arrivée : l'écran « ARRIVÉE » doit apparaître après quelques secondes, sans avoir à revenir au point de départ exact. Si l'ancienne version s'affiche, fermer et rouvrir l'appli.

**Nuit suivante (Nuit 3)** : même vérification pour `sevre-moine`, `rousselin`, `sevre` et `clisson`.
10. **Petits allers-retours coupés par un GPS médiocre (constat nuit 3, rien corrigé).** Certaines traces font un petit détour de 40 à 80 m qui revient sur lui-même (épingle, coin de point de vue) : `sevre-moine` vers 2,25 km (le tracé repasse à 2 m de lui-même 70 m plus loin) et `clisson` vers 4,75 km (6 m, 80 m plus loin), plus une dizaine de plus petits sur `clisson`. Avec un GPS médiocre (précision 15 m), la position peut « couper » le détour : le compteur avance d'un coup de 70 à 85 m, puis ne bouge plus jusqu'à ce que le marcheur le rattrape. Aucun recul, aucun saut vers le retour, l'arrivée est bien détectée. Corriger demanderait de changer le calcul de position de toutes les boucles, dont `clisson` : je ne l'ai pas fait. Je pense que ce n'est pas gênant ; dis-moi si tu le remarques sur le terrain.

## Nuit 3 — lundi 21 décembre 2026 (≈ 01 h – 03 h, heure de Paris)

**Fait : démo complète et marche simulée de `sevre-moine`, `rousselin`, `sevre` et `clisson`.** Aucun fichier de l'appli modifié cette nuit (seul l'outil `outils/verif-boucles.js` a changé) : rien à mettre à jour dans le cache hors ligne, `VERSION` de `sw.js` inchangée.
- **Démo de bout en bout dans Chrome sans écran (390×844)**, horloge accélérée, démo ×10 non modifiée : les quatre boucles vont jusqu'à « DÉMONSTRATION · TERMINÉE », 0,00 km restant, distance parcourue = distance totale, **aucune erreur JavaScript**.
  - De la Sèvre à la Moine (13,51 km) : 558/558 gouttes de miel ; les 7 ours attrapables passent en « est là ! » (OLI, JIPÉ BODY, JEANNE, PLESSI, BENJI, MARGUERITE, ARSI). Cinq autres sont à 17–41 m du tracé, hors de portée sans quitter le chemin : ÉCHO 17 m, APOLLON 18 m, VALENTIN 21 m, HERVÉ 23 m, ANTONIO 41 m (même sujet que la question 8).
  - Moulin de Rousselin (12,12 km) : 404/404 gouttes ; aucun ours (normal, Yannick les placera).
  - Sèvre en boucle (8,17 km) : 423/423 gouttes ; 11 des 12 ours attrapables passent en « est là ! ». ÉCHO (16 m) est sauté en démo, pour la même raison que sur Clisson château (nuit 2) : attrapable en marchant. FOULON (20 m) est hors portée sans quitter le chemin.
  - Méditation de Papa Ours, `clisson` (12,33 km) : 581/581 gouttes ; **les 30 ours attrapables passent en « est là ! »** (HERVÉ 23 m et ANTONIO 39 m sont hors portée, comme avant).
  - Le compteur 🍯 affiche 3 gouttes de plus que celles de la boucle (ex. 426 pour 423 sur la Sèvre) : ce sont des gouttes d'autres boucles qui se trouvent sur le même chemin. Normal, rien touché (règles du miel).
- **La première boucle n'a pas changé de comportement.** Le calcul de position (`loop-navigation.js`) de la branche `vacances` a été comparé à celui du site en ligne (`main`) sur `clisson` et `sevre` : plus de 19 000 positions GPS bruitées donnent exactement les mêmes résultats (0 différence). La correction de la nuit 2 ne joue que sur `sevre-garenne`.
- **Marche GPS simulée** (`node outils/verif-boucles.js`) : sens détecté, arrivée détectée, aucun saut de l'aller au retour sur les quatre boucles, y compris sur les longs tronçons parcourus deux fois de la Sèvre (0,4–1,7 km ↔ 6,5–7,9 km) et de Sèvre–Moine (début/fin). Les écarts de 70 à 90 m signalés en nuit 2 sur `clisson` et `sevre-moine` sont expliqués : ce sont de petits allers-retours coupés par un GPS médiocre (question 10), pas des sauts de l'aller au retour.
- Outil `outils/verif-boucles.js` amélioré : il repère les petits allers-retours (40 à 150 m) et ne les compte plus à tort comme « saut aller→retour ».
- Aucun fichier `data/` modifié, aucun ours, point d'intérêt, photo ou texte ajouté ; miel non touché.

**Tests** : `node --check outils/verif-boucles.js` ; empreinte et nombre de points des 7 circuits vérifiés (Node) ; les 7 circuits se chargent dans Chrome 390×844 (clé dans `bear-circuit-v1` puis rechargement), « Voir le parcours » (`#try-demo`) lance la démo sur chacun, aucune erreur JS.

**Reste / à surveiller** : questions 8, 9 et 10 (à toi de trancher). Rien d'incomplet pour cette tâche.

**Tester sur le téléphone** : rien de nouveau à voir à l'écran cette nuit. Sur le terrain, sur « La Méditation de Papa Ours » ou « De la Sèvre à la Moine », regarde si le compteur « restant » fait parfois un bond de 70 à 80 m puis s'arrête un moment dans un petit détour (question 10), et si l'« ARRIVÉE » s'affiche bien quand tu reviens au départ (question 9 : avance de quelques mètres après le point de départ si elle ne vient pas).

**Nuit suivante (Nuit 4)** : UX partie 1, accueil et choix de la boucle sur un écran de 375 px.

## Nuit 4 — mardi 22 décembre 2026 (≈ 01 h – 02 h, heure de Paris)

**Fait : UX de l'accueil et du choix de la boucle sur 375 px** (contrôlé aussi à 375×812 et 320×568, premier lancement avec intro et retour à l'accueil).
- **Constat général** : pas de défilement horizontal de la page, aucun bouton de moins de 44 px, aucun titre de carte coupé, aucune erreur JavaScript. Intro lisible, bouton « Passer » de 44 px.
- **Corrigé (petites retouches, toutes dans `choix-boucles.css` sauf l'indication)** :
  - Le compteur de miel recouvrait la pastille « AVENTURE À CLISSON » sur tous les téléphones : la pastille s'arrête maintenant à gauche du compteur. L'intro « Bienvenue » passe au-dessus du compteur (question 12). Le compteur et les règles du miel ne sont pas modifiés.
  - Sur 320 px, les valeurs des cartes débordaient de leur case (« ≈ 40 min », « ≈ 3 h 30 ») et « DÉNIVELÉ + » se coupait en deux lignes : taille des chiffres adaptée à la largeur (14 à 16 px) et libellés sur une ligne. Rien ne déborde plus de 320 à 375 px.
  - Libellés des cartes (Distance, Durée…) de 10 à 11 px sur 375 px ; texte « GPS à ta demande… » sous « Voir le parcours » de 11 à 12 px.
  - Sous « Choisis ta boucle », une ligne indique « 7 boucles · fais glisser pour les voir → » (générée d'après le nombre de cartes, dans `navigation.js`) : sur téléphone, seules la boucle choisie et un bord de la suivante sont visibles, rien ne disait qu'il y en avait 7.
- **Non tranché (pour toi)** : question 11, les cartes de boucles sont sous la ligne de flottaison sur un petit téléphone ; question 4 (ordre bouton / cartes) toujours ouverte.
- Nouvel outil `outils/ux-accueil.js` (non chargé par l'appli) : mesures et captures de l'accueil à 375×667, 375×812 et 320×568.
- `VERSION` de `sw.js` → `-17-carte-53-accueil-375`. Aucun fichier `data/` modifié, aucun ours, point d'intérêt, photo ou texte d'histoire ajouté ; miel non touché.

**Tests** : `node --check` sur `navigation.js`, `sw.js`, `outils/ux-accueil.js` ; empreinte et nombre de points des 7 fichiers `data/parcours*.json` conformes à `CIRCUITS` ; les 7 circuits se chargent dans Chrome 390×844 (clé dans `bear-circuit-v1` puis rechargement), la bonne carte est mise en avant, « Voir le parcours » (`#try-demo`) lance la démo sur chacun, aucune erreur JS.

**Reste** : rien d'incomplet pour cette tâche ; questions 4, 11 et 12.

**Tester sur le téléphone** : fermer et rouvrir l'appli (nouvelle version du cache). Pendant l'intro, le compteur 🍯 ne doit plus apparaître sur le ciel. Sur l'accueil, la pastille « AVENTURE À CLISSON » doit être entière, à gauche du compteur. En descendant, sous « Choisis ta boucle », la ligne « 7 boucles · fais glisser pour les voir → » ; sur les cartes, les chiffres tiennent dans leur case. Sur ton propre téléphone, regarde si les cartes sont visibles sans défiler (question 11).

**Nuit suivante (Nuit 5)** : UX partie 2, écran de carte pendant la balade, carnet, photos, fin de balade, sur 375 px.

## Nuit 5 — mercredi 23 décembre 2026 (≈ 01 h – 02 h, heure de Paris)

**Fait : UX de l'écran de carte pendant la balade, du carnet, des spots photo, de la pause et de la fin, sur 375 px** (contrôlé à 375×667, 375×812 et 320×568, en démo sur Garenne Lemot ; reprise et fin testées avec une balade en cours fictive dans le navigateur de test).
- **Constat général** : pas de défilement horizontal, aucun bouton de moins de 44 px, aucune erreur JavaScript. Spots photo, confirmation « Êtes-vous sûr de vouloir terminer ? », « Tu as une balade en cours » et écran de fin lisibles.
- **Corrigé (dans `choix-boucles.css`, sauf le pluriel)** :
  - **Bandeau « DÉMONSTRATION » et alerte hors trace « Rejoins le point de départ » cachés sous l'en-tête de la carte** sur tous les téléphones : ils s'affichent maintenant juste sous l'en-tête. L'alerte hors trace était donc invisible en vraie balade (seule la voix la signalait, si les annonces sont activées).
  - **« ➤ Recentrer » (démo) recouvrait le bouton +** (et le − sur 375×812) : il passe sous les boutons + et −.
  - **Écran PAUSE** caché en partie sous l'en-tête, et **CARNET intouchable** quand le bouton doré « touche pour lire son histoire » était affiché : la pause s'ouvre en bas d'écran (question 13).
  - **Carnet : l'onglet « COMMERÇANTS » était coupé** (« COMMERÇAN ») sur 375 px : les onglets prennent la largeur de leur texte ; texte des onglets 12 px sur 375 px (10 px sur 320 px).
  - **Bandeau Parcouru / Reste sur 320 px** : « 0,13 km » se coupait en deux lignes ; chiffres un peu plus petits sur les écrans étroits, sur une ligne.
  - Écran de fin : « 1 points » → « 1 point » (`navigation.js`).
- **Non tranché (pour toi)** : questions 13 à 17 (pause en bas, écran de fin presque jamais visible, texte de fin technique, « Prochain repère » faux hors première boucle, boutons + et − sans fond).
- Nouvel outil `outils/ux-balade.js` (non chargé par l'appli) : mesures, recouvrements et captures de la carte en démo, de la pause, de chaque onglet du carnet, des spots, de la confirmation, de la reprise et de la fin.
- `VERSION` de `sw.js` → `-17-carte-54-balade-375`. Aucun fichier `data/` modifié, aucun ours, point d'intérêt, photo ou texte d'histoire ajouté ; miel non touché.

**Tests** : `node --check` sur `navigation.js`, `sw.js`, `outils/ux-balade.js` ; empreinte et nombre de points des 7 fichiers `data/parcours*.json` conformes à `CIRCUITS` ; les 7 circuits se chargent dans Chrome 390×844 (clé dans `bear-circuit-v1` puis rechargement), la bonne carte est mise en avant, « Voir le parcours » (`#try-demo`) lance la démo sur chacun, aucune erreur JS.

**Reste** : rien d'incomplet pour cette tâche ; questions 13 à 17.

**Tester sur le téléphone** : fermer et rouvrir l'appli (nouvelle version du cache). Lancer « Voir le parcours » : le bandeau orange « DÉMONSTRATION · ×10 · GPS INACTIF » doit être visible sous l'en-tête, et « ➤ Recentrer » sous les boutons + et −. Toucher « Pause » : le panneau CARNET / REPRENDRE / TERMINER s'ouvre en bas ; toucher CARNET, puis l'onglet « COMMERÇANTS » (mot entier). Sur le terrain, en t'écartant du chemin, l'alerte « Rejoins le point de départ » doit apparaître sous l'en-tête.

**Nuit suivante (Nuit 6)** : rattrapage, puis vérification du hors ligne (`sw.js` : fichiers dans `SHELL`, `VERSION`) et du mode démo sur chaque boucle.

## Nuit 6 — jeudi 24 décembre 2026 (≈ 01 h 50 – 02 h 15, heure de Paris)

**Rattrapage** : rien d'incomplet d'après les entrées des nuits 1 à 5.

**Fait : vérification du hors ligne et de la démo sur chaque boucle.**
- **Bug corrigé : logo cassé hors ligne.** Le logo détouré (`assets/brand/logo-detoure.png`), affiché sur l'accueil et dans le bouton « maison » en haut de la carte, n'était pas dans la liste `SHELL` de `sw.js` (oubli depuis la V16, présent aussi sur le site en ligne). Sans réseau, il apparaissait comme une image cassée sur les 7 boucles. Ajouté à `SHELL` (314 Ko de plus dans le cache). `VERSION` de `sw.js` → `-17-carte-55-hors-ligne-logo`.
- **Tous les autres fichiers sont bien en cache.** Relevé de tous les fichiers locaux réellement demandés par l'appli (accueil, chargement des 7 boucles, démo, `timeline.html`, `carnet.html`, `aventures.html`) : plus aucun manque, et aucune entrée de `SHELL` introuvable sur le disque (sinon l'installation du cache échouerait en entier).
- **Vrai test sans réseau** (Chrome sans écran 390×844, service worker actif, cache installé, réseau coupé) : les 7 boucles se rechargent, la bonne carte de boucle est mise en avant, la distance totale s'affiche, « Voir le parcours » lance la démo, aucune image locale cassée, aucune erreur JS ; `timeline.html`, `carnet.html` et `aventures.html` s'ouvrent aussi hors ligne. Seules les tuiles de carte manquent (elles ne sont jamais mises en cache, voulu).
- **Démo sur chaque boucle, en ligne** : sur les 7 boucles, « Voir le parcours » démarre et avance (0,42 km après 30 s de démo, « restant » qui diminue d'autant), aucune erreur JS. Les démos complètes jusqu'à l'arrivée avaient été faites nuits 2 et 3 ; depuis, seuls des styles et un pluriel ont changé, rien dans le calcul de position.
- Nouvel outil `outils/verif-hors-ligne.js` (non chargé par l'appli) : à relancer après chaque ajout de fichier à l'appli, il dit ce qui manque dans `SHELL`.
- Aucun fichier `data/` modifié, aucun ours, point d'intérêt, photo ou texte d'histoire ajouté ; miel non touché.

**Tests** : `node --check sw.js outils/verif-hors-ligne.js` ; empreinte, identifiant et nombre de points des 7 fichiers `data/parcours*.json` conformes à `CIRCUITS` ; les 7 circuits se chargent dans Chrome 390×844 (clé dans `bear-circuit-v1` puis rechargement), `#try-demo` lance la démo sur chacun, aucune erreur JS ; `node outils/verif-hors-ligne.js` : TOUT OK.

**Reste** : rien d'incomplet ; question 18 (fichiers volontairement hors cache).

**Tester sur le téléphone** : ouvrir l'appli en ligne une fois, attendre quelques secondes (ou fermer et rouvrir pour prendre la nouvelle version du cache), puis passer en mode avion et rouvrir l'appli : le logo doit s'afficher sur l'accueil et dans le bouton en haut à gauche de la carte, chaque boucle doit se choisir et « Voir le parcours » démarrer (fond de carte vide, c'est normal sans réseau).

**Nuit suivante (Nuit 7)** : bilan pour Yannick en tête de ce journal, sans nouveau changement de code.

## Nuit 7 — vendredi 25 décembre 2026 (≈ 01 h 50, heure de Paris)

**Rattrapage** : rien d'incomplet d'après les entrées des nuits 1 à 6.

**Fait : bilan pour Yannick en tête de ce journal** (travail de chaque nuit, test sur le téléphone, vérifications de terrain, questions en attente classées par importance). **Aucun changement de code** : relecture des changements de la semaine (`git diff main..vacances`) sans bug évident trouvé (plus aucune référence à l'ancien bouton `preview`, `seamGap` bien défini).

**Tests relancés** : `node --check` sur tous les JS de l'appli et des outils ; empreinte, identifiant et nombre de points des 7 fichiers `data/parcours*.json` conformes à `CIRCUITS` ; les 7 circuits se chargent dans Chrome 390×844 (clé dans `bear-circuit-v1` puis rechargement), `#try-demo` affiche le bandeau « DÉMONSTRATION · ×10 · GPS INACTIF » sur chacun, aucune erreur JS ; `node outils/verif-hors-ligne.js` : TOUT OK (7 boucles et pages annexes hors ligne).

**Reste** : rien pour les sessions de nuit, le planning est terminé. Tout le reste est entre tes mains (questions ci-dessus). `sw.js` inchangé (aucun fichier en cache modifié).

**Tester sur le téléphone** : voir « Comment tester sur le téléphone » dans le bilan en haut de ce journal.
