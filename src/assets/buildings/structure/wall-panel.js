import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "buildings/structure/wall-panel",
  "Panneau mural",
  "Wall panel",
  1.55,
  4.0,
  "Cadre de bronze, feutre plissé, lattes acoustiques ou frise de pierre.",
  { felt: "Feutre", wood: "Absorption", relief: "Bas-relief" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, rng, box, complete, sides, brass } = workshop(meta, given);
  const relief = p.model === "relief",
    w = relief ? 3 : 2,
    h = relief ? 4 : 3,
    m = p.model === "wood" ? "wood" : "stone";
  box(m, [w, 0.99 * h, 0.09], [0, h / 2, 0], -0.38);
  for (const s of sides) {
    box(brass, [0.065, h, 0.13], [s * (w / 2 - 0.034), h / 2, 0]);
    box(brass, [w, 0.065, 0.13], [0, h / 2 + s * (h / 2 - 0.034), 0], 0.18);
  }
  for (let i = 0; i < 16; i++) {
    const x = ((i - 7.5) * w) / 17,
      b = relief ? rng.range(0.65, 2.7) : h - rng.range(0.15, 0.23);
    box(m, [w / 21, b, 0.075], [x, 0.09 + b / 2, 0.058], rng.range(-0.16, 0.22) - (p.model === "felt" ? 0.35 : 0));
    if (relief) box(brass, [0.08, 0.38, 0.04], [x, b + 0.1, 0.11], 0.2);
  }
  return complete();
}
