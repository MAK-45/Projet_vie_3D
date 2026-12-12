import { choiceParam, seedParam, variantsOf } from "../../kit/variation.js";
import { relic } from "../../kit/study-relic.js";
import { brass, animate } from "../../kit/study-instruments.js";
import { ring, beam } from "../../kit/complex-parts.js";
import { buildLathe } from "../../kit/geometry.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
const params = {
  seed: seedParam("Éclats de sel et usure de la céramique."),
  model: choiceParam(
    "Forme",
    { free: "Libre", study: "Avec électrodes" },
    "Disque d’ivoire et de sel, anneau d’or à 24 encoches et opale pulsante. E1-A1.",
  ),
};
export const meta = {
  id: "props/artifacts/key-disc",
  name: "Clef-Disque",
  nameEn: "Disc key",
  category: "props",
  subcategory: "artifacts",
  version: 1,
  added: "2026-12-12",
  description: "Disque d’ivoire et de sel, anneau d’or à 24 encoches et opale pulsante. E1-A1.",
  tags: [
    "clef",
    "disque",
    "opale",
    "ivoire",
    "artefact",
    "key",
    "disc",
    "opal",
    "relic",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.24, height: 0.065 },
  animated: ["rotation"],
  params,
  variants: variantsOf("model", params.model),
};
export function create(given = {}) {
  const { group, add, box, rng, assemble } = relic(meta, given, 1);
  add(brass, ring({ radius: 0.109, thickness: 0.031, height: 0.04, segments: 24 }), 0.26);
  add(brass, ring({ radius: 0.079, thickness: 0.031, height: 0.041, segments: 24 }), -0.05, 0);
  add(brass, ring({ radius: 0.021, thickness: 0.059, height: 0.04, segments: 12 }), 0.27);
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    box(brass, [0.008, 0.004, 0.018], [0.095 * Math.sin(a), 0.042, 0.095 * Math.cos(a)], -0.48, 0, [0, a, 0]);
  }
  for (let i = 0; i < 5; i++) {
    const a = rng.range(0, 6.28);
    box(
      brass,
      [rng.range(0.004, 0.012), 0.003, 0.009],
      [0.123 * Math.sin(a), 0.041, 0.123 * Math.cos(a)],
      rng.pick([-0.25, 0.46]),
    );
  }
  box(brass, [0.018, 0.004, 0.018], [0, 0.042, 0.13], -0.65, 255, [0, 0.785, 0]);
  function spiral(i) {
    const a = (i * Math.PI) / 5,
      r = 0.027 + 0.00165 * i;
    return [r * Math.cos(a), 0.041, r * Math.sin(a)];
  }
  for (let i = 0; i < 30; i++) add(brass, beam(spiral(i), spiral(i + 1), 0.004), -0.32);
  for (let i = 0; i < 6; i++)
    box(brass, [0.009, 0.014, 0.013], [0.025 * Math.cos((i * Math.PI) / 3), 0.043, 0.025 * Math.sin((i * Math.PI) / 3)], 0.02);
  add(
    "cyan",
    buildLathe(
      [
        [0, 0],
        [0.025, 0.028],
        [0.024, 0.047],
        [0.012, 0.059],
        [0, 0.059],
      ],
      { segments: 8 },
    ),
  );
  const apply = assemble(),
    core = group.getObjectByName("cyan");
  animate(group, (t) => {
    apply(([m]) => m.makeRotationY((t * Math.PI) / 15));
    const pulse = 0.8 + 0.2 * Math.sin(Math.PI * t);
    for (const color of core.material.uniforms.uRamp.value) color.set(0.38 * pulse, 0.91 * pulse, pulse);
  });
  return group;
}
