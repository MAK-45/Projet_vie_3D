import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "buildings/structure/scaffold",
  "Échafaudage d’accès",
  "Scaffold",
  1.36,
  2.6,
  "Platelage de bois sur tubes croisés à manchons et échelle latérale.",
  { full: "Garde-corps", low: "Sans lisse" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, rng, box, complete, rod, sides, brass } = workshop(meta, given);
  for (const s of sides) {
    for (const v of sides) {
      box(brass, [0.075, 2.6, 0.075], [s * 1.14, 1.3, v * 0.54]);
      for (const y of [0.08, 0.87, 1.9]) box(brass, [0.12, 0.1, 0.12], [s * 1.14, y, v * 0.54], 0.26);
    }
    rod(brass, [-1.14, 0, 0.54 * s], [1.14, 0.86, 0.54 * s], 0.05);
    if (p.model === "full") box(brass, [2.35, 0.065, 0.065], [0, 1.9, s * 0.54]);
  }
  for (let i = 0; i < 7; i++)
    box("wood", [0.33, 0.08, rng.range(1.13, 1.2)], [(i - 3) * 0.338, 0.86, 0], rng.range(-0.14, 0.21));
  for (let i = 0; i < 4; i++) box(brass, [0.06, 0.06, 1.08], [1.14, 0.2 + i * 0.215, 0], 0.15);
  return complete();
}
