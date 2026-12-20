# Feuille de route des vacances (sessions automatiques de nuit)

Cible fixée par Yannick : proposer dans l'appli des boucles de randonnée d'environ 3, 5, 8 et 10 km autour de Clisson, à partir de tracés GPX existants. Les boucles sont intégrées ; les nuits restantes servent à l'écran de choix, aux vérifications et à l'UX.

## Règles pour chaque session

1. Travailler uniquement sur la branche `vacances`. Ne jamais pousser sur `main`, ne jamais fusionner, ne rien déployer.
2. Lire d'abord ce fichier puis `JOURNAL-VACANCES.md` (le créer s'il n'existe pas). Faire **la première tâche non cochée** du planning ci-dessous, et une seule.
3. Ne rien casser de l'existant : les circuits `clisson` et `sevre` doivent continuer à se charger (empreinte et nombre de points inchangés).
4. Avant de committer : `node --check` sur chaque fichier JS modifié, et un test Node qui recalcule l'empreinte SHA-256 et le nombre de points de chaque fichier `data/parcours*.json` et les compare à `CIRCUITS` dans `navigation.js`.
5. Si une décision revient à Yannick (choix de tracé, texte, droit d'auteur, design important), ne pas trancher : l'écrire dans la section « Questions pour Yannick » du journal et passer à la suite.
6. En fin de session : cocher la tâche ici, ajouter une entrée datée au journal (ce qui a été fait, ce qui reste, comment tester), committer avec un message clair (`Vacances nuit N : …`) et pousser `vacances`.
8. **Miel : ne jamais toucher à ses règles** (ramassage, stockage `bear-miel-v2`, gouttes gardées ou remises, compteur), consigne de Yannick du 19/12. Signaler un bug de miel dans le journal sans le corriger.
7. Les sessions ne peuvent pas télécharger de GPX : n'utiliser que les fichiers déjà présents dans `gpx-a-integrer/`.

## Recette pour intégrer une boucle

Modèle à suivre : la boucle de la Sèvre (`data/parcours-sevre.json`, clé `sevre`).

1. Lire le GPX dans `gpx-a-integrer/` (voir `gpx-a-integrer/LISEZMOI.md` pour la source et la distance).
2. Créer `data/parcours-<cle>.json` au même format que `data/parcours-sevre.json` : `schema_version: 1`, un objet `parcours` (`id` du type `<cle>-2026-12-xx`, `titre`, `lieu`, `source` avec l'URL d'origine, `distance_m_indicative`, `note`, `point_count_source_gpx`, `point_count_affiche`), `points` = liste `[lat, lon, altitude, null]` rééchantillonnée tous les 5 m par interpolation linéaire (comme la Sèvre), `updated_at`.
3. Vérifier que c'est une boucle (départ et arrivée à moins de 30 m). Sinon, le noter dans le journal et ne pas l'intégrer.
4. Ajouter la clé dans `CIRCUITS` de `navigation.js` avec `file`, `id`, `count` et `hash` (SHA-256 du fichier JSON exact).
5. Ajouter une `<option>` dans le `<select id="circuit-select">` de `index.html`, avec un titre court et la distance (ex. « Garenne Lemot · 2,5 km »).
6. Ajouter le fichier JSON à la liste `SHELL` de `sw.js` et changer `VERSION` pour forcer la mise à jour du cache.
7. Vérifier les autres fichiers qui supposent un seul parcours (oursons, gouttes de miel, monuments : `decouverte.js`, `miel-gouttes.js`, `app.js`…). S'ils ne doivent apparaître que sur le circuit `clisson`, s'assurer qu'ils ne s'affichent pas de travers sur la nouvelle boucle ; sinon le noter dans le journal.
8. Passer `gpx-a-integrer/LISEZMOI.md` : statut « intégré » + nom de la clé.

## Planning

- [x] Boucles intégrées le 18/12 au soir (session avec Yannick) : `garenne` (2,5 km), `clisson-centre` (6 km), `sevre-garenne` (8,5 km), `sevre-moine` (13,6 km), `rousselin` (12,1 km ; aucun ours pour l'instant : Yannick les placera lui-même, ne pas en ajouter). Chaque boucle a sa durée estimée (3,5 km/h) dans le menu et ses gouttes de miel posées sur son tracé (miel.js, identifiants `miel-<boucle>-000`). Ours, carnet et photos sont géographiques : ils fonctionnent sur toutes les boucles. Points d'intérêt des GPX volontairement **non repris** : Yannick a déjà placé les siens dans l'appli. Ne pas en ajouter.
Sessions de nuit, du 19 au 25 décembre 2026 (une tâche par nuit, dans l'ordre) :

- [x] Nuit 1 — Écran de choix du parcours : remplacer le simple menu déroulant par des cartes de boucles (nom, distance, durée estimée déjà indiquée dans le menu, dénivelé positif calculé depuis les altitudes du JSON, lieu de départ), triées par distance, accessibles au clavier et lisibles sur téléphone. ~~Chaque carte permet aussi de lancer directement le mode démo de cette boucle.~~ (Retiré le 19/12 à la demande de Yannick : un seul bouton, « Voir le parcours », sous les cartes.) Garder la règle actuelle : on ne change pas de circuit pendant une balade en cours.
- [x] Nuit 2 — Démo complète, du départ à l'arrivée, des boucles `garenne`, `clisson-centre` et `sevre-garenne` (navigateur sans écran, vitesse de démo accélérée si possible). Vérifier : progression jusqu'à l'arrivée, pas de saut de l'aller au retour sur les allers-retours, ours attrapables là où ils sont, miel ramassé. Corriger si c'est sûr, sinon noter.
- [ ] Nuit 3 — Même vérification pour `sevre-moine`, `rousselin`, `sevre` et `clisson` (la première boucle ne doit pas avoir changé de comportement).
- [ ] Nuit 4 — UX, partie 1 : accueil et choix de la boucle sur un écran de 375 px (lisibilité, tailles des boutons, textes, premier lancement).
- [ ] Nuit 5 — UX, partie 2 : écran de carte pendant la balade, carnet, photos, fin de balade, sur 375 px.
- [ ] Nuit 6 — Rattrapage de ce qui est resté incomplet ; puis vérification du hors ligne (sw.js : tous les fichiers nécessaires dans SHELL, VERSION changée) et du mode démo sur chaque boucle.
- [ ] Nuit 7 — Bilan pour Yannick en tête de `JOURNAL-VACANCES.md` : ce qui a été fait chaque nuit, comment tester sur le téléphone, ce qu'il faut vérifier sur le terrain, questions en attente. Pas de nouveau changement de code cette nuit-là, sauf correction d'un bug évident introduit pendant la semaine.
