import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/cooling-tank",
  "Cuve de refroidissement",
  "Cooling tank",
  0.74,
  3.0,
  "Cage de bronze, tube de niveau et cœur de liquide froid à bulles mobiles.",
  { full: "Pleine", low: "Réserve" },
  "state",
  ["glow"],
);
export function create(given = {}) {
  const { p, rng, box, complete, radial, drum, hoop, gem, tau, brass } = workshop(meta, given);
  const level = p.state === "full" ? 2.43 : 0.85;
  drum("jade", 0.59, level, 0.22, 0.07, 255, 16);
  for (const y of [0, 2.77]) drum(brass, 0.7, 0.23, y);
  for (const y of [0.29, 1.52, 2.71]) hoop(brass, 0.705, 0.12, 0.08, y, 0.24);
  radial(8, (a, x, z) => box(brass, [0.07, 2.7, 0.07], [0.65 * x, 1.5, 0.65 * z], 0.1));
  for (let i = 0; i < 20; i++) {
    const a = rng.range(0, tau);
    gem("cyan", 0.6 * Math.sin(a), rng.range(0.32, level + 0.1), 0.6 * Math.cos(a), 0.037, 0, 0);
  }
  box("cyan", [0.05, level, 0.06], [0.18, 0.22 + level / 2, 0.67]);
  return complete(1, ([m], t) => m.makeTranslation(0, 0.085 * Math.sin(3 * t), 0));
}
