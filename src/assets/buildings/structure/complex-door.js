// Portes de transit du Complexe. Le verrou se sépare avant le départ des deux panneaux.
// Le médaillon, les glyphes et le bâti sont présents sur les deux faces.
import * as THREE from "three";
import { sharedUniforms } from "../../../engine/toon-material.js";
import { METALS, STONES } from "../../kit/palettes.js";
import { buildBlock, buildQuads } from "../../kit/geometry.js";
import {
  createRigidParts,
  arcBlock,
  buildMasonry,
  glowMaterial,
  straightGlyphRuns,
  mergeToned,
  PX,
  stoneMaterial,
  mergeParts,
  metalMaterial,
  slantPlate,
  withTone,
} from "../../kit/complex-parts.js";
import { resolveParams } from "../../kit/params.js";
import { createRng } from "../../kit/rng.js";
import { choiceParam, numberParam, seedParam, variantsOf } from "../../kit/variation.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

const TRAVEL = 1.25;
const params = {
  seed: seedParam("Appareil du basalte, patine du bronze et dessin des glyphes."),
  model: choiceParam(
    "Modèle",
    {
      standard: "Transit",
      study: "Accès numéroté",
      double: "Grand sas",
      link: "Liaison radiale",
      emergency: "Évacuation",
    },
    "Passage de 1,4 m ou 3 m de large.",
  ),
  state: choiceParam(
    "État",
    { closed: "Fermée", open: "Ouverte", cycle: "Cycle automatique" },
    "Déverrouillage, coulissement dans le mur et fermeture.",
  ),
  number: { type: "int", default: 1, min: 1, max: 10, label: "Secteur", description: "Numéro lumineux de la salle." },
  glyphs: choiceParam(
    "Éclairage",
    { lit: "Actif", dim: "Veille", off: "Éteint" },
    "Intensité des glyphes ambre, comme sur les murs.",
  ),
  height: numberParam("Hauteur du mur", 5, 4, 8, "Hauteur du module, avec un minimum de 5,7 m pour le grand sas.", {
    step: 0.5,
    unit: "m",
  }),
};
export const meta = {
  id: "buildings/structure/complex-door",
  name: "Porte du Complexe",
  nameEn: "Complex sliding door",
  category: "buildings",
  subcategory: "structure",
  description:
    "Deux vantaux de bronze patiné coulissent dans un encadrement de basalte. Le bandeau de glyphes ambre prolonge celui du mur. Les deux moitiés du sceau se séparent avant l’ouverture et se rejoignent à la fermeture.",
  tags: [
    "porte",
    "sas",
    "coulissante",
    "basalte",
    "bronze",
    "glyphes",
    "ambre",
    "médaillon",
    "verrou",
    "le complexe",
    "animé",
    "pilotable",
    "intérieur",
    "door",
    "sliding door",
    "glyphs",
    "airlock",
    "indoor",
    "animated",
  ],
  biomes: ["interior"],
  version: 3,
  added: "2026-11-17",
  units: "1 unité = 1 mètre. Origine au sol, au centre du passage. Les panneaux coulissent suivant x.",
  footprint: { radius: 2.1, height: 5.7 },
  animated: ["door", "glow"],
  params,
  variants: variantsOf("model", params.model),
};
const FIXED = 255;

