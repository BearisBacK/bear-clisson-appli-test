# Journal des vacances (sessions automatiques de nuit)

Une entrée par nuit. Branche `vacances` uniquement ; `main` et le site en ligne ne changent pas.

## Questions pour Yannick

1. **Feuille de style : bug ancien trouvé (non corrigé).** Dans `style.css`, ligne 447, une règle est tronquée (`@keyframes miel-bump{0` sans fin, doublon cassé du bloc « Compteur de gouttes de miel », depuis la V17.17 du 17/11). Résultat : **tout ce qui suit dans `style.css` n'est jamais appliqué** — « Prochain repère » en bas d'écran, cartes des photos de spots, galerie de plusieurs photos, boutons de sauvegarde du carnet, style du menu « Circuit ». Corriger (supprimer les lignes 443 à 447, le bloc correct est juste en dessous) activerait d'un coup ces styles que tu n'as peut-être jamais vus sur le téléphone : je ne l'ai pas fait seul. À décider ; la nuit 5 (UX carte/carnet/photos) peut s'en charger si tu es d'accord. En attendant, le style des cartes de boucles est dans un fichier à part, `choix-boucles.css`.
2. **Dénivelé de « La Méditation de Papa Ours » (clisson).** Le fichier `data/parcours.json` n'a pas d'altitudes (toutes à 42 m). La carte affiche « ≈ 150 m », repris du champ `denivele_positif_estime_m` (149 m) du même fichier, mais ce chiffre venait de la trace GPS d'origine (15,2 km), pas de la trace recalée de 12,3 km. À confirmer ou corriger.
3. **Lieux de départ affichés sur les cartes** : repris de `gpx-a-integrer/LISEZMOI.md` ; pour `clisson` et `sevre` (pas dans ce tableau), j'ai mis simplement « Clisson ». Tu voudras peut-être un repère plus précis (parking, place…).
4. **Ordre sur l'accueil** : les cartes sont sous le bouton « Partir à l'aventure » (place de l'ancien menu). Les mettre au-dessus du bouton serait plus logique (on choisit, puis on part), mais c'est un choix de mise en page : je n'ai pas bougé le bouton.
5. **Miel (réflexion en cours, ne rien modifier).** Aujourd'hui, les gouttes ramassées sont gardées pour toujours (`bear-miel-v2` ne stocke que leurs identifiants) : une goutte ramassée ne réapparaît jamais, donc refaire la même boucle ne rapporte plus de miel. Yannick hésite à les remettre sur le parcours. Les sessions de nuit ne touchent pas au miel. Consigne confirmée par Yannick le 19/12 : « ne touche pas aux règles du miel » (ajoutée aux règles de ROADMAP-VACANCES.md).
6. ~~« Mode démo » en double~~ : **réglé le 19/12**, voir plus bas.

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
