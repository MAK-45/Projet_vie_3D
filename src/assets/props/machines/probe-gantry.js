import { animate, brass, dark, instrument, probe } from "../../kit/study-instruments.js";
import { beam } from "../../kit/complex-parts.js";
import { choiceParam, numberParam, seedParam, variantsOf } from "../../kit/variation.js";

const params = {
  seed: seedParam("Nombre de plaques de lest et position des attaches."),
  model: choiceParam("Rail", { floor: "Au sol", ceiling: "Au plafond" }, "Rail horizontal de trois mètres."),
  position: numberParam("Chariot", 0.5, 0, 1, "De la butée gauche à la butée droite.", { step: 0.05 }),
  motion: choiceParam("Déplacement", { sweep: "Balayage", fixed: "Fixe" }, "Le réglage du chariot donne la position initiale."),
};

export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

export const meta = {
  id: "props/machines/probe-gantry",
  name: "Potence à sonde",
  nameEn: "Probe gantry",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Chariot à galets, balancier lesté et sonde cyan de portée 1,5 m. Rail au sol ou à 3 m. ETU-08.",
  tags: [
    "potence",
    "rail",
    "chariot",
    "contrepoids",
    "sonde",
    "gantry",
    "probe",
    "carriage",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au sol au centre, face vers +z",
  footprint: { radius: 2.2, height: 3 },
  animated: ["carriage"],
  params,
  variants: variantsOf("model", params.model),
};

export function create(given = {}) {
  const kit = instrument(meta, given);
  const { p, rng, box, add, finish, group } = kit;
  const above = p.model === "ceiling";
  const sign = above ? -1 : 1;
  const y = above ? 2.92 : 0.08;
  const arm = y + sign * 1.15;
  box(dark, [3, 0.12, 0.32], [0, y, 0], -0.15);
  for (const s of [-1, 1]) {
    box(brass, [3, 0.07, 0.055], [0, y + sign * 0.06, s * 0.13], 0.16);
    box(brass, [0.1, 0.22, 0.38], [s * 1.45, y + sign * 0.05, 0]);
    for (let i = 0; i < 3; i++) box(brass, [0.09, 0.16, 0.36], [s * (i * 0.46 + rng.range(0.13, 0.32)), y, 0], -0.18);
  }
  const base = y + sign * 0.28;
  box(brass, [0.58, 0.14, 0.44], [0, base, 0], 0, 0);
  for (const x of [-0.19, 0.19])
    for (const z of [-0.14, 0.14]) {
      box(dark, [0.15, 0.15, 0.1], [x, y + sign * 0.16, z], -0.3, 0, [0, 0, Math.PI / 4]);
      box(brass, [0.07, 0.07, 0.14], [x, y + sign * 0.16, z], 0.3, 0);
    }
  box(brass, [0.19, 0.11, 0.19], [0, base + sign * 0.42, 0], 0.25, 0);
  box(dark, [0.14, 0.92, 0.14], [0, (base + arm) / 2, 0], 0, 0);
  box(brass, [0.13, 0.11, 1.35], [0, arm, 0.2], 0.14, 0);
  add(brass, beam([0, base, 0], [0, arm, 0.64], 0.065), 0, 0);
  box(dark, [0.1, 0.28, 0.1], [0, arm - 0.1, 0.8], 0, 0);
  const plates = rng.int(2, 5);
  for (let i = 0; i < plates; i++) box(i % 2 ? brass : dark, [0.34, 0.34, 0.075], [0, arm, -0.36 - i * 0.08], -0.1, 0);
  probe(kit, 1);
  const apply = finish(2);
  function move(t) {
    const x = (Math.max(0, Math.min(1, t)) - 0.5) * 2.2;
    apply(([body, head]) => {
      body.makeTranslation(x, 0, 0);
      head.makeTranslation(x, arm - 0.23, 0.8);
    });
  }
  let sweeping = p.motion === "sweep";
  const phase = Math.asin(2 * p.position - 1);
  move(p.position);
  animate(group, (time) => {
    if (sweeping) move(0.5 + 0.5 * Math.sin(time * 0.7 + phase));
  });
  group.userData.gantry = {
    setPosition(t) {
      sweeping = false;
      move(t);
    },
    setSweep(on) {
      sweeping = on;
    },
  };
  return group;
}
