// Portes de transit du Complexe. Le verrou se sépare avant le départ des deux panneaux.
// Le joint, les voyants et le bâti sont présents sur les deux faces.
import * as THREE from "three";
import { sharedUniforms } from "../../../engine/toon-material.js";
import { buildBlock } from "../../kit/geometry.js";
import {
  createRigidParts,
  glowMixMaterial,
  mergeParts,
  metalMaterial,
  slantPlate,
  withShade,
  withTone,
} from "../../kit/complex-parts.js";
import { resolveParams } from "../../kit/params.js";
import { createRng } from "../../kit/rng.js";
import { choiceParam, numberParam, seedParam, variantsOf } from "../../kit/variation.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

const TRAVEL = 1.25;
const params = {
  seed: seedParam("Découpe des tôles et disposition des évents."),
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
  light: choiceParam(
    "Signal",
    { auto: "Automatique", cyan: "Cyan", amber: "Ambre", alarm: "Rouge" },
    "Balisage du passage.",
  ),
  glyphs: choiceParam("Éclairage", { lit: "Actif", dim: "Veille", off: "Éteint" }, "Intensité des bandes de guidage."),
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
    "Sas de transit à double panneau escamotable. Une coque en titane clair protège les rails en graphite. Les mâchoires motorisées se rétractent avant le départ des panneaux. Des lignes lumineuses et un afficheur de secteur balisent le passage sur les deux faces.",
  tags: [
    "porte",
    "sas",
    "coulissante",
    "science-fiction",
    "voyant",
    "verrou",
    "le complexe",
    "animé",
    "pilotable",
    "intérieur",
    "door",
    "sliding door",
    "sci-fi",
    "airlock",
    "indoor",
    "animated",
  ],
  biomes: ["interior"],
  version: 2,
  added: "2026-11-17",
  units: "1 unité = 1 mètre. Origine au sol, au centre du passage. Les panneaux coulissent suivant x.",
  footprint: { radius: 2.1, height: 5.7 },
  animated: ["door", "glow"],
  params,
  variants: variantsOf("model", params.model),
};
const titanium = { ramp: ["#101623", "#263448", "#52647b", "#9eb4c3", "#e0eef0"], ink: "#090e19" };
const digits = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgecd", "abc", "abcdefg", "abcdfg"];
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
  const strip = (w, h, x, y, z, k = FIXED, level = 1) =>
    lightParts.push([withShade(buildBlock([w, h, 0.014], [x, y, z]), level), k]);
  // Coins tronqués, taillés dans l'épaisseur de la tôle.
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
  box(width, H - oh, 0.56, 0, (H + oh) / 2, 0, -0.28);
  box(ow, 0.038, 0.55, 0, 0.019, 0, -0.16);
  const ventCount = rng.int(3, 6);
  for (const face of [-1, 1]) {
    const z = (v) => face * v;
    plate(0, oh + 0.284, z(0.32), width - 0.04, 0.55, 0.13, 0.09);
    plate(0, oh + 0.265, z(0.355), ow * 0.93, 0.39, 0.09, -0.48);
    strip(ow * 0.62, 0.045, 0, oh + 0.108, z(0.38));
    const numbered = p.model === "study" || p.model === "link";
    if (numbered) {
      const chars = String(p.number).padStart(2, "0");
      const segs = { a: [0, 1], b: [0.5, 0.5], c: [0.5, -0.5], d: [0, -1], e: [-0.5, -0.5], f: [-0.5, 0.5], g: [0, 0] };
      for (let i = 0; i < 2; i++)
        for (const key of digits[Number(chars[i])]) {
          const [x, y] = segs[key];
          strip(
            x ? 0.028 : 0.096,
            x ? 0.087 : 0.028,
            face * ((i - 0.5) * 0.177 + x * 0.108),
            oh + 0.3 + y * 0.106,
            z(0.387),
          );
        }
    } else {
      for (let i = -1; i <= 1; i++) strip(0.12, 0.063, i * 0.17, oh + 0.31, z(0.39), FIXED, i === 0 ? 1 : 0);
    }
    const top = H - oh - 0.62;
    if (top > 0.16) {
      plate(0, H - top / 2, z(0.293), width - 0.08, top - 0.06, 0.16, -0.09);
      for (let i = 0; i < ventCount; i++)
        box(
          width * 0.46,
          0.036,
          0.03,
          0,
          H - top * 0.5 + (i - (ventCount - 1) / 2) * Math.min(0.1, top / (ventCount + 1)),
          z(0.327),
          -0.6,
        );
    }
  }
  for (const sign of [-1, 1]) {
    const k = sign === -1 ? 0 : 1,
      x = (sign * half) / 2,
      rail = sign * (half + jamb / 2);
    box(jamb, oh, 0.58, rail, oh / 2, 0, -0.34);
    box(half, oh, 0.14, x, oh / 2, 0, -0.38, k);
    const split = oh * rng.range(0.45, 0.5);
    for (const face of [-1, 1]) {
      const z = (v) => face * v;
      plate(rail, oh / 2, z(0.3), jamb - 0.032, oh - 0.04, 0.1, 0.17);
      box(0.105, oh * 0.72, 0.055, rail, oh * 0.52, z(0.33), -0.55);
      for (const y of [0.29, 0.75]) strip(0.081, oh * 0.245, rail, oh * y, z(0.367), FIXED, 0);
      for (const y of [0.1, 0.92]) plate(rail, oh * y, z(0.35), jamb * 0.96, 0.31 * scale, 0.06, -0.2);
      for (const [a, b] of [
        [0.06, split - 0.042],
        [split + 0.042, oh - 0.06],
      ]) {
        plate(x, (a + b) / 2, z(0.088), half - 0.075, b - a, 0.16 * scale, 0.21, k);
        plate(x, (a + b) / 2, z(0.117), half - 0.18, b - a - 0.16, 0.135 * scale, 0.025, k);
      }
      // Nervure extérieure et joint lumineux protégé par une gorge noire.
      box(0.072, oh * 0.89, 0.065, sign * (half - 0.086), oh / 2, z(0.14), -0.33, k);
      box(0.089, oh - 0.12, 0.06, sign * 0.05, oh / 2, z(0.137), -0.54, k);
      for (const y of [0.26, 0.74]) strip(0.062 * scale, oh * 0.34, sign * 0.053, y * oh, z(0.173), k);
      // Diagonales encastrées et repères de sens sur les deux panneaux.
      for (const row of [-1, 1]) {
        const y = oh * (0.5 + row * 0.245);
        const angle = sign * row * 0.54;
        const line = (w, h, depth) => buildBlock([w, h, 0.025]).rotateZ(angle).translate(x, y, z(depth));
        metal.push([withTone(line(half * 0.78, 0.124 * scale, 0.151), -0.51), k]);
        lightParts.push([withShade(line(half * 0.49, 0.052 * scale, 0.169), 0), k]);
      }
      for (let j = 0; j < 3; j++) {
        const slash = buildBlock([0.045, 0.16 * scale, 0.022]);
        slash.rotateZ(-sign * 0.51).translate(x + sign * (j - 1) * 0.088, 0.35 * scale, z(0.155));
        metal.push([withTone(slash, -0.4), k]);
      }
      // Mâchoires opposées. La course de déverrouillage précède celle des vantaux.
      const y = oh * 0.5;
      plate(sign * 0.22 * scale, y, z(0.165), 0.439 * scale, 0.48 * scale, 0.097 * scale, -0.46, k);
      plate(sign * 0.133 * scale, y, z(0.203), 0.266 * scale, 0.326 * scale, 0.057 * scale, 0.34, k + 2);
      strip(0.062 * scale, 0.16 * scale, sign * 0.071 * scale, y, z(0.234), k + 2);
    }
  }
  const group = new THREE.Group();
  group.name = meta.name;
  const signal = p.light === "auto" ? (p.model === "emergency" ? "alarm" : "cyan") : p.light;
  const level = { lit: 3, dim: 2, off: 0 }[p.glyphs];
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
  const panels = assemble(metal, metalMaterial(titanium, { id: 21, tone: true }), "leaves");
  const leds = assemble(
    lightParts,
    glowMixMaterial(
      [
        [signal, Math.max(0, level - 1)],
        [signal, level],
      ],
      { id: 22 },
    ),
    "glow",
  );
  let shown = -1;
  function pose(t) {
    if (t === shown) return;
    shown = t;
    const lock = THREE.MathUtils.smoothstep(t, 0, 0.24),
      slide = THREE.MathUtils.smoothstep(t, 0.24, 1);
    panels(lock, slide);
    leds(lock, slide);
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
