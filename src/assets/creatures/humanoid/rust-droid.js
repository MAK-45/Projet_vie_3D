// Automate bipède. Les cotes d'atelier sont en centimètres, la face regarde +Z.
import * as THREE from "three";
import { createToonMaterial } from "../../../engine/toon-material.js";
import { buildBlock, buildHexahedron, buildLathe, mergeGeometries } from "../../kit/geometry.js";
import { resolveParams } from "../../kit/params.js";
import { createRng } from "../../kit/rng.js";
import { choiceParam, numberParam, seedParam, variantsOf } from "../../kit/variation.js";

export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

const finishes = {
  rust: { label: "Fer rouillé", ramp: ["#382326", "#633729", "#925336", "#af6944", "#cf9466"] },
  verdigris: { label: "Vert-de-gris", ramp: ["#17242b", "#294447", "#46746c", "#75a093", "#bcc5a0"] },
};
const params = {
  seed: seedParam("Écarte les pieds et les épaules, change la longueur de l'antenne et les traces d'usure."),
  paint: choiceParam("Carapace", finishes, "Patine des plaques de protection."),
  state: choiceParam("Optiques", { on: "Rouges", off: "Éteintes" }, "Allume ou éteint les deux fentes du masque."),
  height: numberParam("Hauteur", 2, 1, 3, "Du sol au sommet du casque.", { unit: "m", step: 0.05 }),
};

export const meta = {
  id: "creatures/humanoid/rust-droid",
  name: "Droïde rouillé",
  nameEn: "Rust droid",
  category: "creatures",
  subcategory: "humanoid",
  description: "Automate à masque fendu et yeux rouges, aux épaules cuirassées, à la taille annelée et aux doigts articulés.",
  tags: [
    "droïde", "robot", "automate", "rouille", "métal", "yeux rouges", "humanoïde", "complexe", "intérieur",
    "droid", "robotic", "rust", "metal", "red eyes", "humanoid", "sci-fi", "interior",
  ],
  biomes: ["interior", "desert"],
  version: 1,
  added: "2026-12-16",
  units: "1 unité = 1 mètre, origine au sol entre les pieds",
  footprint: { radius: 0.43, height: 2 },
  pedestal: false,
  animated: [],
  params,
  variants: variantsOf("paint", params.paint),
};

