# Feuille de route des vacances (sessions automatiques de nuit)

Cible fixée par Yannick : proposer dans l'appli des boucles de randonnée d'environ 3, 5, 8 et 10 km autour de Clisson, à partir de tracés GPX existants. Une nouvelle boucle par nuit, puis une dernière nuit consacrée à l'UX.

## Règles pour chaque session

1. Travailler uniquement sur la branche `vacances`. Ne jamais pousser sur `main`, ne jamais fusionner, ne rien déployer.
2. Lire d'abord ce fichier puis `JOURNAL-VACANCES.md` (le créer s'il n'existe pas). Faire **la première tâche non cochée** du planning ci-dessous, et une seule.
3. Ne rien casser de l'existant : les circuits `clisson` et `sevre` doivent continuer à se charger (empreinte et nombre de points inchangés).
4. Avant de committer : `node --check` sur chaque fichier JS modifié, et un test Node qui recalcule l'empreinte SHA-256 et le nombre de points de chaque fichier `data/parcours*.json` et les compare à `CIRCUITS` dans `navigation.js`.
5. Si une décision revient à Yannick (choix de tracé, texte, droit d'auteur, design important), ne pas trancher : l'écrire dans la section « Questions pour Yannick » du journal et passer à la suite.
6. En fin de session : cocher la tâche ici, ajouter une entrée datée au journal (ce qui a été fait, ce qui reste, comment tester), committer avec un message clair (`Vacances nuit N : …`) et pousser `vacances`.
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

- [ ] Nuit 1 — Intégrer `01-boucle-2km5-garenne-lemot.gpx` (clé `garenne`).
- [ ] Nuit 2 — Intégrer `02-boucle-6km-clisson-centre.gpx` (clé `clisson-centre`).
- [ ] Nuit 3 — Intégrer `03-boucle-8km5-sevre-garenne-lemot.gpx` (clé `sevre-garenne`). Ses 11 points d'intérêt nommés (`<wpt>`) peuvent être gardés dans le JSON s'ils servent (annonces en chemin) ; sinon le noter.
- [ ] Nuit 4 — Intégrer `04-boucle-12km-moulin-de-rousselin.gpx` (clé `rousselin`).
- [ ] Nuit 5 — Écran de choix du parcours : remplacer le simple menu déroulant par des cartes de boucles (nom, distance, durée estimée à 4 km/h, dénivelé, lieu de départ), triées par distance, accessibles au clavier et lisibles sur téléphone. Garder la règle actuelle : on ne change pas de circuit pendant une balade en cours. Avant cela, terminer toute nuit précédente restée incomplète.
- [ ] Nuit 6 — UX : parcourir l'appli de bout en bout sur un écran de téléphone (375 px), corriger les frictions repérées (lisibilité, tailles des boutons, messages, premier lancement, mode démo sur chaque boucle, cache hors ligne), et rédiger dans le journal un bilan pour Yannick : ce qui a été fait chaque nuit, comment tester, questions en attente.
