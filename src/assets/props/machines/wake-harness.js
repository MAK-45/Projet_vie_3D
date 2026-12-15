import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/wake-harness",
  "Harnais d’éveil",
  "Wake harness",
  0.58,
  3.65,
  "Bretelles en cuir à boucles carrées, chaîne alternée et palan double.",
  { taut: "Tendu", loose: "Détendu" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, rng, box, complete, rod, hoop, sides, brass } = workshop(meta, given);
  for (const s of sides) {
    const x = p.model === "taut" ? 0.34 : 0.46;
    rod("wood", [s * x, 0.08, 0], [s * 0.14, 0.81, 0], 0.08);
    box(brass, [0.13, 0.09, 0.1], [(s * (x + 0.14)) / 2, 0.445, 0], 0.3);
    rod("wood", [s * x, 0.08, 0], [s * 0.27, 0.02, 0.18], 0.08);
  }
  box(brass, [0.44, 0.09, 0.1], [0, 0.8, 0]);
  for (let i = 0; i < 33; i++)
    hoop(
      brass,
      rng.range(0.056, 0.067),
      0.015,
      0.025,
      0.885 + 0.083 * i,
      rng.range(-0.1, 0.2),
      255,
      8,
      i % 2 ? Math.PI / 2 : 0,
    );
  return complete();
}
