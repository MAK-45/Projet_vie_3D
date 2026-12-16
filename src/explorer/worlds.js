// Les mondes que l'explorateur sait ouvrir : une fiche par monde (identifiant de l'asset de la catégorie « Mondes »).
// Chaque fiche dit comment fabriquer le monde, ses tailles, ses curseurs de décor, ses réglages par défaut et s'il
// est intérieur (pas de pluie, de vent ni de papillons ; vue en coupe ; fond sombre).

import { createComplexV2 } from "../worlds/ancient-complex-v2.js";
import { COMPLEX_ROOMS, createAncientComplex, SAS_STATES } from "../worlds/ancient-complex.js";
import { createSummerMeadow, MEADOW_EXTENTS } from "../worlds/summer-meadow.js";

const numberFormat = new Intl.NumberFormat("fr-FR");

export const WORLD_PROFILES = {
  "worlds/islands/summer-meadow": {
    title: "Prairie d'été",
    storageKey: "pv3d-meadow",
    loading: "Génération de la prairie…",
    create: createSummerMeadow,
    sizes: MEADOW_EXTENTS,
    /** Curseurs du décor : nom du réglage, libellé, bornes, pas, unité (« m » : valeur en mètres, sinon « × »). */
    amounts: [
      ["trees", "Arbres", 0, 2, 0.25],
      ["rocks", "Rochers", 0, 2, 0.25],
      ["grass", "Herbe", 0, 2, 0.25],
      ["flowers", "Fleurs", 0, 2, 0.25],
      ["relief", "Relief", 0.6, 3, 0.2, "m"],
    ],
    defaults: { seed: 1, size: "medium", relief: 1.8, trees: 1, rocks: 1, grass: 1, flowers: 1 },
    interior: false,
    describe(world, settings) {
      if (world.endless) {
        return {
          summary: `graine ${settings.seed} · infinie`,
          note: "Prairie sans bord : elle se fabrique au fil de la marche, et redonne le même pré quand on revient sur ses pas.",
        };
      }
      const c = world.counts;
      return {
        summary: `graine ${settings.seed} · ${world.meters} m`,
        note:
          `${world.meters} × ${world.meters} m · ${c.trees} arbres · ${c.rocks} rochers · ${numberFormat.format(c.tufts)} touffes d'herbe · ` +
          `${numberFormat.format(c.flowers)} massifs de fleurs · ${c.lawns} pelouses.`,
      };
    },
  },
  "worlds/interiors/ancient-complex-v2": {
    title: "Le Complexe V2 · Les Machines",
    storageKey: "pv3d-ancient-complex-v2",
    loading: "Mise en marche des automates…",
    create: createComplexV2,
    amounts: [],
    defaults: { seed: 1, moment: "day", character: "mannequin" },
    interior: true,
    moment: "day",
    describe(world, settings) {
      const room = world.room === "machines" ? "Salle des machines" : COMPLEX_ROOMS[world.room]?.label ?? "Couloir";
      return {
        summary: `graine ${settings.seed} · ${room}`,
        note: world.room === "machines"
          ? "Bibliothèque à l’ouest, atelier à l’est, galerie au nord."
          : "Suivez les rainures lumineuses vers les portes.",
      };
    },
  },
  "worlds/interiors/ancient-complex": {
    title: "Le Complexe",
    storageKey: "pv3d-ancient-complex",
    loading: "Assemblage du Complexe…",
    create: createAncientComplex,
    amounts: [],
    /** Choix propres au monde : nom du réglage, titre, options, note. */
    choices: [
      ["state", "État du Sas", SAS_STATES,
        "Vérification : l'Iris se scelle derrière soi ; devant le pupitre, la lueur gagne le Sas et la porte nord s'ouvre."],
    ],
    defaults: { seed: 1, state: "check", moment: "night", character: "mannequin" },
    interior: true,
    moment: "night",
    describe(world, settings) {
      return {
        summary: `graine ${settings.seed} · ${COMPLEX_ROOMS[world.room]?.label ?? "Couloir"}`,
        note: world.room === "sas" && settings.state === "check" ? "Approchez du pupitre contre le mur ouest pour ouvrir la porte nord." : "Franchissez les portes pour poursuivre la visite.",
      };
    },
  },
};

export const DEFAULT_WORLD = "worlds/islands/summer-meadow";
