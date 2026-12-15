import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/zenith-telescope",
  "Lunette zénithale",
  "Zenith telescope",
  0.62,
  3.64,
  "Tube vertical à contrepoids ou théodolite à deux cercles gradués.",
  { zenith: "Lunette", theodolite: "Théodolite" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, rng, box, complete, radial, rod, drum, hoop, brass } = workshop(meta, given);
  if (p.model === "zenith") {
    drum("stone", 0.22, 1.2, 0);
    drum(brass, 0.15, 2.4, 1.2, 0.12);
    for (const y of [1.22, 1.68, 3.32, 3.53]) hoop(brass, 0.18, 0.045, 0.086, y, 0.32);
    drum("cyan", 0.13, 0.02, 3.6);
    rod(brass, [-0.44, 1.48, 0], [0.45, 1.48, 0], 0.067);
    drum("stone", 0.136, 0.32, 1.31, -0.13, 255, 12, -0.43);
  } else {
    radial(3, (a, x, z) => rod("stone", [0.46 * x, 0, 0.46 * z], [0, 1.18, 0], 0.08));
    hoop(brass, 0.3, 0.05, 0.07, 1.19);
    hoop(brass, 0.25, 0.045, 0.06, 1.46, 0.21, 255, 24, Math.PI / 2);
    rod(brass, [0, 1.47, -0.4], [0, 1.47, 0.4], 0.132, 0.16);
  }
  radial(24, (a, x, z) => {
    const r = p.model === "zenith" ? 0.18 : 0.3;
    box("stone", [0.016, rng.range(0.023, 0.055), 0.016], [r * x, 1.21, r * z]);
  });
  return complete();
}
