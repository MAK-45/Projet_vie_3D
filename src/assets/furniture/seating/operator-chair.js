import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "furniture/seating/operator-chair",
  "Siège d’opérateur",
  "Operator chair",
  0.43,
  0.95,
  "Fauteuil de cuir sur pivot à quatre patins et dossier riveté.",
  { wood: "Cuir brun", stone: "Cuir noir" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, box, complete, radial, rod, drum, gem, sides, wear, brass } = workshop(meta, given);
  drum(brass, 0.073, 0.42, 0);
  radial(4, (a, x, z) => rod(brass, [0, 0.12, 0], [x * 0.33, 0.025, z * 0.33], 0.055));
  box(p.model, [0.55, 0.105, 0.55], [0, 0.444, 0]);
  box(p.model, [0.52, 0.38, 0.09], [0, 0.75, -0.24], 0.1, 255, [-0.14, 0, 0]);
  for (const s of sides) {
    box(brass, [0.046, 0.6, 0.046], [s * 0.21, 0.64, -0.29]);
    for (let i = 0; i < 4; i++) gem(brass, s * 0.21, 0.61 * wear + i * 0.094, -0.18, 0.021 * wear, 0.28);
  }
  return complete();
}
