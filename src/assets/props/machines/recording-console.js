import * as THREE from "three";
import { animate, barrel, brass, dark, instrument } from "../../kit/study-instruments.js";
import { buildBlock } from "../../kit/geometry.js";
import { beam, dial } from "../../kit/complex-parts.js";
import { choiceParam, seedParam, variantsOf } from "../../kit/variation.js";

const params = {
  seed: seedParam("Forme et phase des relevés, longueur du papier et positions des leviers."),
  model: choiceParam(
    "Pupitre",
    { record: "Enregistrement", telemetry: "Télémétrie", observation: "Observation", control: "Contrôle du Cœur" },
    "Bande de papier, trois tambours, carnets ou pupitre en arc.",
  ),
  state: choiceParam("Mesure", { running: "En cours", hold: "En pause" }, "Figer ou faire défiler le signal."),
};

export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

export const meta = {
  id: "props/machines/recording-console",
  name: "Console d’enregistrement",
  nameEn: "Recording console",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Pupitre de bronze à courbes de phosphore ambre, cadrans à aiguille et leviers. ETU-04, E5-07, E9-07, COE-04.",
  tags: [
    "console",
    "enregistrement",
    "cadrans",
    "leviers",
    "télémétrie",
    "observation",
    "phosphore",
    "recording",
    "console desk",
    "dial",
    "telemetry",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au sol au centre, face vers +z",
  footprint: { radius: 1.8, height: 1.5 },
  animated: ["signal"],
  params,
  variants: variantsOf("model", params.model),
};

export function create(given = {}) {
  const { p, rng, box, add, finish, group } = instrument(meta, given);
  const control = p.model === "control",
    record = p.model === "record",
    observe = p.model === "observation";
  const sections = control ? 3 : 1;
  const w = control ? 1 : record ? 1.4 : observe ? 1.6 : 1.8;
  const depth = control ? 1 : observe ? 0.8 : 0.7;
  const phase = rng.range(0, 6.28),
    frequency = rng.range(0.5, 1.1);
  const motions = [];
  // Chaque secteur du Cœur est tangent au cercle du pupitre.
  for (let k = 0; k < sections; k++) {
    const angle = control ? (1 - k) * 0.38 : 0;
    const frame = new THREE.Matrix4().makeRotationY(angle).setPosition(-2.6 * Math.sin(angle), 0, 2.6 * (1 - Math.cos(angle)));
    const block = (mat, size, at, tone = 0, rotation) => {
      add(mat, buildBlock(size, at, rotation).applyMatrix4(frame), tone);
    };
    const moving = (mat, size, at, tone, fn) => {
      const base = frame.clone().multiply(new THREE.Matrix4().makeTranslation(...at));
      box(mat, size, [0, 0, 0], tone, motions.length);
      motions.push((m, time) => m.copy(base).multiply(fn(time)));
    };
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.16);
      block(dark, [0.23, 0.78, depth * 0.73], [x, 0.39, 0]);
      block(brass, [0.29, 0.09, depth * 0.84], [x, 0.05, 0], 0.1);
      block(brass, [0.065, 0.68, 0.07], [x, 0.39, depth * 0.36], 0.17);
    }
    block(dark, [w - 0.1, 0.28, depth - 0.09], [0, 0.66, 0], -0.18);
    block(brass, [w, 0.09, depth], [0, 0.79, 0], 0.17);
    block(brass, [w * 0.47, 0.16, 0.04], [0, 0.66, depth / 2 - 0.03], -0.14);
    block(dark, [0.19, 0.05, 0.07], [0, 0.66, depth / 2]);
    const y = control ? 1.015 : 1.1;
    block(brass, [w - 0.05, control ? 0.31 : 0.46, 0.24], [0, y, -0.21], 0.05, [-0.22, 0, 0]);
    block(dark, [w - 0.12, control ? 0.26 : 0.36, 0.07], [0, y, -0.087], -0.3, [-0.22, 0, 0]);
    if (control || record) {
      const screens = control ? [0] : [-0.37, 0.12];
      for (const x of screens) {
        block(brass, [0.405, 0.255, 0.08], [x, y, -0.026], 0.23);
        block(dark, [0.36, 0.21, 0.06], [x, y, 0.02], -0.55);
        block(brass, [0.09, 0.015, 0.01], [x - 0.102, y + 0.086, 0.05], 0.42);
        for (let i = 0; i < 11; i++) {
          const u = (i - 5) * 0.03;
          const z = 0.057 - 0.009 * (u / 0.15) ** 2;
          moving("amber", [0.031, 0.039, 0.019], [x + u, y, z], 0, (time) =>
            tmp.makeTranslation(0, 0.022 * Math.round(2.7 * Math.sin(i * frequency - time * 4 + phase + x * 5 + k)), 0),
          );
        }
      }
      if (record) {
        const length = rng.range(0.16, 0.34);
        block(brass, [0.21, 0.04, length], [0.52, 0.85, length / 2 - 0.04], 0.6);
        block(dark, [0.24, 0.1, 0.13], [0.52, 0.96, 0]);
        moving(brass, [0.025, 0.13, 0.04], [0.52, 0.93, 0.075], 0.32, (t) =>
          tmp.makeTranslation(0.078 * Math.sin(t * 4 + phase), 0, 0),
        );
      }
    } else if (observe) {
      for (const x of [-0.46, 0, 0.46]) {
        const { face, marks } = dial({ radius: 0.146, position: [x, 1.1, -0.062], ticks: 8, needle: rng.range(-1.3, 1.3) });
        add(brass, face, 0.44);
        add(dark, marks, -0.55);
      }
      for (const s of [-1, 1]) {
        const x = s * 0.64;
        add(brass, beam([x, 0.8, 0], [x, 1.36, -0.11], 0.05), 0.18);
        add(brass, beam([x, 1.36, -0.11], [x * 0.67, 1.32, 0.14], 0.05), 0.18);
        box(dark, [0.24, 0.12, 0.21], [x * 0.67, 1.28, 0.14]);
        box("amber", [0.21, 0.04, 0.18], [x * 0.67, 1.21, 0.14]);
        block(brass, [0.32, 0.05, rng.range(0.21, 0.36)], [s * 0.4, 0.87, 0.19], 0.55, [0, s * 0.2, 0]);
      }
    } else {
      for (const x of [-0.54, 0, 0.54]) {
        add(
          brass,
          barrel([
            [0, -0.17],
            [0.14, -0.17],
            [0.14, 0.17],
            [0, 0.17],
          ])
            .rotateY(Math.PI / 2)
            .translate(x, 1.1, 0.05),
          0.35,
        );
        for (const s of [-1, 1]) box(dark, [0.05, 0.29, 0.22], [x + s * 0.18, 1.1, 0.04]);
        moving(dark, [0.025, 0.21, 0.03], [x, 1.1, 0.18], 0, (t) =>
          tmp.makeTranslation(0.13 * Math.sin(t * 3 + phase + x), 0, 0),
        );
      }
      for (let i = 0; i < 12; i++) box("amber", [0.061, 0.045, 0.04], [(i - 5.5) * 0.13, 0.925, 0.06]);
    }
    const count = control ? 10 : 12;
    const z = control ? 0.19 : 0.12;
    block(dark, [w - 0.08, 0.08, 0.18], [0, 0.865, z], 0, [(Math.PI * 25) / 180, 0, 0]);
    for (let i = 0; i < count; i++) {
      const x = ((i - (count - 1) / 2) * (w - 0.14)) / count;
      const at = new THREE.Vector3(x, 0.917, z).applyMatrix4(frame);
      add(
        brass,
        barrel([
          [0, 0],
          [0.045, 0],
          [0.045, 0.023],
          [0, 0.023],
        ])
          .rotateX(-1.13)
          .translate(...at.toArray()),
        0.42,
      );
      moving(dark, [0.016, 0.017, 0.069], [x, 0.94, z + 0.013], -0.6, (t) =>
        tmp.makeRotationX(0.44).multiply(turn.makeRotationY(1.2 * Math.sin(phase + t * 2 + i))),
      );
    }
    if (!observe)
      for (let i = 0; i < (control ? 4 : 8); i++) {
        const x = (i - (control ? 1.5 : 3.5)) * (control ? 0.16 : 0.14);
        const dz = rng.range(-0.06, 0.06),
          front = depth / 2 - 0.065;
        add(brass, beam([x, 0.82, front], [x, 0.98, front + dz], 0.031).applyMatrix4(frame), 0.25);
        block(dark, [0.074, 0.067, 0.06], [x, 0.98, front + dz], -0.2);
      }
    if (control) for (const s of [-1, 1]) block("amber", [0.068, 0.054, 0.1], [s * 0.38, 0.85, 0.36]);
  }
  const tmp = new THREE.Matrix4(),
    turn = new THREE.Matrix4();
  const apply = finish(motions.length);
  let running = p.state === "running",
    time = 0,
    last = 0;
  const pose = (matrices) => {
    for (let i = 0; i < motions.length; i++) motions[i](matrices[i], time);
  };
  apply(pose);
  animate(group, (now) => {
    if (running) {
      time += Math.min(0.25, now - last);
      apply(pose);
    }
    last = now;
  });
  group.userData.console = {
    setRunning(on) {
      running = !!on;
    },
  };
  return group;
}
