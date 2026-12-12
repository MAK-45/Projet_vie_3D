import { choiceParam, seedParam, variantsOf } from "../../kit/variation.js";
import { relic } from "../../kit/study-relic.js";
import { brass } from "../../kit/study-instruments.js";
import { ring, beam } from "../../kit/complex-parts.js";
import { buildPrism } from "../../kit/geometry.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
const params = {
  seed: seedParam("Éclats de mica et argent terni."),
  model: choiceParam(
    "Forme",
    { free: "Libre", study: "Avec électrodes", reader: "Dans le lecteur" },
    "Ardoise à plan filigrané, tranche cyan et anneau rabattable. E2-A1.",
  ),
};
export const meta = {
  id: "props/artifacts/master-cassette",
  name: "Cassette-Maître",
  nameEn: "Master cassette",
  category: "props",
  subcategory: "artifacts",
  version: 1,
  added: "2026-12-12",
  description: "Ardoise à plan filigrané, tranche cyan et anneau rabattable. E2-A1.",
  tags: [
    "cassette",
    "ardoise",
    "argent",
    "plan",
    "artefact",
    "slate",
    "filigree",
    "cassette master",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.23, height: 0.09 },
  animated: ["handle"],
  params,
  variants: variantsOf("model", params.model),
};
export function create(given = {}) {
  const { group, p, add, box, rng, assemble } = relic(meta, given, 2);
  add(
    brass,
    buildPrism(
      [
        [-0.15, -0.06],
        [-0.14, -0.07],
        [0.14, -0.07],
        [0.15, -0.06],
        [0.15, 0.048],
        [0.128, 0.07],
        [-0.14, 0.07],
        [-0.15, 0.06],
      ],
      0,
      () => 0.03,
    ),
    -0.36,
  );
  box("cyan", [0.25, 0.009, 0.005], [0, 0.016, 0.07]);
  for (const s of [-1, 1]) box(brass, [0.014, 0.016, 0.032], [s * 0.15, 0.016, 0], 0.06);
  for (let i = 0; i < 9; i++)
    box(brass, [rng.range(0.002, 0.006), 0.002, 0.004], [rng.range(-0.13, 0.13), 0.031, rng.range(-0.059, 0.059)], 0.19);
  for (const [x, z, w, d] of [
    [0, 0, 0.2, 0.004],
    [-0.06, 0.014, 0.004, 0.056],
    [0.065, -0.014, 0.004, 0.065],
    [0, -0.02, 0.004, 0.04],
    [0.03, -0.04, 0.063, 0.004],
    [-0.034, 0.041, 0.056, 0.004],
  ])
    box(brass, [w, 0.002, d], [x, 0.032, z], 0.41);
  for (let i = 0; i < 13; i++) {
    const a = i * 0.83,
      b = a + 0.83,
      r = 0.002 + i * 0.0012;
    add(
      brass,
      beam(
        [-0.117 + r * Math.cos(a), 0.033, -0.038 + r * Math.sin(a)],
        [-0.117 + (r + 0.0012) * Math.cos(b), 0.033, -0.038 + (r + 0.0012) * Math.sin(b)],
        0.003,
      ),
      0.43,
    );
  }
  box(brass, [0.065, 0.016, 0.014], [0, 0.032, -0.062], 0.27);
  add(brass, ring({ radius: 0.023, thickness: 0.006, height: 0.006, segments: 12 }).translate(0, 0, 0.027), 0.38, 0);
  const apply = assemble();
  function setHandle(t) {
    apply(([m]) => m.makeRotationX((-Math.min(1, Math.max(0, t)) * Math.PI) / 2).setPosition(0, 0.035, -0.062));
  }
  setHandle(p.model === "reader" ? 0 : 0.7);
  group.userData.cassette = { setHandle };
  return group;
}
