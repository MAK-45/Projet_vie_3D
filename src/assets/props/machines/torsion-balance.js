import { choiceParam, seedParam, variantsOf } from "../../kit/variation.js";
import * as THREE from "three";
import { animate, instrument, brass, dark } from "../../kit/study-instruments.js";
import { buildBlock } from "../../kit/geometry.js";
import { GLASSES } from "../../kit/palettes.js";
import { createToonMaterial } from "../../../engine/toon-material.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
const params = {
  seed: seedParam("Phase du miroir et patine."),
  model: choiceParam(
    "Forme",
    { swing: "Oscillation", fixed: "Au repos" },
    "Miroir suspendu à un fil dans un boîtier de verre, sur socle gradué. E1-05.",
  ),
};
export const meta = {
  id: "props/machines/torsion-balance",
  name: "Balance de torsion",
  nameEn: "Torsion balance",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Miroir suspendu à un fil dans un boîtier de verre, sur socle gradué. E1-05.",
  tags: [
    "balance",
    "torsion",
    "miroir",
    "verre",
    "mirror",
    "scale",
    "glass",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.35, height: 0.8 },
  animated: ["mirror"],
  params,
  variants: variantsOf("model", params.model),
};
export function create(given = {}) {
  const { group, p, rng, box, finish } = instrument(meta, given);
  const phase = rng.range(0, 6.28);
  box(dark, [0.5, 0.1, 0.3], [0, 0.05, 0]);
  box(brass, [0.49, 0.045, 0.29], [0, 0.7775, 0], 0.22);
  for (const x of [-0.21, 0.21])
    for (const z of [-0.11, 0.11]) {
      box(brass, [0.034, 0.67, 0.034], [x, 0.43, z], rng.range(-0.1, 0.24));
      box(dark, [0.06, rng.range(0.055, 0.15), 0.06], [x, 0.126, z]);
    }
  box(brass, [0.44, 0.115, 0.045], [0, 0.18, 0.107], 0.32);
  for (let i = -5; i <= 5; i++) box(dark, [0.013, i % 5 ? 0.046 : 0.088, 0.012], [i * 0.038, 0.18, 0.132], -0.4);
  box(brass, [0.012, 0.29, 0.012], [0, 0.62, 0], 0.42);
  box(dark, [0.17, 0.19, 0.04], [0, 0.39, 0], 0, 0);
  box(brass, [0.14, 0.16, 0.018], [0, 0.39, 0.025], 0.65, 0);
  box(dark, [0.014, 0.14, 0.012], [0, 0.27, 0.02], 0, 0);
  const apply = finish(1);
  const glass = buildBlock([0.446, 0.65, 0.23], [0, 0.43, 0]);
  glass.setAttribute("aCover", new THREE.BufferAttribute(new Float32Array(24).fill(0.24), 1));
  group.add(
    new THREE.Mesh(
      glass,
      createToonMaterial({ ramp: GLASSES.clear.ramp, steps: [0.25, 0.5, 0.75], dither: true, outline: false, id: 38 }),
    ),
  );
  animate(group, (t) => {
    if (p.model === "swing") apply(([m]) => m.makeRotationY(Math.sin(t * 2 + phase) * 1.12));
  });
  return group;
}
