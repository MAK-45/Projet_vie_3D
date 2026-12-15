import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "buildings/structure/control-cabin",
  "Cabine de contrôle",
  "Control cabin",
  3.65,
  6.5,
  "Poste sur quatre consoles, fenêtres panoramiques à meneaux et toit amovible.",
  { cut: "Coupe", full: "Toiture" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, rng, box, complete, rod, sides, brass } = workshop(meta, given);
  box("stone", [6, 0.27, 4], [0, 3.365, 0]);
  for (const x of [-2.84, -1, 1, 2.84]) {
    rod(brass, [x, 0.04, -1.92], [x, 3.29, 1.8], 0.22);
    box(brass, [0.12, 3, 0.12], [x, 5, 1.9]);
  }
  for (const s of sides) {
    box("stone", [0.17, 2.95, s > 0 ? 2.36 : 4], [s * 2.9, 4.96, s > 0 ? 0.82 : 0]);
    box(brass, [6, 0.13, 0.15], [0, 6.32, s * 1.9], 0.21);
  }
  box("stone", [6, 0.86, 0.18], [0, 3.93, 1.89]);
  box("stone", [6, 2.9, 0.13], [0, 4.95, -1.9]);
  for (let i = 0; i < 31; i++)
    box(brass, [0.06, 0.08, 0.08], [(i - 15) * 0.18, 4.18, 1.99 + rng.range(0, 0.026)], 0.31);
  if (p.model === "full") box("stone", [6, 0.16, 4], [0, 6.42, 0]);
  return complete();
}