export function create(given = {}) {
  const p = resolveParams(params, given);
  const shape = createRng(p.seed);
  const wear = createRng(p.seed * 7919 + 17);
  const shoulder = shape.range(27, 33);
  const stance = shape.range(19, 26);
  const shell = [], frame = [], eyes = [];

  // Les pièces d'un même métal partagent leur matériau, y compris les arêtes polies.
  function add(parts, geometry, tone = 0) {
    const shades = new Float32Array(geometry.attributes.position.count).fill(tone);
    geometry.setAttribute("aTone", new THREE.BufferAttribute(shades, 1));
    parts.push(geometry);
  }
  function box(parts, size, center, tone = 0, roll = 0) {
    add(parts, buildBlock(size, center, [0, 0, roll]), tone);
  }
  // Section octogonale le long d'un axe entre deux pivots. Profil [fraction, rayon].
  function axle(parts, from, to, profile, tone = 0, depth = 1, sides = 8) {
    const axis = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
    const length = axis.length();
    const contour = profile.map(([t, r]) => [r, t * length]);
    const g = buildLathe([[0, 0], ...contour, [0, length]], { segments: sides, facets: true, start: Math.PI / sides });
    g.scale(1, 1, depth);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()));
    add(parts, g.translate(...from), tone);
  }
  function rod(parts, from, to, radius, tone = 0, sides = 8) {
    axle(parts, from, to, [[0, radius], [1, radius]], tone, 1, sides);
  }
  // Rangées [hauteur, bord gauche, bord droit, profondeur] sur les plaques pliées.
  function plate(rows, thickness, tone = 0, sign = 1) {
    const corners = ([y, left, right, z]) => [
      [sign * left, y, z], [sign * right, y, z], [sign * right, y, z - thickness], [sign * left, y, z - thickness],
    ];
    for (let i = 1; i < rows.length; i++) {
      add(shell, buildHexahedron([...corners(rows[i - 1]), ...corners(rows[i])]), tone);
    }
  }

  // Colonne, bassin et quatre anneaux imbriqués.
  rod(frame, [0, 105, 0], [0, 181, 0], 5.6);
  rod(frame, [-15, 109, 0], [15, 109, 0], 5.4);
  axle(shell, [0, 99, 0], [0, 121, 0], [[0, 4], [0.72, 11], [0.76, 13], [1, 14]], -0.07, 0.76);
  box(frame, [4.6, 8, 2], [0, 107, 6.7]);
  box(shell, [3, 6, 2], [0, 107, 7.2]);
  for (let i = 0; i < 4; i++) {
    const y = 121 + i * 6.3;
    axle(shell, [0, y, 0], [0, y + 5.95, 0], [[0, 7 + i * 0.25], [1, 7.7 + i * 0.25]], -0.13);
    box(frame, [3.7, 2, 1.2], [0, y + 4.9, 7.1 + i * 0.24]);
  }

  // Sous-cuirasse noire et plastron en cloche.
  axle(frame, [0, 137, 0], [0, 167, 0], [[0, 12], [0.6, 22], [1, 17]], -0.16, 0.51);
  axle(shell, [0, 147, 0], [0, 173, 0], [[0, 18], [0.55, 24], [0.85, 20], [1, 10]], 0, 0.54);
  rod(frame, [-shoulder, 157, 0], [shoulder, 157, 0], 6);
  box(frame, [7, 6, 2], [3, 156, 12]);
  box(shell, [2.4, 5, 2], [4.5, 156, 12.5], 0.16);

  // Casque sombre sous la visière, grille verticale et antenne décentrée.
  axle(shell, [0, 174, 0], [0, 199, 0], [[0, 7], [0.52, 16], [0.76, 14], [1, 8]], -0.22, 0.92);
  plate([[185, -5.8, 5.8, 16], [194, -7, 7, 12], [200, -8, 8, 4]], 6, 0.08);
  box(frame, [8, 12, 6], [0, 178, 11.6], -0.24);
  for (let i = -3; i <= 3; i++) box(frame, [0.5, 10, 0.65], [i, 178, 14.8], 0.37);
  rod(frame, [13, 186, 0], [15, shape.range(193, 200), -1], 0.83, 0, 6);

  for (const s of [-1, 1]) {
    plate([[173, 4.1, 4.7, 16.7], [181, 1.1, 5.4, 17.4], [185, 0.9, 5.8, 16]], 5, 0.04, s);
    plate([[176, 5, 6, 12], [183, 5, 13, 10.8], [187, 6, 14, 10]], 6, -0.09, s);
    box(frame, [8.2, 3.25, 3.1], [s * 8.25, 186.2, 11.85], -0.35, s * 0.45);
    box(eyes, [5.7, 1.55, 1.5], [s * 8.2, 186.1, 13.35], 0, s * 0.45);
    rod(shell, [s * 13, 187, 0], [s * 15.6, 187, 0], 3.4, 0.06);

    plate([[132, 11, 15, 7], [148, 8, 18, 13], [161, 8, 17, 14], [172, 8, 15, 5]], 10, 0.09, s);
    plate([[133, 15, 16, 3], [148, 15, 21, 8], [162, 15, 23, 6]], 13, -0.14, s);
    box(frame, [10, 0.85, 1], [s * 13, 152, 13.45], 0.08);
    rod(frame, [s * 9, 117, 0], [s * 17, 110, 0], 2, 0.05);

    // Les bras suivent l'écartement des épaules, les mains restent en dehors des cuisses.
    const a = shoulder, e = a + 3, hand = a + 5.5;
    axle(shell, [s * (a - 7), 157, 0], [s * (a + 8), 157, 0],
      [[0, 9.6], [0.54, 9], [0.89, 7], [1, 4.5]], -0.11);
    rod(shell, [s * (a - 4), 157, 0], [s * (a + 1), 157, 0], 10.6, 0.11);
    rod(frame, [s * a, 156, 0], [s * e, 126, -1], 3.6, -0.28);
    plate([[132, e - 0.3, e + 5, 3], [147, a + 1, a + 6, 3]], 7, -0.15, s);
    rod(frame, [s * (e - 6), 126, -1], [s * (e + 6), 126, -1], 4.3, -0.26);
    rod(shell, [s * (e + 4), 126, -1], [s * (e + 7), 126, -1], 4.5, -0.12);
    rod(frame, [s * e, 125, -1], [s * hand, 98, 5], 2.9, 0.4);
    axle(shell, [s * hand, 102, 4], [s * e, 121, 0], [[0, 3.6], [0.84, 5.1], [1, 4.5]], -0.04);
    box(shell, [8, 11, 7.5], [s * hand, 94, 6]);
    for (let j = -1; j <= 1; j++) {
      const z = 6 + 2.8 * j;
      box(frame, [2.7, 6.5, 2.3], [s * (hand + 1.7), 86, z], 0, -s * 0.14);
      box(shell, [2.5, 5, 2.25], [s * (hand - 0.35), 81.8, z], -0.1, -s * 0.96);
    }
    box(shell, [3, 7, 3.4], [s * (hand - 4), 89, 8], -0.2, -s * 0.48);

    // Cuissardes, charnières des genoux et tibias effilés.
    const knee = 0.52 * stance + 8;
    axle(shell, [s * knee, 58, 1], [s * 13, 110, 0],
      [[0, 6.6], [0.36, 9.1], [0.4, 10], [0.84, 10.4], [1, 8.7]], wear.range(-0.15, 0), 0.93);
    plate([[94, 7, 9, 10], [101, 10, 20, 10], [112, 19, 22, 5]], 6, 0.1, s);
    box(frame, [3, 16, 1.4], [s * 10, 88, 8.1], -0.21, s * 0.11);
    for (let j = 0; j < 5; j++) box(frame, [2.75, 0.63, 1.2], [s * (10.6 - j * 0.28), 83 + j * 2.6, 8.45], 0.27);
    for (const [x, y, r] of [[knee, 55, 7.3], [stance, 15, 5.6]]) {
      rod(frame, [s * (x - r), y, 0], [s * (x + r), y, 0], r, -0.35);
      for (const offset of [-1.2, 1.2]) {
        rod(frame, [s * x + offset - 0.4, y, 0], [s * x + offset + 0.4, y, 0], r + 0.21, -0.06);
      }
      for (const d of [-1, 1]) {
        rod(shell, [s * (x + d * r * 0.52), y, 0], [s * (x + d * r * 1.13), y, 0], r + 0.34, -0.15);
      }
    }
    axle(shell, [s * stance, 14, 0], [s * knee, 51, 0], [[0, 4.2], [0.74, 6.2], [1, 7.2]], -0.06);
    plate([[17, stance - 2, stance + 2, 5], [43, knee - 4, knee + 4, 7], [50, knee - 4, knee + 4, 7]], 3, 0.08, s);
    box(frame, [2, 11, 1], [s * knee, 44, 7.1]);
    box(shell, [1.1, 9, 1], [s * knee, 44, 7.35], 0.18);
    box(frame, [12, 2, 22], [s * stance, 1, 4]);
    add(shell, buildBlock([12.5, 10, 16], [s * stance, 6, 1], [0, 0, 0], { taper: 0.3 }));
    add(shell, buildBlock([12.6, 6, 12], [s * stance, 4, 10], [0, 0, 0], { taper: 0.27 }), 0.13);
  }

  const group = new THREE.Group();
  group.name = meta.name;
  group.scale.setScalar(p.height / 2);
  function mesh(name, parts, ramp, options = {}) {
    const geometry = mergeGeometries(parts).scale(0.01, 0.01, 0.01);
    const material = createToonMaterial({ ramp, ink: "#1d1719", tone: true, id: 10 + group.children.length, ...options });
    const part = new THREE.Mesh(geometry, material);
    part.name = name;
    part.castShadow = part.receiveShadow = !options.unlit;
    group.add(part);
  }
  mesh("shell", shell, finishes[p.paint].ramp, { pattern: "speckle", patternParams: [93, 0.09, 0.16, 1.6], seed: p.seed });
  mesh("frame", frame, ["#121117", "#252326", "#474344", "#756c60", "#b8ab94"]);
  mesh("eyes", eyes, p.state === "on" ? ["#ff3121", "#ff4935", "#ff6852", "#ff4732"]
    : ["#190f13", "#23161a", "#341f21", "#42282a"], { unlit: true });
  group.userData.asset = { id: meta.id, params: p };
  return group;
}
