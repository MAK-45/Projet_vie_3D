import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "buildings/structure/energy-pit",
  "Fosse du Cœur",
  "Energy pit",
  3.28,
  4.0,
  "Puits profond à grille de fond, seize montants de protection et évents lumineux.",
  { hot: "Sous tension", cold: "Repos" },
  "state",
  ["steam"],
);
export function create(given = {}) {
  const { p, rng, box, complete, radial, drum, hoop, gem, brass } = workshop(meta, given);
  hoop("stone", 3.13, 0.14, 3, 1.5, -0.17, 255, 32);
  drum("stone", 3, 0.12, 0, -0.52, 255, 32);
  for (let i = -9; i <= 9; i++) {
    const l = 2 * Math.sqrt(9 - i * i * 0.09);
    box(brass, [l, 0.05, 0.056], [0, 0.18, i * 0.3]);
    box(brass, [0.056, 0.05, l], [i * 0.3, 0.18, 0]);
  }
  radial(16, (a, x, z) => {
    box(brass, [0.08, 1.06, 0.08], [x * 3.18, 3.52, z * 3.18]);
    gem(p.state === "hot" ? "cyan" : brass, x * 2.35, 0.24, z * 2.35, rng.range(0.06, 0.14));
  });
  for (const y of [3, 3.49, 3.97]) hoop(brass, 3.23, 0.1, 0.074, y, 0.19, 255, 16);
  if (p.state === "cold") return complete();
  // Bouffées en pixels discontinus, quatre évents par phase.
  radial(16, (a, x, z, i) => {
    for (let j = 0; j < 4; j++)
      box(
        "cyan",
        [0.045, 0.04, 0.055],
        [x * 2.35 + rng.range(-0.16, 0.16), 0.32 + j * 0.108, z * 2.35 + rng.range(-0.16, 0.16)],
        0,
        i % 4,
      );
  });
  return complete(4, (ms, t) => {
    for (let i = 0; i < 4; i++) {
      const phase = (t * 0.36 + i * 0.25) % 1;
      const k = 1 - phase ** 5;
      ms[i].makeScale(k, k, k).setPosition(0.08 * Math.sin(t + i), phase * 3.4, 0);
    }
  });
}
