import * as THREE from "three";
import { barrel, brass, dark, instrument, probe, tripod } from "../../kit/study-instruments.js";
import { cable } from "../../kit/complex-parts.js";
import { choiceParam, numberParam, seedParam, variantsOf } from "../../kit/variation.js";

const params = {
  seed: seedParam("Disposition des pieds et mou du câble."),
  model: choiceParam(
    "Tête",
    { probe: "Sonde", horn: "Cornet", mic: "Microphone", camera: "Caméra", stand: "Pied seul" },
    "Instrument à fixer sur la rotule.",
  ),
  height: numberParam("Hauteur", 1.4, 1.2, 1.8, "Hauteur de la rotule, sauf pied court du cornet.", { step: 0.1, unit: "m" }),
  pitch: numberParam("Inclinaison", 10, -35, 45, "Angle au-dessus de l’horizontale.", { step: 5, unit: "°" }),
};

export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

export const meta = {
  id: "props/machines/sensor-tripod",
  name: "Trépied de capteur",
  nameEn: "Sensor tripod",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Pieds de laiton, sonde à lentille cyan, pavillon à bobine ou caméra à soufflet. ETU-01 à 03, E4-05, E7.",
  tags: [
    "trépied",
    "sonde",
    "cornet",
    "microphone",
    "caméra",
    "capteur",
    "tripod",
    "sensor",
    "horn",
    "camera",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au sol au centre, face vers +z",
  footprint: { radius: 0.8, height: 2.4 },
  animated: [],
  params,
  variants: variantsOf("model", params.model),
};

export function create(given = {}) {
  const kit = instrument(meta, given);
  const { p, rng, box, add, finish, group } = kit;
  const h = p.model === "horn" ? 0.6 : p.height;
  tripod(kit, h);
  box(brass, [0.15, 0.15, 0.15], [0, h, 0], 0.24);
  if (p.model === "probe") probe(kit, 0);
  if (p.model === "camera") {
    box(dark, [0.4, 0.33, 0.25], [0, 0.1, -0.07], -0.2, 0);
    for (let i = 0; i < 7; i++) {
      const w = 0.36 - i * 0.02;
      box(i === 0 || i === 6 ? brass : dark, [w, w, 0.045], [0, 0.1, 0.065 + i * 0.043], i % 2 ? -0.55 : 0.14, 0);
    }
    add(
      brass,
      barrel(
        [
          [0, 0.34],
          [0.09, 0.34],
          [0.09, 0.45],
          [0, 0.45],
        ],
        [0, 0.1, 0],
      ),
      0.2,
      0,
    );
    add(
      "cyan",
      barrel(
        [
          [0, 0.45],
          [0.067, 0.45],
          [0, 0.47],
        ],
        [0, 0.1, 0],
      ),
      0,
      0,
    );
  }
  if (p.model === "horn" || p.model === "mic") {
    const s = p.model === "horn" ? 1 : 0.7;
    const shell = barrel([
      [0.06, -0.1],
      [0.12, 0.2],
      [0.25, 0.46],
      [0.26, 0.5],
      [0.225, 0.5],
      [0.08, 0.19],
      [0.04, -0.1],
    ]);
    add(brass, shell.scale(s, s, s), (x, y, z, nx) => (z > 0.45 * s ? 0.28 : 0.14 * Math.sign(nx * x)), 0);
    for (let i = 0; i < 4; i++)
      add(
        "copper",
        barrel(
          [
            [0, 0],
            [0.077, 0],
            [0.077, 0.03],
            [0, 0.03],
          ],
          [0, 0, i * 0.04],
        ),
        i % 2 ? 0.2 : -0.15,
        0,
      );
    box(dark, [0.15, 0.15, 0.2], [0, 0, -0.09], -0.2, 0);
  }
  if (["camera", "mic", "horn"].includes(p.model)) {
    add(
      dark,
      cable(
        [
          [0, 0, -0.16],
          [0, -0.1, -0.32],
          [0, -rng.range(0.23, 0.36), -0.18],
          [0, 0, 0],
        ],
        { segments: 10 },
      ),
      -0.2,
      0,
    );
  }
  const apply = finish(1);
  const angles = new THREE.Euler(0, 0, 0, "YXZ");
  function aim(yaw, pitch) {
    angles.set(-pitch, yaw, 0);
    apply(([head]) => head.makeRotationFromEuler(angles).setPosition(0, h, 0));
  }
  aim(0, THREE.MathUtils.degToRad(p.pitch));
  group.userData.sensor = { aim, height: h };
  return group;
}
