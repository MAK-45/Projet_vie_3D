import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/artifacts/dome-orrery",
  "Orrery du Dôme",
  "Dome orrery",
  5.16,
  3.95,
  "Sept astres sur quatre orbites inclinées, graduées d’or autour d’un soleil d’ambre.",
  { orbit: "En orbite", still: "Immobile" },
  "state",
  ["rotation"],
);
export function create(given = {}) {
  const { p, rng, box, complete, radial, rod, lathe, hoop, tau, brass } = workshop(meta, given);
  const y = 1.94;
  lathe(
    "amber",
    Array.from({ length: 9 }, (_, i) => [0.5 * Math.sin((i * Math.PI) / 8), -0.5 * Math.cos((i * Math.PI) / 8)]),
    [0, y, 0],
    0,
    255,
    12,
  );
  for (let i = 0; i < 4; i++) {
    const r = i + 2,
      b = ([0, 10, 15, 20][i] * Math.PI) / 180;
    hoop("silver", r, 0.14, 0.2, y, -0.13, i, 40, b);
    radial(36, (a, x, z) =>
      box(
        brass,
        [0.045, rng.range(0.185, 0.25), 0.15],
        [x * (r - 0.06), y - z * (r - 0.06) * Math.sin(b), z * (r - 0.06) * Math.cos(b)],
        0.35,
        i,
        [b, a, 0],
      ),
    );
    for (let j = 0; j < (i === 3 ? 1 : 2); j++) {
      const a = i * 1.7 + j * Math.PI,
        x = Math.sin(a),
        z = Math.cos(a),
        point = (d) => [x * d, y - z * d * Math.sin(b), z * d * Math.cos(b)];
      rod("silver", point(r), point(r - 0.52), 0.057, 0.24, i);
      const radius = 0.21 + 0.05 * i + 0.04 * j;
      lathe(
        ["jade", "jasper", "silver"][(i + j) % 3],
        Array.from({ length: 7 }, (_, k) => [
          radius * Math.sin((k * Math.PI) / 6),
          -radius * Math.cos((k * Math.PI) / 6),
        ]),
        point(r - 0.52),
        j ? 0.25 : -0.08,
        i,
        10,
      );
    }
  }
  return complete(4, (ms, t) => {
    for (let i = 0; i < 4; i++) ms[i].makeRotationY(p.state === "orbit" ? ((3 - 0.8 * i) * t * tau) / 60 : 0);
  });
}
