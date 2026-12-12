import { choiceParam, seedParam, variantsOf } from "../../kit/variation.js";
import * as THREE from "three";
import { animate, instrument, brass } from "../../kit/study-instruments.js";
import { buildBlock, buildLathe } from "../../kit/geometry.js";
import { ring, mergeToned, stoneMaterial, withTone } from "../../kit/complex-parts.js";
import { STONES } from "../../kit/palettes.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
const params = {
  seed: seedParam("Éclats du socle et usure des arêtes."),
  model: choiceParam(
    "Forme",
    { active: "Éveillé", folded: "Replié", cycle: "Retrait en boucle" },
    "Basalte à deux étages et cuvette cyan de 34 cm. Les trois pointes se replient au retrait de la Clef. E1-01.",
  ),
};
export const meta = {
  id: "props/machines/test-altar",
  name: "Autel d’essai",
  nameEn: "Test altar",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Basalte à deux étages et cuvette cyan de 34 cm. Les trois pointes se replient au retrait de la Clef. E1-01.",
  tags: [
    "autel",
    "basalte",
    "clef",
    "pointes",
    "bronze",
    "altar",
    "key",
    "basalt",
    "animated",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.66, height: 1.14 },
  animated: ["pins"],
  params,
  variants: variantsOf("model", params.model),
};
export function create(given = {}) {
  const { p, group, rng, box, add, finish } = instrument(meta, given);
  const stone = [];
  for (const [w, y, h, t] of [
    [0.9, 0.08, 0.16, 0.08],
    [0.82, 0.29, 0.26, -0.04],
    [0.86, 0.46, 0.08, 0.2],
    [0.62, 0.69, 0.38, 0],
    [0.76, 0.91, 0.08, 0.14],
  ]) {
    stone.push(withTone(buildBlock([w, h, w], [0, y, 0]), t));
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      stone.push(
        withTone(
          buildBlock([rng.range(0.025, 0.085), rng.range(0.02, 0.07), 0.009], [rng.range(-0.39, 0.39), 0.44, s * 0.43]),
          -0.36,
        ),
      );
    for (const x of [-0.25, 0.25]) box(brass, [0.056, 0.38, 0.056], [x, 0.69, s * 0.31], 0.13);
  }
  const base = new THREE.Mesh(mergeToned(stone), stoneMaterial(STONES.blackBasalt, { seed: p.seed }));
  base.castShadow = base.receiveShadow = true;
  group.add(base);
  add(brass, ring({ radius: 0.17, thickness: 0.15, y: 0.95, height: 0.05, segments: 24 }), 0.1);
  add(brass, ring({ radius: 0.17, thickness: 0.02, y: 1, height: 0.01, segments: 24 }), 0.34);
  add("cyan", ring({ radius: 0.104, thickness: 0.041, y: 0.951, height: 0.006 }));
  for (let i = 0; i < 3; i++) {
    add(
      brass,
      buildLathe(
        [
          [0, 0],
          [0.045, 0],
          [0.04, 0.04],
          [0.012, 0.12],
          [0, 0.12],
        ],
        { segments: 6 },
      ),
      0.26,
      i,
    );
  }
  const apply = finish(3),
    light = group.getObjectByName("cyan"),
    tilt = new THREE.Matrix4();
  let cycle = p.model === "cycle";
  function fold(t) {
    t = THREE.MathUtils.clamp(t, 0, 1);
    light.visible = t < 0.5;
    tilt.makeRotationX(t * 1.52);
    apply((m) => {
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * Math.PI) / 3;
        m[i]
          .makeRotationY(a)
          .multiply(tilt)
          .setPosition(0.205 * Math.sin(a), 1, 0.205 * Math.cos(a));
      }
    });
  }
  fold(p.model === "folded" ? 1 : 0);
  animate(group, (time) => {
    if (cycle) fold(0.5 - 0.7 * Math.cos(time * 1.5));
  });
  group.userData.altar = {
    discCenter: new THREE.Vector3(0, 1.05, 0),
    setFold(t) {
      cycle = false;
      fold(t);
    },
  };
  return group;
}
