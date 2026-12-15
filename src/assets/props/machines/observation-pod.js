import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/observation-pod",
  "Nacelle d’observation",
  "Observation pod",
  0.8,
  4.5,
  "Nacelle à tablette sur galets ou berceau suspendu par quatre câbles.",
  { rail: "Sur rail", hanging: "Suspendue" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, box, complete, rod, hoop, sides, wear, brass, dark } = workshop(meta, given);
  const hanging = p.model === "hanging";
  box("wood", [1.1, 0.1, 0.9], [0, 0.15, 0]);
  for (const s of sides) {
    for (const v of sides) {
      box(brass, [0.05, 1.15, 0.05], [s * 0.5, 0.71, v * 0.41]);
      if (hanging) box(dark, [0.028, 3.3, 0.028], [s * 0.5, 2.85, v * 0.41]);
      else hoop(dark, 0.09, 0.055, 0.045, 0.09, 0.1, 255, 10, Math.PI / 2, s * 0.47, v * 0.39);
    }
    box(brass, [1.06, 0.05, 0.05], [0, 1.25, s * 0.41], 0.17);
  }
  box("wood", [0.54, 0.12, 0.43], [0, 0.52, -0.18], 0.22);
  box(brass, [0.86, 0.055, 0.25 * wear], [0, 0.92, 0.35], 0.25);
  rod(brass, [0.43, 0.92, 0.35], [0.5, 1.2, 0.5], 0.04);
  return complete();
}
