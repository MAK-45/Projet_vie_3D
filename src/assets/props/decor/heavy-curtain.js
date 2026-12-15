import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/decor/heavy-curtain",
  "Rideau de pénombre",
  "Heavy curtain",
  1.23,
  2.85,
  "Plis de cuir noir, ourlet lesté et anneaux coulissant sur une tringle.",
  { open: "Tiré", closed: "Fermé" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, rng, box, complete, hoop, sides, brass } = workshop(meta, given);
  box(brass, [2.42, 0.045, 0.045], [0, 2.78, 0], 0.25);
  for (const s of sides)
    for (let i = 0; i < 10; i++) {
      const x = s * (p.model === "open" ? 0.77 + i * 0.044 : 0.06 + i * 0.116),
        h = rng.range(2.61, 2.68);
      box(
        "stone",
        [p.model === "open" ? 0.055 : 0.124, h, 0.08],
        [x, 2.7 - h / 2, (i % 2) * 0.055],
        i % 2 ? -0.25 : -0.54,
      );
      box(brass, [0.052, 0.07, 0.095], [x, 2.72 - h, (i % 2) * 0.055]);
      hoop(brass, 0.058, 0.018, 0.024, 2.745, 0.15, 255, 8, Math.PI / 2, x);
    }
  return complete();
}
