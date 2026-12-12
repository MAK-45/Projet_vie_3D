import * as THREE from "three";
import { createToonMaterial } from "../../../engine/toon-material.js";
import { barrel, brass, dark, instrument, tripod } from "../../kit/study-instruments.js";
import { mergeGeometries } from "../../kit/geometry.js";
import { cable, plain } from "../../kit/complex-parts.js";
import { choiceParam, numberParam, seedParam, variantsOf } from "../../kit/variation.js";

const params = {
  seed: seedParam("Pieds, câble et évents du carter."),
  model: choiceParam(
    "Montage",
    { inspection: "Inspection", lantern: "Lanterne à soufflet", arc: "Lampe à arc", pole: "Perche à volets", mast: "Mât lesté" },
    "Trépied, perche de 3,5 m ou mât de 3 m.",
  ),
  pitch: numberParam("Inclinaison", -10, -60, 60, "Angle du faisceau au-dessus de l’horizontale.", { step: 5, unit: "°" }),
  beam: choiceParam(
    "Éclairage",
    { on: "Faisceau", lens: "Objectif seul", off: "Éteint" },
    "Cône ambre tramé, lentille ou lampe éteinte.",
  ),
};

export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

export const meta = {
  id: "props/machines/arc-projector",
  name: "Projecteur à arc",
  nameEn: "Arc projector",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description:
    "Objectif de laiton orientable et cône ambre tramé. Inspection, projection, Prisme, Arbre et Porte. ETU-11, E2-02, E3-07, E6-08, E10-06.",
  tags: [
    "projecteur",
    "lampe",
    "arc",
    "lanterne",
    "soufflet",
    "perche",
    "faisceau",
    "projector",
    "spotlight",
    "beam",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au sol au centre, face vers +z",
  footprint: { radius: 3.3, height: 4.2 },
  animated: [],
  params,
  variants: variantsOf("model", params.model),
};

export function create(given = {}) {
  const kit = instrument(meta, given);
  const { p, rng, box, add, finish, group } = kit;
  const pole = p.model === "pole",
    mast = p.model === "mast",
    lantern = p.model === "lantern";
  const h = pole ? 3.5 : mast ? 3 : lantern ? 1.2 : 1.5;
  if (pole) {
    box(dark, [0.4, 0.18, 0.4], [0, 0.09, 0]);
    box(brass, [0.1, h, 0.1], [0, h / 2, 0], 0.1);
    const turns = rng.int(6, 9);
    const spiral = Array.from({ length: turns * 6 + 1 }, (_, i) => [
      0.092 * Math.cos((i * Math.PI) / 3),
      0.15 + ((h - 0.18) * i) / (turns * 6),
      0.092 * Math.sin((i * Math.PI) / 3),
    ]);
    add(dark, cable(spiral, { segments: turns * 6, radius: 0.025 }), -0.3);
  } else tripod(kit, h, mast);
  const r = mast ? 0.25 : 0.15;
  const front = lantern ? 0.38 : p.model === "arc" ? 0.3 : 0.2;
  const vents = rng.int(3, 6);
  if (lantern) {
    box(brass, [0.35, 0.34, 0.34], [0, 0, -0.05], 0.13, 0);
    box(dark, [0.13, 0.16, 0.13], [0, 0.23, -0.1], 0, 0);
    box(brass, [0.2, 0.05, 0.2], [0, 0.32, -0.1], 0.22, 0);
    for (let i = 0; i < 6; i++) {
      const w = i % 2 ? 0.22 : 0.28;
      box(dark, [w, w, 0.04], [0, 0, 0.14 + i * 0.04], i % 2 ? -0.5 : 0.13, 0);
    }
  } else {
    add(
      brass,
      barrel([
        [0, -0.2],
        [r * 0.7, -0.2],
        [r, -0.14],
        [r, front - 0.06],
        [r * 0.88, front],
        [0, front],
      ]),
      0.11,
      0,
    );
    for (const s of [-1, 1]) {
      for (let i = 0; i < vents; i++)
        box(dark, [0.025, r * 0.83, 0.023], [s * r * 0.96, 0, -0.115 + (i * 0.22) / vents], -0.45, 0);
      if (pole) box(brass, [0.03, 0.32, 0.21], [s * 0.2, 0, 0.26], 0.05, 0, [0, s * 0.45, 0]);
      if (p.model === "arc") {
        box(dark, [0.045, 0.19, 0.055], [0, s * 0.14, 0.17], -0.36, 0);
        box(brass, [0.17, 0.045, 0.28], [0, s * 0.22, 0.065], 0.15, 0);
      }
    }
  }
  add(
    dark,
    barrel([
      [0, front - 0.04],
      [r, front - 0.04],
      [r, front + 0.03],
      [0, front + 0.03],
    ]),
    0.16,
    0,
  );
  add(
    brass,
    barrel([
      [0, front + 0.03],
      [r * 0.8, front + 0.03],
      [r * 0.62, front + 0.055],
      [0, front + 0.056],
    ]),
    p.beam === "off" ? -0.8 : 0.34,
    0,
  );
  if (!pole)
    add(
      dark,
      cable(
        [
          [0, 0, -0.17],
          [0, -0.2, -rng.range(0.26, 0.45)],
          [0, -0.39, 0],
          [0, 0, 0],
        ],
        { segments: 12 },
      ),
      -0.25,
      0,
    );
  const apply = finish(1);
  // Lentille et cône partagent la même matière émissive. Seul le cône est tramé.
  const length = 2.4;
  const lens = barrel([
    [0, 0],
    [r * 0.68, 0],
    [r * 0.55, 0.026],
    [0, 0.027],
  ]);
  const cone = plain(new THREE.CylinderGeometry(0.49, r * 0.62, length, 10, 8, true))
    .rotateX(Math.PI / 2)
    .translate(0, 0, length / 2);
  for (const g of [lens, cone]) {
    const pos = g.attributes.position;
    const cover = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) cover[i] = g === lens ? 1 : 0.48 * (1 - pos.getZ(i) / length) ** 2;
    g.setAttribute("aCover", new THREE.BufferAttribute(cover, 1));
  }
  const light = new THREE.Mesh(
    mergeGeometries([lens, cone]),
    createToonMaterial({
      ramp: ["#ffae43", "#ffae43"],
      steps: [0.5],
      unlit: true,
      emissive: 0.01,
      glow: false,
      outline: false,
      dither: true,
      id: 39,
    }),
  );
  const lensCount = lens.index.count;

  group.add(light);
  function setBeam(mode) {
    light.visible = mode !== "off";
    light.geometry.setDrawRange(0, mode === "on" ? Infinity : lensCount);
  }
  function aim(yaw, pitch) {
    light.rotation.set(-pitch, yaw, 0, "YXZ");
    light.position.set(0, 0, front + 0.054).applyQuaternion(light.quaternion);
    light.position.y += h;
    apply(([head]) => head.makeRotationFromQuaternion(light.quaternion).setPosition(0, h, 0));
  }
  aim(0, THREE.MathUtils.degToRad(p.pitch));
  setBeam(p.beam);
  group.userData.projector = { aim, setBeam };
  return group;
}
