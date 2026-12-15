import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/extractor-fan",
  "Ventilateur extracteur",
  "Extractor fan",
  1.04,
  2.0,
  "Six pales profilées sous grille concentrique et moyeu à bobines.",
  { running: "Extraction", off: "Arrêt" },
  "state",
  ["rotation"],
);
export function create(given = {}) {
  const { p, box, complete, radial, rod, hoop, gem, wear, brass } = workshop(meta, given);
  for (const r of [0.36, 0.61, 0.8, 1])
    hoop(brass, r, r === 1 ? 0.1 : 0.027, r === 1 ? 0.46 : 0.03, 1, 0.12, 255, 24, Math.PI / 2, 0, r === 1 ? 0 : 0.22);
  radial(6, (a, x, y) => {
    rod(brass, [0, 1, 0.238], [x, 1 + y, 0.238], 0.036);
    box("stone", [0.27, 0.74, 0.075], [x * 0.5, 1 + y * 0.5, 0], 0.18, 0, [0, 0.32, -a]);
  });
  gem(brass, 0, 1, 0, 0.24 * wear, 0.27);
  return complete(1, ([m], t) => {
    const a = p.state === "running" ? t * 2 : 0;
    m.makeRotationZ(a).setPosition(Math.sin(a), 1 - Math.cos(a), 0);
  });
}