export function create(given = {}) {
  const p = resolveParams(params, given),
    rng = createRng(p.seed + 7429);
  const big = p.model === "double" || p.model === "link";
  const ow = big ? 3 : 1.4,
    oh = big ? 5 : 2.8,
    half = ow / 2,
    width = big ? 4 : 2;
  const H = Math.max(oh + 0.7, p.height),
    jamb = (width - ow) / 2,
    scale = big ? 1.55 : 1;
  const metal = [],
    lightParts = [];
  const box = (w, h, d, x, y, z, tone, k = FIXED) => metal.push([withTone(buildBlock([w, h, d], [x, y, z]), tone), k]);
  function inscription(x, y, z, length, k = FIXED) {
    // Même alphabet que glyph-wall. Seule la face affleurant le bandeau est visible.
    const columns = Math.floor(length / PX);
    const face = Math.sign(z);
    const runs = straightGlyphRuns(rng, columns, 2);
    const quads = runs.map(([col, row, n]) => ({
      position: [x + face * (col + (n - columns) / 2) * PX, y + (row - 0.5) * PX, z + face * 0.012],
      size: [n * PX, PX],
      normal: [0, 0, face],
    }));
    lightParts.push([buildQuads(quads), k]);
  }
  // Coins abattus des panneaux de bronze.
  function plate(x, y, z, w, h, cut, tone, k = FIXED) {
    const a = w / 2,
      b = h / 2,
      c = Math.min(a, b, cut);
    const g = slantPlate(
      [
        [-a + c, -b],
        [a - c, -b],
        [a, -b + c],
        [a, b - c],
        [a - c, b],
        [-a + c, b],
        [-a, b - c],
        [-a, -b + c],
      ],
      -0.02,
      () => 0.02,
    );
    metal.push([withTone(g.translate(x, y, z), tone), k]);
  }
  // Même assise et même grain que les modules de mur du Complexe.
  const stone = buildMasonry(createRng(p.seed * 7919 + 71), {
    width,
    height: H,
    depth: 0.6,
    band: { y0: 1, y1: 1.25 },
    bothSides: true,
    holes: [{ x0: -half, x1: half, y0: 0, y1: oh }],
  }).parts;
  stone.push(withTone(buildBlock([ow, 0.05, 0.6], [0, 0.025, 0]), -0.14));
  const numbered = p.model === "study" || p.model === "link";
  const markY = oh + 0.22;
  const sealY = big ? 2.36 : 1.71;
  for (const face of [-1, 1]) {
    const z = (v) => face * v;
    // Linteau à ressauts et cartouche encastré dans le basalte.
    stone.push(withTone(buildBlock([width - 0.04, 0.42, 0.12], [0, markY, z(0.31)]), 0.1));
    box(width - 0.08, 0.063, 0.065, 0, oh + 0.45, z(0.35), 0.17);
    plate(0, markY, z(0.38), width - 0.23, 0.282, 0.065, -0.44);
    const span = (width - 0.38 - (numbered ? 0.54 : 0.16)) / 2;
    for (const sign of [-1, 1]) inscription(sign * ((width - 0.38) / 2 - span / 2), markY, z(0.405), span);
    if (numbered) {
      // Chiffres gravés sur le cartouche, lisibles depuis les deux côtés.
      const digits = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgecd", "abc", "abcdefg", "abcdfg"];
      const segments = {
        a: [0, 1],
        b: [0.5, 0.5],
        c: [0.5, -0.5],
        d: [0, -1],
        e: [-0.5, -0.5],
        f: [-0.5, 0.5],
        g: [0, 0],
      };
      const text = String(p.number);
      for (let i = 0; i < text.length; i++)
        for (const key of digits[Number(text[i])]) {
          const [x, y] = segments[key];
          lightParts.push([
            buildBlock(
              [x ? 0.036 : 0.095, x ? 0.083 : 0.034, 0.014],
              [face * ((i - (text.length - 1) / 2) * 0.178 + x * 0.104), markY + y * 0.096, z(0.412)],
            ),
            FIXED,
          ]);
        }
    } else {
      const keystone = buildBlock([0.1, 0.1, 0.02])
        .rotateZ(Math.PI / 4)
        .translate(0, markY, z(0.414));
      lightParts.push([keystone, FIXED]);
    }
  }
  for (const sign of [-1, 1]) {
    const k = sign === -1 ? 0 : 1,
      x = (sign * half) / 2,
      rail = sign * (half + jamb / 2);
    const patina = rng.range(-0.09, 0.025);
    box(half, oh, 0.14, x, oh / 2, 0, -0.27, k);
    for (const face of [-1, 1]) {
      const z = (v) => face * v;
      // Montants, sabots et bandeau à 1,10 m, dans le prolongement du mur.
      box(0.068, oh, 0.07, sign * (half + 0.045), oh / 2, z(0.32), 0.14);
      for (const y of [0.15, oh - 0.15]) box(jamb - 0.018, 0.27, 0.12, rail, y, z(0.324), -0.12);
      box(jamb - 0.035, 0.242, 0.043, rail, 1.12, z(0.341), -0.5);
      inscription(rail, 1.1, z(0.365), jamb - 0.078);
      const panels = big
        ? [
            [0.12, 0.96],
            [1.27, sealY],
            [sealY + 0.055, oh - 0.13],
          ]
        : [
            [0.12, 0.96],
            [1.27, oh - 0.13],
          ];
      for (const [a, b] of panels) {
        plate(x, (a + b) / 2, z(0.093), half - 0.07, b - a, 0.09 * scale, patina + 0.15, k);
        plate(x, (a + b) / 2, z(0.128), half - 0.18, b - a - 0.12, 0.065 * scale, patina - 0.13, k);
      }
      for (const y of [0.99, 1.248]) box(half - 0.03, 0.042, 0.054, x, y, z(0.135), 0.18, k);
      inscription(x, 1.1, z(0.118), half - 0.14, k);
      box(0.057, oh - 0.08, 0.055, sign * 0.038, oh / 2, z(0.132), 0.17, k);
      // Frettes et rivets sur les bords extérieurs.
      for (const y of [0.22, oh - 0.21, sealY]) {
        box(half * 0.56, 0.104 * scale, 0.049, sign * half * 0.705, y, z(0.165), 0.04, k);
        for (const f of [0.53, 0.89]) box(PX, PX, 0.036, sign * half * f, y, z(0.201), 0.34, k);
      }
      // Le médaillon est scindé dans le plan du joint. Les deux demi-lunes
      // se rétractent indépendamment des vantaux pendant le déverrouillage.
      const angle = sign > 0 ? 0 : Math.PI;
      function arc(r0, r1, depth, start, end, n) {
        return arcBlock({
          r0: r0 * scale,
          r1: r1 * scale,
          a0: angle + start,
          a1: angle + end,
          z0: -0.014,
          z1: 0.014,
          segments: n,
        }).translate(0, sealY, z(depth));
      }
      metal.push([withTone(arc(0.012, 0.344, 0.194, -1.56, 1.56, 8), -0.42), k]);
      metal.push([withTone(arc(0.303, 0.35, 0.226, -1.56, 1.56, 8), 0.25), k]);
      metal.push([withTone(arc(0.02, 0.19, 0.218, -1.56, 1.56, 6), 0.07), k + 2]);
      for (const a of [-1, 0, 1]) lightParts.push([arc(0.227, 0.266, 0.224, a - 0.36, a + 0.36, 3), k]);
      const jewel = slantPlate(
        [
          [0, -0.11 * scale],
          [sign * 0.108 * scale, 0],
          [0, 0.11 * scale],
        ],
        -0.008,
        () => 0.008,
      );
      lightParts.push([jewel.translate(sign * 0.008, sealY, z(0.245)), k + 2]);
    }
  }
  const group = new THREE.Group();
  group.name = meta.name;
  const wall = new THREE.Mesh(
    mergeToned(stone),
    stoneMaterial(STONES.blackBasalt, { id: 20, seed: p.seed, grain: 0.06 }),
  );
  wall.name = "wall";
  wall.castShadow = wall.receiveShadow = true;
  group.add(wall);
  const level = { lit: 2, dim: 1, off: 0 }[p.glyphs];
  function assemble(entries, material, name) {
    const { geometry, partOf } = mergeParts(entries);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = name === "leaves";
    group.add(mesh);
    const rig = createRigidParts(geometry, partOf, 4);
    return (lock, slide) => {
      for (let k = 0; k < 2; k++) {
        const dir = k === 0 ? -1 : 1,
          dx = dir * (half + 0.05) * slide;
        rig.matrices[k].makeTranslation(dx, 0, 0);
        rig.matrices[k + 2].makeTranslation(dx + dir * lock * 0.167 * scale, 0, 0);
      }
      rig.apply();
      // Le jambage occulte le panneau même si le mur voisin est masqué en coupe.
      const pos = geometry.attributes.position;
      for (let i = 0; i < pos.count; i++)
        if (partOf[i] !== FIXED) pos.setX(i, THREE.MathUtils.clamp(pos.getX(i), -half - 0.1, half + 0.1));
    };
  }
  const leaves = assemble(
    metal,
    metalMaterial(METALS.patinatedBronze, { id: 21, tone: true, seed: p.seed, grain: 0.04 }),
    "leaves",
  );
  const glyphs = assemble(lightParts, glowMaterial("amber", { level, id: 22 }), "glow");
  let shown = -1;
  function pose(t) {
    if (t === shown) return;
    shown = t;
    const lock = THREE.MathUtils.smoothstep(t, 0, 0.24),
      slide = THREE.MathUtils.smoothstep(t, 0.24, 1);
    leaves(lock, slide);
    glyphs(lock, slide);
  }
  // Pilotage : l'état de départ vient du réglage ; open()/close() lancent le mouvement depuis l'heure partagée.
  const door = {
    opening: { width: ow, height: oh, x0: -ow / 2, x1: ow / 2 },
    duration: TRAVEL,
    openness: p.state === "open" ? 1 : 0,
    get blocking() {
      return this.openness < 0.85;
    },
    open() {
      tween = { from: door.openness, to: 1, start: sharedUniforms.uTime.value };
    },
    close() {
      tween = { from: door.openness, to: 0, start: sharedUniforms.uTime.value };
    },
    setOpen(t) {
      tween = null;
      cycling = false;
      door.openness = THREE.MathUtils.clamp(t, 0, 1);
      pose(door.openness);
    },
  };
  let tween = null;
  let cycling = p.state === "cycle";
  pose(door.openness);

  const baseUpdate = group.updateMatrixWorld.bind(group);
  let lastTime = -1;
  group.updateMatrixWorld = (force) => {
    const time = sharedUniforms.uTime.value;
    if (time !== lastTime) {
      lastTime = time;
      if (tween) {
        cycling = false;
        const k = Math.min(1, (time - tween.start) / (TRAVEL * Math.abs(tween.to - tween.from) || 1));
        door.openness = tween.from + (tween.to - tween.from) * k;
        if (k >= 1) tween = null;
      } else if (cycling) {
        // Boucle de 6 s : fermée, s'ouvre, ouverte, se ferme.
        const u = (time % 6) / 6;
        door.openness = u < 0.25 ? 0 : u < 0.5 ? (u - 0.25) * 4 : u < 0.75 ? 1 : 1 - (u - 0.75) * 4;
      }
      pose(door.openness);
    }
    baseUpdate(force);
  };

  group.userData.door = door;
  group.userData.asset = { id: meta.id, params: p };
  return group;
}
