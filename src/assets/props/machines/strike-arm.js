import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/strike-arm",
  "Bras de frappe",
  "Strike arm",
  1.0,
  2.4,
  "Portique riveté, balancier à contrepoids et pince articulée.",
  { running: "Frappe", rest: "Arrêt" },
  "state",
  ["rotation"],
);
export function create(given = {}) {
  const { p, rng, box, complete, sides, brass, dark } = workshop(meta, given);
  for (const s of sides) {
    box(dark, [0.18, 2.4, 0.2], [s * 0.7, 1.2, 0]);
    box(brass, [0.35, 0.17, 1], [s * 0.7, 0.09, 0]);
    for (let i = 0; i < 8; i++)
      box(brass, [0.08, 0.08, 0.04], [s * 0.7, rng.range(0.25, 0.34) + i * 0.26, 0.11], rng.range(-0.2, 0.35));
  }
  box(brass, [1.6, 0.18, 0.2], [0, 2.29, 0]);
  box(brass, [1.4, 0.095, 0.1], [0, 1.65, 0], 0.25);
  box(brass, [0.16, 0.14, 1.38], [0, 1.65, 0.18], 0.05, 0);
  box(dark, [0.43, 0.46, 0.32], [0, 1.65, -0.42], -0.16, 0);
  for (const s of sides) box(brass, [0.07, 0.42, 0.13], [s * 0.08, 1.49, 0.78], 0.22, 0);
  return complete(1, ([m], t) => {
    const a = p.state === "running" ? 0.34 * Math.cos(t * Math.PI) : 0;
    m.makeRotationX(a).setPosition(0, 1.65 * (1 - Math.cos(a)), -1.65 * Math.sin(a));
  });
}
