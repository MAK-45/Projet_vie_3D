import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "buildings/structure/trial-dais",
  "Socle d’essai",
  "Trial dais",
  3.72,
  0.9,
  "Degrés de basalte ceinturés de bronze, balises gravées ou cales de l’arche.",
  { tree: "Octogone", oracle: "Tribune", gate: "Embase" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, rng, box, complete, radial, drum, hoop, sides, wear, brass } = workshop(meta, given);
  if (p.model === "gate") {
    box("stone", [7, 0.9, 2.4], [0, 0.45, 0]);
    for (const s of sides)
      for (const v of sides) box(brass, [0.32 * wear, 0.91, 2.42], [s * (2.5 + 0.6 * v), 0.455, 0], 0.12);
  } else {
    const tree = p.model === "tree",
      r = tree ? 1.7 : 3,
      n = tree ? 8 : 32;
    for (let i = 0; i < (tree ? 2 : 3); i++) {
      const h = tree ? 0.25 : 0.2,
        R = r - i * 0.23;
      drum("stone", R, h, h * i, 0, 255, n);
      hoop(brass, R + 0.012, 0.05, 0.04, h * (i + 1) - 0.04, 0.22, 255, n);
    }
    radial(n, (a, x, z) =>
      box(
        "amber",
        [0.05, 0.012, rng.range(0.06, 0.17)],
        [x * (r - 0.18), tree ? 0.252 : 0.203, z * (r - 0.18)],
        0,
        255,
        [0, a, 0],
      ),
    );
  }
  return complete();
}
