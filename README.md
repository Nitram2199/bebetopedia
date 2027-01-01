# Bebetopedia

Carnet de collection des insectes de France, pour téléphone, utilisable sans réseau. Aucun compte : observations et photos restent dans le téléphone.

- **Ajouter un insecte** : copier une fiche dans `donnees/insectes.json`, la remplir, puis ajouter son dessin dans `dessins/`. Garder la source, et noter dans `aConfirmer` ce qui n'est pas sûr. Ne jamais changer l'`id` d'un insecte déjà publié : les observations y sont liées.
- **Champs de la fiche** : `taille.min` et `taille.max` (en mm) servent au filtre : longueur du corps, ou ailes ouvertes pour un papillon. `mois` : bien visible. `pic` : meilleurs mois. `moisRares` : possible mais rare.
- **Reconnaissance par photo (plus tard)** : l'emplacement est prêt dans `js/identification.js`.
- **Publier une mise à jour** : changer `VERSION` dans `sw.js` (et ajouter tout nouveau fichier `js` à `FICHIERS`).
- **Ne jamais** renommer la base dans `js/base.js`, ni changer l'adresse du site : le carnet y est lié.
- **Tester** (Node et Playwright) : `for t in donnees parcours hors-ligne sauvegarde recherche inconnus; do node tests/tests.mjs $t & done; wait`
- **Refaire les icônes** : `node outils/icones.mjs`

Dessins originaux. Polices Fraunces et Nunito : licence SIL OFL (voir `polices/`).
