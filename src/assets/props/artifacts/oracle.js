import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/artifacts/oracle",
  "L’Oracle",
  "Oracle",
  1.55,
  13.72,
  "Neuf disques de jaspe, iris à huit lamelles et colonne de réponse.",
  { wake: "Éveil", sleep: "Sommeil", answer: "Réponse" },
  "state",
  ["rotation"],
);
export function create(given = {}) {
  const { p, group, rng, box, complete, radial, lathe, drum, hoop, gem, brass } = workshop(meta, given);
  drum("stone", 1.5, 0.5, 0, 0, 255, 24);
  drum("stone", 0.21, 5.25, 0);
  const radii = [1.5, 1.4, 1.3, 1.2, 1.05, 0.9, 0.75, 0.6, 0.5];
  radii.forEach((r, i) => {
    const h = 0.68 + 0.46 * i;
    drum("jasper", r, 0.25, h, 0, i, 24);
    hoop(brass, r + 0.01, 0.045, 0.045, h + 0.045, 0.22, i);
    radial(16, (a, x, z) =>
      box("cyan", [rng.range(0.035, 0.124), 0.059, 0.024], [x * r, h + 0.16, z * r], 0, i, [0, a, 0]),
    );
    if (i === 4) for (let j = -1; j < 2; j++) box(brass, [0.04, 0.28, 0.05], [j * 0.11, h + 0.13, r], 0.23, i);
  });
  drum(brass, 0.35, 0.25, 4.87, 0.29);
  lathe(
    "stone",
    Array.from({ length: 9 }, (_, i) => [0.46 * Math.sin((i * Math.PI) / 8), -0.46 * Math.cos((i * Math.PI) / 8)]),
    [0, 5.54, 0],
    -0.38,
  );
  gem("cyan", 0, 5.54, 0.46, 0.162, 0, 9);
  radial(8, (a, x, y) => box("jasper", [0.15, 0.22, 0.085], [x * 0.28, 5.54 + y * 0.28, 0.36], 0.17, 255, [0, 0, -a]));
  drum("cyan", 0.068, 7.8, 5.92, 0, 10);
  let start = p.state === "sleep" ? Infinity : p.state === "answer" ? -10 : 0;
  group.userData.awaken = (t) => {
    start = t;
  };
  let lights;
  const tower = complete(11, (ms, t) => {
    const u = t - start;
    for (let i = 0; i < 9; i++) ms[i].makeRotationY(Math.max(0, u - i * 0.45) * (i % 2 ? -1 : 1) * (0.16 + 0.05 * i));
    lights.visible = u > 0;
    ms[9].makeTranslation(0, 0, u > 4 ? 0 : -0.4);
    const k = Math.max(0, Math.min(1, u - 5));
    ms[10].makeScale(k, k, k).setPosition(0, 5.92 * (1 - k), 0);
  });
  lights = tower.getObjectByName("cyan");
  return tower;
}
