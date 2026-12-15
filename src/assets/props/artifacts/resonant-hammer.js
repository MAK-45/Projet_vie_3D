import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/artifacts/resonant-hammer",
  "Marteau Résonant",
  "Resonant hammer",
  0.19,
  0.55,
  "Fer météoritique quadrillé, manche en os, bagues de jade et pommeau de cristal.",
  { rest: "Repos", impact: "Résonance" },
  "state",
  [],
);
export function create(given = {}) {
  const { p, rng, box, complete, rod, drum, gem, sides } = workshop(meta, given);
  box("silver", [0.18, 0.14, 0.12], [0, 0.48, 0], -0.38);
  box("silver", [0.018, 0.14, 0.12], [-0.09, 0.48, 0], 0.26);
  gem("silver", 0.116, 0.48, 0, 0.066, -0.15);
  for (let i = 0; i < 3; i++) {
    drum("silver", 0.026, 0.119, 0.055 + i * 0.12, 0.47, 255, 8);
    drum("jade", 0.034, 0.026, 0.047 + i * 0.12, 0.15, 255, 8);
    box(p.state === "impact" ? "cyan" : "jade", [0.014, 0.145, 0.125], [(i - 1) * 0.056, 0.48, 0]);
    for (const s of sides)
      rod("silver", [(i - 1) * 0.05 - 0.025, 0.43, s * 0.062], [(i - 1) * 0.05 + 0.025, 0.53, s * 0.062], 0.005, 0.34);
  }
  gem("cyan", 0, 0.04, 0, 0.039);
  const x = rng.range(0.06, 0.14),
    z = rng.range(0.01, 0.08);
  rod("silver", [0, 0.064, 0], [x, 0.006, z], 0.008, -0.25);
  rod("silver", [x, 0.006, z], [0.025, 0.15, 0.02], 0.008, -0.25);
  return complete();
}
