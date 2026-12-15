import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/artifacts/memory-tree",
  "Arbre de Mémoire",
  "Memory tree",
  1.8,
  6.7,
  "Sept racines minérales, cinq couronnes contrarotatives et 180 fruits suspendus.",
  { read: "Lecture", sleep: "Repos" },
  "state",
  ["rotation"],
);
export function create(given = {}) {
  const { p, rng, complete, radial, rod, lathe, hoop, gem } = workshop(meta, given);
  lathe("wood", [
    [0.48, 0],
    [0.34, 1.3],
    [0.29, 3.1],
    [0.19, 6.2],
    [0, 6.2],
  ]);
  radial(7, (a, x, z) => rod("wood", [x * 0.24, 0.8, z * 0.24], [x * 1.66, 0.08, z * 1.66], 0.18, 0.04));
  for (let i = 0; i < 5; i++) {
    const y = 1.5 + i,
      r = 1.5 - 0.2 * i;
    hoop("wood", r, 0.17, 0.17, y, 0.1, i, 18);
    radial(6, (a, x, z) => rod("wood", [0, y - 0.46, 0], [x * r, y, z * r], 0.12, 0.16, i));
    radial(36, (a, x, z, j) => {
      const h = rng.range(0.17, 0.48),
        d = r - 0.09;
      rod("silver", [x * d, y, z * d], [x * d, y - h, z * d], 0.018, 0.29, i);
      gem(
        (36 * i + j) % 20 === 0 ? "wood" : p.state === "read" ? "cyan" : "silver",
        x * d,
        y - h - 0.075,
        z * d,
        0.057,
        0.27,
        i,
        0.16,
      );
    });
  }
  radial(8, (a, x, z) => rod("wood", [0, 5.75, 0], [x * 0.36, 6.46, z * 0.36], 0.067, 0.2));
  gem("cyan", 0, 6.49, 0, 0.18);
  hoop("cyan", 0.4, 0.09, 0.05, 0.3, 0, 5);
  return complete(6, (ms, t) => {
    for (let i = 0; i < 5; i++) ms[i].makeRotationY(((i % 2 ? -1 : 1) * t * Math.PI) / 20);
    ms[5].makeTranslation(0, t % 6, 0);
  });
}
