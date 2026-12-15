import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "furniture/lighting/brazier",
  "Vasque-brûleur",
  "Brazier",
  0.32,
  1.75,
  "Coupe à trois pieds et langues de flamme d’ambre vacillantes.",
  { lit: "Allumée", off: "Éteinte" },
  "state",
  ["rotation"],
);
export function create(given = {}) {
  const { p, rng, complete, radial, rod, lathe, hoop, gem, brass, dark } = workshop(meta, given);
  radial(3, (a, x, z) => rod(brass, [x * 0.26, 0.02, z * 0.26], [x * 0.086, 1.15, z * 0.086], 0.065));
  hoop(brass, 0.18, 0.04, 0.05, 0.63, 0.24);
  lathe(
    brass,
    [
      [0.09, 1.05],
      [0.25, 1.29],
      [0.26, 1.35],
      [0.2, 1.35],
      [0, 1.14],
    ],
    undefined,
    0.21,
  );
  radial(7, (a, x, z, i) =>
    gem(
      p.state === "lit" ? "amber" : dark,
      0.125 * x,
      p.state === "lit" ? 1.39 : 1.28,
      0.125 * z,
      0.072,
      0.16,
      0,
      rng.range(0.15, 0.55),
    ),
  );
  return complete(1, ([m], t) => m.makeTranslation(0, p.state === "lit" ? 0.05 * Math.sin(t * 8) : 0, 0));
}
