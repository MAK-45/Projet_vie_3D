import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/sand-table",
  "Bac de sable vibrant",
  "Sand table",
  1.42,
  0.31,
  "Sable noir en caisse de bois, lignes nodales de Chladni à chaque impact.",
  { wave: "Ondes", rest: "Sable" },
  "state",
  ["glow"],
);
export function create(given = {}) {
  const { p, rng, box, complete, sides, tau } = workshop(meta, given);
  box("stone", [2, 0.17, 2], [0, 0.2, 0], -0.38);
  for (const s of sides) {
    box("wood", [2, 0.19, 0.075], [0, 0.215, s * 0.96]);
    box("wood", [0.075, 0.19, 2], [s * 0.96, 0.215, 0]);
    for (const v of sides) box("wood", [0.16, 0.14, 0.16], [s * 0.86, 0.07, v * 0.86]);
  }
  for (let i = 0; i < 180; i++) {
    const a = rng.range(0, tau),
      r = p.state === "wave" ? 0.65 + 0.21 * Math.cos(4 * a) + rng.range(-0.035, 0.035) : rng.range(0.1, 0.88);
    box("ivory", [0.035, 0.018, 0.035], [r * Math.cos(a), 0.292, r * Math.sin(a)], 0, 0);
  }
  return complete(1, ([m], t) => m.makeTranslation(0, p.state === "wave" ? -0.035 * Math.min(1, t % 2) : 0, 0));
}
