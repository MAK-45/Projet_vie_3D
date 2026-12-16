import { createComplexV2 } from "../../../worlds/ancient-complex-v2.js";
import { resolveParams } from "../../kit/params.js";
import { seedParam } from "../../kit/variation.js";
export { setWind, tick } from "../../../engine/toon-material.js";

export const meta = {
  id: "worlds/interiors/ancient-complex-v2",
  name: "Le Complexe V2 · Les Machines",
  nameEn: "The Ancient Complex V2 · Machine Hall",
  category: "worlds",
  subcategory: "interiors",
  description: "Parmi les automates, choisissez la bibliothèque à l’ouest, l’atelier à l’est ou la galerie au nord. Les chemins lumineux desservent cinq laboratoires ouverts sur de larges allées. L’iris protège la salle de l’Éveil. Au-delà de la rotonde, l’Oracle attend ses trois clefs.",
  tags: ["monde", "complexe", "automates", "machines", "bibliothèque", "iris", "glyphes", "world", "library", "robots", "interior"],
  biomes: ["interior"],
  version: 2,
  added: "2026-12-15",
  units: "1 unité = 1 mètre. Salle des machines de 16 × 12 m, hauteur de 6 m.",
  footprint: { radius: 10.5, height: 6.8 },
  animated: ["door", "glow", "rotation"],
  pedestal: false,
  composite: true,
  experience: "explorer",
  params: { seed: seedParam("Variations des pierres, inscriptions et machines.") },
  variants: [],
};

export function create(given = {}) {
  const params = resolveParams(meta.params, given);
  const world = createComplexV2({ ...params, diorama: true });
  world.group.position.copy(world.center).negate();
  world.group.userData.asset = { id: meta.id, params, counts: world.counts };
  world.group.userData.world = world;
  return world.group;
}

export function dispose(group) {
  group.userData.world?.dispose();
}
