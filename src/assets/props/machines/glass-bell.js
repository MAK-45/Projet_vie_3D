import { choiceParam, seedParam, variantsOf } from "../../kit/variation.js";
import * as THREE from "three";
import { animate, instrument, brass, dark } from "../../kit/study-instruments.js";
import { ring, beam, withTone } from "../../kit/complex-parts.js";
import { buildLathe } from "../../kit/geometry.js";
import { GLASSES } from "../../kit/palettes.js";
import { createToonMaterial } from "../../../engine/toon-material.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
const params = {
  seed: seedParam("Taille du renfort et position des frettes."),
  model: choiceParam(
    "Forme",
    { closed: "Abaissée", raised: "Levée", cycle: "Levage en boucle" },
    "Verre soufflé tramé et poignée en anneau sur potence de bronze. Plaque ajourée à poser sur l’autel. E1-04.",
  ),
};
export const meta = {
  id: "props/machines/glass-bell",
  name: "Cloche de confinement",
  nameEn: "Glass bell",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Verre soufflé tramé et poignée en anneau sur potence de bronze. Plaque ajourée à poser sur l’autel. E1-04.",
  tags: [
    "cloche",
    "verre",
    "confinement",
    "potence",
    "levage",
    "bell",
    "glass",
    "hoist",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.54, height: 1.22 },
  animated: ["lift"],
  params,
  variants: variantsOf("model", params.model),
};
export function create(given = {}) {
  const { p, group, rng, add, box, finish } = instrument(meta, given);
  add(brass, ring({ radius: 0.26, thickness: 0.09, height: 0.036, segments: 24 }), 0.23);
  box(dark, [0.18, 0.065, 0.16], [0, 0.0325, -0.37]);
  box(brass, [0.076, 1.16, 0.076], [0, 0.58, -0.38], 0.08);
  box(brass, [0.092, 0.078, 0.51], [0, 1.161, -0.18], 0.2);
  const b = rng.range(0.12, 0.25);
  add(dark, beam([0, 1.13 - b, -0.38], [0, 1.13, -0.38 + b], 0.045));
  for (const y of [0.13, rng.range(0.4, 0.72), 1.12]) box(dark, [0.1, 0.06, 0.105], [0, y, -0.38]);
  add(brass, ring({ radius: 0.282, thickness: 0.032, height: 0.043, y: 0.036, segments: 24 }), 0.1, 0);
  add(
    brass,
    ring({ radius: 0.05, thickness: 0.022, height: 0.034, segments: 14 })
      .rotateX(Math.PI / 2)
      .translate(0, 0.69, -0.017),
    0.26,
    0,
  );
  box(brass, [0.115, 0.046, 0.09], [0, 0.63, 0], 0.22, 0);
  box(dark, [0.073, 0.08, 0.075], [0, 0.758, 0], 0, 0);
  box(dark, [0.035, 1, 0.035], [0, 0, 0], 0, 1);
  const apply = finish(2);
  const glass = withTone(
    buildLathe(
      [
        [0.3, 0.063],
        [0.3, 0.39],
        [0.282, 0.48],
        [0.22, 0.56],
        [0.115, 0.615],
        [0, 0.63],
        [0, 0.605],
        [0.11, 0.59],
        [0.205, 0.54],
        [0.26, 0.47],
        [0.278, 0.39],
        [0.278, 0.063],
      ],
      { segments: 24, facets: true },
    ),
    0.12,
  );
  const pos = glass.attributes.position,
    cover = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) cover[i] = pos.getZ(i) > 0.2 && Math.abs(pos.getX(i) - 0.08) < 0.042 ? 0.98 : 0.36;
  glass.setAttribute("aCover", new THREE.BufferAttribute(cover, 1));
  const dome = new THREE.Mesh(
    glass,
    createToonMaterial({
      ramp: GLASSES.clear.ramp,
      ink: GLASSES.clear.ink,
      steps: [0.25, 0.5, 0.75],
      tone: true,
      dither: true,
      outline: false,
      id: 34,
    }),
  );
  group.add(dome);
  let cycle = p.model === "cycle";
  function lift(t) {
    const y = 0.315 * THREE.MathUtils.clamp(t, 0, 1);
    dome.position.y = y;
    const length = 0.39 - y;
    apply(([m, rod]) => {
      m.makeTranslation(0, y, 0);
      rod.makeScale(1, length, 1).setPosition(0, 1.15 - length / 2, 0);
    });
  }
  lift(p.model === "raised" ? 1 : 0);
  animate(group, (time) => {
    if (cycle) lift(0.5 - 0.6 * Math.cos(time * 1.35));
  });
  group.userData.bell = {
    setLift(t) {
      cycle = false;
      lift(t);
    },
  };
  return group;
}
