import { choiceParam, seedParam, variantsOf, numberParam } from "../../kit/variation.js";
import { instrument, brass } from "../../kit/study-instruments.js";
import { ring } from "../../kit/complex-parts.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
const params = {
  seed: seedParam("Varie la patine et les raccords du laiton."),
  model: choiceParam(
    "Forme",
    { measure: "Mesure", rail: "Rail", meridian: "Méridien", sound: "Acoustique", boundary: "Périmètre" },
    "Incrustations de laiton au sol, rail ou méridien. E1-02, E6-02, E9-04, E4 et ETU-15.",
  ),
  radius: numberParam("Rayon du périmètre", 2, 1, 6, "Seulement pour le périmètre.", { step: 0.25, unit: "m" }),
};
export const meta = {
  id: "buildings/structure/brass-floor-ring",
  name: "Cercle de mesure",
  nameEn: "Brass floor ring",
  category: "buildings",
  subcategory: "structure",
  version: 1,
  added: "2026-12-12",
  description: "Incrustations de laiton au sol, rail ou méridien. E1-02, E6-02, E9-04, E4 et ETU-15.",
  tags: [
    "cercle",
    "mesure",
    "laiton",
    "rail",
    "méridien",
    "périmètre",
    "brass",
    "ring",
    "railway",
    "meridian",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au centre de la base, face vers +z",
  footprint: { radius: 6.15, height: 0.16 },
  animated: [],
  params,
  variants: variantsOf("model", params.model),
};
export function create(given = {}) {
  const { p, group, rng, box, add, finish } = instrument(meta, given);
  const r = { measure: 1.2, rail: 3.5, meridian: 6, sound: 3, boundary: p.radius }[p.model],
    rail = p.model === "rail";
  const w = rail ? 0.1 : 0.0625,
    h = rail ? 0.1 : 0.014;
  for (const radius of p.model === "sound" ? [1, 2, 3] : [r]) {
    const phase = rng.range(0, 6.28);
    for (let i = 0; i < 4; i++) {
      const a = phase + (i * Math.PI) / 2;
      box(brass, [0.085, h + 0.006, w + 0.025], [radius * Math.sin(a), h / 2 + 0.003, radius * Math.cos(a)], -0.12, 255, [
        0,
        a,
        0,
      ]);
    }
    add(
      brass,
      ring({ radius: radius - w / 2, thickness: w, height: h, segments: Math.ceil(radius * 12) * 4 }),
      (x, y, z) => 0.16 + 0.14 * Math.sin(Math.atan2(z, x) * 5 + phase),
    );
  }
  const n = rail ? 24 : ["measure", "meridian"].includes(p.model) ? 36 : 0;
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n,
      l = rail ? 0.16 : i % 9 === 0 ? 0.27 : 0.115;
    const d = rail ? r - 0.105 : r - l / 2;
    box(
      brass,
      [rail ? 0.12 : 0.048, rail ? 0.15 : 0.018, l],
      [d * Math.sin(a), rail ? 0.075 : 0.009, d * Math.cos(a)],
      rng.range(0.1, 0.38),
      255,
      [0, a, 0],
    );
  }
  if (p.model === "meridian") {
    box(brass, [0.062, 0.015, 12], [0, 0.0075, 0], 0.25);
    for (const z of [-4, -2, 2, 4]) box(brass, [2 * Math.sqrt(36 - z * z), 0.016, 0.062], [0, 0.008, z], 0.18);
  }
  finish();
  group.userData.radius = r;
  return group;
}
