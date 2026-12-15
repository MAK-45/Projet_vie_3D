import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/winch",
  "Treuil mural",
  "Winch",
  0.6,
  0.94,
  "Tambour à spires serrées, rochet de bronze et manivelle excentrée.",
  { lift: "Levage", stop: "Arrêt" },
  "state",
  ["rotation"],
);
export function create(given = {}) {
  const { p, box, complete, rod, hoop, sides, wear, brass, dark } = workshop(meta, given);
  box("stone", [0.87, 0.9, 0.09], [0, 0.45, -0.25]);
  for (const s of sides) box(brass, [0.1, 0.42, 0.46], [s * 0.31, 0.42, 0]);
  for (let i = -9; i <= 9; i++)
    hoop(i % 2 ? brass : dark, 0.18, 0.08, 0.029, 0.47, 0.12, 255, 12, Math.PI / 2, 0, i * 0.029);
  rod(brass, [0, 0.47, 0.29], [0, 0.72, 0.29], 0.057, 0.18, 0);
  box(dark, [0.07, 0.07, 0.224 * wear], [0, 0.72, 0.38], 0.23, 0);
  return complete(1, ([m], t) => {
    const a = p.state === "lift" ? t : 0;
    m.makeRotationZ(a).setPosition(0.47 * Math.sin(a), 0.47 * (1 - Math.cos(a)), 0);
  });
}
