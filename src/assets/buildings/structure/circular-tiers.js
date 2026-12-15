import { sectorBlock } from "../../kit/complex-parts.js";
import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "buildings/structure/circular-tiers",
  "Gradins circulaires",
  "Circular tiers",
  10.0,
  1.36,
  "Trois rangs de pierre à nez de bronze, interrompus pour l’allée centrale.",
  { full: "Amphithéâtre", half: "Demi-cercle" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, rng, add, complete, tau, brass } = workshop(meta, given);
  for (let i = 0; i < 3; i++) {
    const r = 7.3 + i * 0.9,
      y = 0.45 * (i + 1),
      end = p.model === "full" ? tau - 0.19 : Math.PI;
    for (let j = 0; j < 24; j++) {
      const step = (end - 0.19) / 24,
        b0 = 0.19 + j * step,
        b1 = b0 + step - 0.002;
      add("stone", sectorBlock({ r0: r, r1: r + 0.9, b0, b1, y0: 0, y1: y, segments: 2 }), rng.range(-0.2, 0.1));
      add(
        brass,
        sectorBlock({ r0: r, r1: r + 0.08, b0, b1: b1 - rng.range(0, 0.019), y0: y, y1: y + 0.018, segments: 2 }),
        0.25,
      );
    }
  }
  return complete();
}
