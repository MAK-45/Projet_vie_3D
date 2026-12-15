import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/artifacts/the-heart",
  "Le Cœur",
  "The heart",
  2.65,
  5.25,
  "Sphère de cristal dans une cage méridienne et trois gyroscopes d’obsidienne filigranés.",
  { stable: "Stable", overload: "Surcharge", off: "Arrêt" },
  "state",
  ["rotation"],
);
export function create(given = {}) {
  const { p, rng, complete, radial, rod, lathe, hoop, gem, tau, brass } = workshop(meta, given);
  const core = p.state === "off" ? "stone" : p.state === "stable" ? "cyan" : "alarm";
  const y = 2.6,
    rpm = [1, -1.7, 2.5];
  lathe(
    core,
    Array.from({ length: 11 }, (_, i) => [0.6 * Math.sin((i * Math.PI) / 10), -0.6 * Math.cos((i * Math.PI) / 10)]),
    [0, y, 0],
    0,
    255,
    16,
  );
  radial(12, (a, x, z, i) => {
    for (let j = 0; j < 10; j++) {
      const point = (k) => {
        const b = (Math.PI * k) / 10;
        return [1.2 * x * Math.sin(b), y + 1.2 * Math.cos(b), 1.2 * z * Math.sin(b)];
      };
      rod("stone", point(j), point(j + 1), 0.052);
    }
    gem(brass, 1.2 * x, y, 1.2 * z, rng.range(0.08, 0.13), 0.35);
    if (i % 3 === 0) {
      rod(core, [0.48 * x, y, 0.48 * z], [0.85 * x, y + 0.23, 0.85 * z], 0.038, 0, 3);
      rod(core, [0.85 * x, y + 0.23, 0.85 * z], [1.2 * x, y, 1.2 * z], 0.04, 0, 3);
    }
  });
  for (const h of [-0.6, 0, 0.6]) hoop("stone", Math.sqrt(1.44 - h * h), 0.06, 0.063, y + h);
  for (let i = 0; i < 3; i++) {
    const r = 1.8 + i * 0.4,
      a = ((i - 1) * Math.PI) / 3;
    hoop("stone", r, 0.18, 0.18, y, -0.19, i, 40, a);
    hoop(brass, r + 0.01, 0.03, 0.044, y, 0.34, i, 40, a);
    radial(4, (_, x, z) =>
      gem(brass, (r - 0.12) * x, y + (r - 0.12) * z * Math.sin(a), (r - 0.12) * z * Math.cos(a), 0.14, 0.28, i),
    );
  }
  return complete(4, (ms, t) => {
    const speed = p.state === "off" ? 0 : p.state === "stable" ? 1 : 2;
    for (let i = 0; i < 3; i++) ms[i].makeRotationY(((speed * t * tau) / 60) * rpm[i]);
    ms[3].makeRotationY(Math.floor(t * 5) * speed);
  });
}
