# Visiter les salles d’étude

## Le Complexe V2 · Les Machines

Dans **Mondes**, choisir **Le Complexe V2 · Les Machines**. Le personnage apparaît parmi quatre automates. La salle des machines donne sur la bibliothèque à l’ouest, l’atelier à l’est et la galerie au nord. Suivre les dalles ambre vers la rotonde ou les branches cyan vers les expériences. Le joueur peut franchir directement chaque porte.

Dans la galerie, les trois salles de l’ouest donnent les clefs de l’Oracle. À l’est, le Marteau précède l’iris de l’Éveil. La rotonde dessert les cinq salles suivantes comme dans la version initiale. La balade automatique visite les deux ailes et revient au départ.

- Accès direct avec `npm run dev` puis `/explorer.html?world=worlds/interiors/ancient-complex-v2`.
- `node scripts/build-artifact.mjs --offline` produit les deux visites autonomes, dont `dist-artifact/visite-complexe-v2.html`.
- `node scripts/check-complex-v2.mjs` vérifie les 20 zones, le seuil de l’iris et la progression pour le mannequin et le blob.

## Le Complexe · Version initiale

Dans l’Atelier, ouvrir **Mondes → Le Complexe**. La visite commence dans le **Sas**. Approcher du pupitre contre le mur ouest et attendre que la vague de lumière déverrouille la porte nord. Traverser les Archives vers l’est, puis sortir de l’Atelier au nord pour rejoindre la Galerie. Le menu permet de changer de personnage ou de caméra. Sur ordinateur, les flèches ou ZQSD déplacent le personnage. Sur mobile, utiliser la manette ronde.

Pour voir la séquence complète, entrer dans les salles 1, 2 et 3 au cours de la même promenade, puis rejoindre la salle 8. L’entrée dans chaque salle enregistre sa clef. Les trois objets apparaissent sur leurs pupitres à 1,4 seconde d’intervalle. L’Oracle s’éveille, puis les six stèles s’alignent, les rainures du cercle et les cristaux de l’anneau d’origine s’allument. Le vortex azur apparaît. Les portes de liaison s’ouvrent à l’approche. La Porte des Étoiles est franchissable sur son socle, sans transfert vers un autre monde.

Dans les deux vues, la porte se déverrouille à l’approche du personnage. Pendant le retrait des verrous, le moteur prépare la pièce suivante. Les deux panneaux coulissent dans le mur et laissent voir la pièce avant de franchir le seuil. La fermeture libère la pièce quittée. Au plus deux zones sont chargées ensemble. La graine, les clefs et la progression survivent au changement de zone. Relancer le monde réinitialise la promenade.

| Salle | Identifiant interne | Accès |
|---|---|---|
| 1 · Clef | `key` | Galerie, ouest |
| 2 · Cassette | `cassette` | Galerie, ouest |
| 3 · Prisme | `prism` | Galerie, ouest |
| 4 · Marteau | `hammer` | Galerie, est |
| 5 · Éveil | `wake` | Galerie, est |
| 6 · Arbre de Mémoire | `tree` | Rotonde, sud-ouest |
| 7 · Cœur | `heart` | Rotonde, sud-est |
| 8 · Oracle | `oracle` | Rotonde, nord-ouest |
| 9 · Orrery | `orrery` | Rotonde, nord-est |
| 10 · Porte des Étoiles | `gate` | Rotonde, nord |

## Lancer et vérifier

- Avec `npm run dev`, ouvrir `/explorer.html?world=worlds/interiors/ancient-complex&character=mannequin`.
- `npm run artifact` génère le catalogue et la page prévue pour Claude. Pour embarquer aussi Three.js et générer la visite directe, lancer `node scripts/build-artifact.mjs --offline`. Les fichiers `visite-complexe.html` et `atelier-hors-ligne.html` sont dans `dist-artifact/`.
- `node scripts/check-doors.mjs` vérifie les cinq modèles, l’anticipation du chargement, les demi-tours et la fermeture dans les deux vues.
- `node scripts/check-visit.mjs` simule la balade du Sas au retour, vérifie la libération des décors et la progression.
- `node scripts/check-rooms.mjs` fait traverser les dix passages au mannequin et au blob, vérifie les deux rayons de collision, les cinq nouveaux escaliers, le déclenchement de la séquence et la montée au seuil.
- Pour piloter la démonstration depuis la console de l’explorateur, utiliser `const story = window.explorer.world.story`. Les méthodes `story.collect(n)` et `story.insert(n)` prennent les numéros 1 à 3. Un verrou refuse une clef manquante ou déjà insérée. `story.align()` rejoue la Porte. L’horloge est celle du rendu, en secondes.

## Mesures historiques du lot 27, avant le chargement pièce par pièce

Chromium et SwiftShader, fenêtre tactile émulée de 390 × 844, mannequin, caméra isométrique, zoom 0,85. Valeurs les plus hautes sur trois images de contrôle par cadrage après deux images de mise en place. Les nombres incluent les passes de rendu. Ils varient selon le cadrage, les ombres et l’affichage simultané des pièces aux seuils. Ils ne mesurent pas la cadence sur téléphone physique.

| Vue | Appels de rendu | Triangles |
|---|---:|---:|
| Sas | 97 | 90 094 |
| Archives | 83 | 147 652 |
| Atelier | 96 | 101 220 |
| Galerie | 69 | 98 876 |
| Rotonde | 49 | 96 688 |
| Clef | 67 | 54 036 |
| Cassette | 66 | 51 628 |
| Prisme | 46 | 48 436 |
| Marteau | 46 | 45 844 |
| Éveil | 46 | 59 624 |
| Arbre | 55 | 117 440 |
| Cœur | 87 | 130 648 |
| Oracle | 85 | 146 400 |
| Orrery | 54 | 109 588 |
| Porte | 76 | 117 010 |

## Adaptations de la bible

- Les cinq liaisons de 12 m suivent les axes des portes de la Rotonde. La passerelle du Cœur est placée entre 5,82 et 6,87 m du centre pour laisser passer le blob entre l’escalier et la fosse. Elle couvre 300°. Le pont roulant de la nef a une portée de 16,4 m à 9,55 m, sous le berceau surbaissé.
- Les mouvements utilisent des géométries fusionnées et des pivots rigides à 12 images par seconde. Les fruits sont regroupés par couronne. Le bassin simule un reflet par des orbites sombres. Les couleurs des pierres et certains accessoires d’étude sont simplifiés. La sortie de service du Cœur mène à un palier à 2 m. Des marches en caillebotis de 28 cm de profondeur laissent passer le blob. La vapeur de la fosse et celle de l’Automate sont dessinées par petits groupes de pixels.
- Les clefs sont enregistrées à l’entrée des pièces et présentées au Triptyque. La prise en main par un personnage attend le moteur de scénario.
