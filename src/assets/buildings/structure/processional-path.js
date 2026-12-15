import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "buildings/structure/processional-path",
  "Allée processionnelle",
  "Processional path",
  3.75,
  0.95,
  "Huit dalles et double filet gravé, en allée plane ou rampe vers le seuil.",
  { oracle: "Allée", gate: "Rampe" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, rng, box, complete, sides, brass } = workshop(meta, given);
  const gate = p.model === "gate",
    w = gate ? 3 : 2.4,
    length = gate ? 6 : 7,
    angle = gate ? Math.atan(0.15) : 0;
  for (let i = 0; i < 8; i++) {
    const z = length * ((i + 0.5) / 8 - 0.5),
      y = gate ? 0.45 - 0.15 * z : 0.06;
    box("stone", [w, 0.06, length / 8 - 0.004], [0, y - 0.03, z], rng.range(-0.17, 0.16), 255, [angle, 0, 0]);
    for (const s of sides) {
      box(brass, [0.11, 0.05, length / 8], [s * (w / 2 - 0.085), y, z], 0.18, 255, [angle, 0, 0]);
      box("cyan", [0.045, 0.014, length / 8], [s * 0.17, y + 0.008, z], 0, 255, [angle, 0, 0]);
      box(brass, [rng.range(0.18, 0.29), 0.012, 0.06], [s * 0.34, y + 0.009, z], 0.2, 255, [angle, 0, 0]);
    }
  }
  return complete();
}
