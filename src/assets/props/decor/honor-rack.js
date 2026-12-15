import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/decor/honor-rack",
  "Support d’honneur",
  "Honor rack",
  0.27,
  0.6,
  "Plaque d’inventaire à quatre entailles et deux crochets de bronze.",
  { stone: "Pierre", wood: "Noyer" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, rng, box, complete, sides, brass } = workshop(meta, given);
  box(p.model, [0.4, 0.6, 0.07], [0, 0.3, 0]);
  for (const s of sides) {
    box(brass, [0.04, 0.045, 0.15], [s * 0.105, 0.43, 0.075]);
    box(brass, [0.04, 0.08, 0.04], [s * 0.105, 0.46, 0.14], 0.25);
  }
  box(brass, [0.26, 0.105, 0.03], [0, 0.09, 0.05], 0.22);
  for (let i = 0; i < 4; i++)
    box(p.model, [0.015, rng.range(0.04, 0.08), 0.012], [(i - 1.5) * 0.045, 0.09, 0.068], -0.5);
  return complete();
}
