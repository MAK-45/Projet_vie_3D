import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/artifacts/alignment-circle",
  "Cercle d’alignement",
  "Alignment circle",
  2.06,
  0.18,
  "Carte céleste d’albâtre et six rayons lumineux autour d’un cabochon cyan.",
  { align: "Alignement", sleep: "Veille" },
  "state",
  ["glow"],
);
export function create(given = {}) {
  const { p, group, rng, box, complete, radial, drum, hoop, gem } = workshop(meta, given);
  drum("ivory", 2, 0.15, 0, 0.1, 255, 30);
  for (const r of [0.54, 1.21, 1.86]) hoop("ivory", r, 0.035, 0.011, 0.155, -0.41, 255, 24);
  radial(6, (a, x, z, i) => box("cyan", [0.05, 0.018, 1.96], [x, 0.16, z], 0, i, [0, a, 0]));
  radial(29, (a, x, z) => {
    const r = rng.range(0.24, 1.87);
    gem("ivory", r * x, 0.154, r * z, 0.041, -0.44, 255, 0.028);
  });
  gem("cyan", 0, 0.159, 0, 0.15, 0, 255, 0.069);
  let start = p.state === "sleep" ? Infinity : 0;
  group.userData.align = (t) => {
    start = t;
  };
  return complete(6, (ms, t) => {
    for (let i = 0; i < 6; i++) ms[i].makeTranslation(0, t - start > i * 0.5 ? 0 : -0.07, 0);
  });
}
