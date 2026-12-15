import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/artifacts/coordinate-stele",
  "Stèle de coordonnées",
  "Coordinate stele",
  0.45,
  1.61,
  "Albâtre et cylindre à huit signes stellaires, index de lecture lumineux.",
  { align: "Alignement", sleep: "Veille" },
  "state",
  ["rotation"],
);
export function create(given = {}) {
  const { p, group, rng, box, complete, radial, drum, gem, tau } = workshop(meta, given);
  box("ivory", [0.5, 1.6, 0.41], [0, 0.8, -0.04], 0.12);
  drum("ivory", 0.156, 0.8, 0.58, -0.38, 0, 8);
  radial(8, (a, x, z, i) => {
    for (let j = 0; j < 3; j++)
      gem("ivory", x * 0.16, 0.79 + j * 0.15 + rng.range(-0.055, 0.055), z * 0.16, 0.036, 0.36, 0);
  });
  gem("amber", 0, 1.46, 0.181, 0.074, 0, 1);
  let start = p.state === "sleep" ? Infinity : 0;
  group.userData.align = (t) => {
    start = t;
  };
  return complete(2, ([m, light], t) => {
    const a = (Math.min(1, Math.max(0, t - start)) * (8 + (p.seed % 8)) * tau) / 8;
    m.makeRotationY(a).setPosition(0, 0, 0.184);
    light.makeTranslation(0, 0, t >= start + 1 ? 0 : -0.14);
  });
}
