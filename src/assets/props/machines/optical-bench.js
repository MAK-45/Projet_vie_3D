import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/optical-bench",
  "Banc d’optique",
  "Optical bench",
  2.55,
  1.32,
  "Deux rails gradués en V, montures ajourées et platine à trois griffes.",
  { study: "Monté", bare: "Rails nus" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, box, complete, radial, rod, drum, hoop, sides, wear, brass, dark } = workshop(meta, given);
  for (const s of sides) {
    box(brass, [0.09, 0.12, 5], [s * 0.105, 0.94, 0], 0.18, 255, [0, 0, s * 0.35]);
    for (const z of [-2, 2]) {
      box(dark, [0.105, 0.94, 0.13], [s * 0.14, 0.47, z * wear]);
      box(brass, [0.2, 0.09, 0.26], [s * 0.14, 0.05, z], 0.18);
    }
  }
  for (let i = 0; i < 99; i++) box(dark, [i % 5 ? 0.038 : 0.09, 0.013, 0.018 * wear], [0.113, 1.011, i * 0.05 - 2.45]);
  if (p.model === "study") {
    for (const [i, z] of [-2, -1.45, -0.76, 0.75, 1.4, 2].entries()) {
      box(dark, [0.28, 0.05, 0.12], [0, 1.03, z]);
      box(brass, [0.05, 0.14, 0.05], [0, 1.11, z]);
      hoop(brass, 0.117, i % 2 ? 0.055 : 0.023, 0.048, 1.2, 0.18, 255, 12, Math.PI / 2, 0, z);
      if (i % 2) box(dark, [0.015, 0.14, 0.02], [0, 1.2, z]);
    }
    drum(brass, 0.13, 0.08, 1.02, 0.22);
    radial(3, (a, x, z) => rod(brass, [x * 0.1, 1.1, z * 0.1], [x * 0.06, 1.23, z * 0.06], 0.025));
  }
  return complete();
}
