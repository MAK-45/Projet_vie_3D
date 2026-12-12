import { createToonMaterial } from "../../../engine/toon-material.js";
import { choiceParam, seedParam, variantsOf } from "../../kit/variation.js";
import * as THREE from "three";
import { STONES, WOODS } from "../../kit/palettes.js";
import { buildBlock } from "../../kit/geometry.js";
import { withTone, mergeToned, stoneMaterial, metalMaterial, beam } from "../../kit/complex-parts.js";
import { resolveParams } from "../../kit/params.js";
import { createRng } from "../../kit/rng.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
const params = {
  seed: seedParam("Modifie les notes, le tracé et le chiffon."),
  model: choiceParam(
    "Forme",
    { diagram: "Schéma", formula: "Formules", clean: "Effacé" },
    "Ardoise à cadre de chêne noirci, calculs et croquis à la craie, chiffon sur le rebord. ETU-13.",
  ),
};
export const meta = {
  id: "props/decor/chalk-board",
  name: "Tableau de notes",
  nameEn: "Chalkboard",
  category: "props",
  subcategory: "decor",
  version: 1,
  added: "2026-12-12",
  description: "Ardoise à cadre de chêne noirci, calculs et croquis à la craie, chiffon sur le rebord. ETU-13.",
  tags: [
    "ardoise",
    "tableau",
    "craie",
    "formules",
    "schéma",
    "chalkboard",
    "slate",
    "chalk",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.83, height: 1 },
  animated: [],
  params,
  variants: variantsOf("model", params.model),
};
export function create(given = {}) {
  const p = resolveParams(params, given),
    rng = createRng(p.seed),
    group = new THREE.Group();
  group.userData.asset = { id: meta.id, params: p };
  const frame = [],
    chalk = [];
  for (const s of [-1, 1]) {
    frame.push(buildBlock([0.07, 1, 0.065], [s * 0.765, 0.5, 0]), buildBlock([1.46, 0.07, 0.065], [0, 0.5 + s * 0.465, 0]));
  }
  frame.push(buildBlock([1.58, 0.038, 0.15], [0, 0.045, 0.065]));
  const x = rng.range(-0.62, 0.45);
  chalk.push(
    withTone(buildBlock([0.19, 0.075, 0.09], [x, 0.102, 0.084], [0, rng.range(-0.18, 0.18), 0]), -0.38),
    buildBlock([0.105, 0.034, 0.036], [x + 0.18, 0.081, 0.09]),
  );
  const line = (a, b, c, d) => chalk.push(withTone(beam([a, b, 0.027], [c, d, 0.027], 0.042, 0.012), rng.range(-0.09, 0.18)));
  if (p.model === "diagram") {
    const cx = rng.range(-0.38, -0.22);
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      line(
        cx + 0.31 * Math.cos(angle),
        0.5 + 0.31 * Math.sin(angle),
        cx + 0.31 * Math.cos(angle + Math.PI / 4),
        0.5 + 0.31 * Math.sin(angle + Math.PI / 4),
      );
    }
    line(cx - 0.35, 0.5, cx + 0.35, 0.5);
    line(cx, 0.15, cx, 0.85);
    line(cx, 0.5, cx + 0.22, 0.72);
  }
  if (p.model !== "clean")
    for (let row = 0; row < 4; row++) {
      const y = 0.23 + row * 0.18;
      for (let a = p.model === "diagram" ? 0.14 : -0.66; a < 0.57; a += 0.16) {
        if (rng.chance(0.17)) continue;
        const u = rng.int(0, 3);
        line(a, y, a + 0.097, y + (u === 1 ? 0.085 : 0));
        if (u === 0) line(a, y + 0.06, a + 0.097, y + 0.06);
        if (u === 2) line(a + 0.048, y - 0.05, a + 0.048, y + 0.05);
      }
    }
  const slate = withTone(buildBlock([1.47, 0.87, 0.045], [0, 0.5, 0]), -0.26);
  for (const [g, m] of [
    [slate, stoneMaterial(STONES.slate, { seed: p.seed })],
    [mergeToned(frame), metalMaterial(WOODS.blackenedOak)],
    [
      mergeToned(chalk),
      createToonMaterial({
        ramp: ["#948977", "#cec4ac", "#f3efd5", "#fffae5"],
        steps: [0.22, 0.45, 0.7],
        tone: true,
        outline: false,
        id: 31,
      }),
    ],
  ]) {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
