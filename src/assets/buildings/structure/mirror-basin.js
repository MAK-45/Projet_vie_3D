import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "buildings/structure/mirror-basin",
  "Bassin-miroir",
  "Mirror basin",
  3.0,
  0.4,
  "Margelle de basalte et miroir noir ponctué des orbites du dôme.",
  { sky: "Reflet", dry: "Asséché" },
  "model",
  ["rotation"],
);
export function create(given = {}) {
  const { p, rng, box, complete, radial, drum, hoop, gem, tau, brass } = workshop(meta, given);
  hoop("stone", 3, 0.3, 0.4, 0.2, 0.13, 255, 40);
  drum("stone", 2.71, 0.31, 0, -0.63, 255, 40);
  hoop(brass, 2.77, 0.035, 0.02, 0.4, 0.22, 255, 40);
  if (p.model === "sky") {
    for (let i = 0; i < 4; i++) {
      hoop("silver", 1 + i * 0.49, 0.025, 0.008, 0.319, -0.24, i, 32);
      gem("silver", 1 + i * 0.49, 0.322, 0, 0.088, 0.1, i, 0.03);
    }
    gem(brass, 0, 0.327, 0, 0.25, 0.3, 255, 0.04);
  }
  radial(29, (a, x, z) => {
    const r = rng.range(0.2, 2.65);
    box("silver", [0.025, 0.007, 0.025], [x * r, 0.313, z * r]);
  });
  return complete(4, (ms, t) => {
    for (let i = 0; i < 4; i++) ms[i].makeRotationY(((3 - 0.8 * i) * t * tau) / 60);
  });
}
