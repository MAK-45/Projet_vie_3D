// Fenêtre d'observation intérieure du Complexe (fiche GAL-03, docs/complexe/PIECES.md ; aussi la grande fenêtre de la
// cabine de contrôle de la salle de la Porte, E10-04) : percée dans son pan de mur, comme les portes. Un cadre de bronze
// riveté sur un appui de pierre fumée, un verre épais en trame (on devine la salle derrière) avec un reflet d'un pixel,
// et des volets de laiton en lames qui coulissent sur des rails et s'empilent de part et d'autre. Elle donne toujours sur l'intérieur d'une
// salle d'étude, jamais vers le dehors.
//
// - standard : 1,2 × 0,8 m, appui à 1,4 m (au-dessus du bandeau de glyphes), pan de mur de 2 m ;
// - cabine : 4,0 × 1,5 m en trois vitres, appui à 1,0 m, pan de mur de 5 m, sans bandeau (paroi de la cabine).
// Volets ouverts, mi-clos ou fermés, pilotables (`userData.window.setShutters(t)`, 0 ouvert → 1 fermé). Option
// `backlight` : la lueur ambre des consoles de la salle derrière le verre.
//
// 3 draw calls : pierre (tons par sommet), bronze et laiton (cadre fixe, volets mobiles dans le même maillage), verre
// et glyphes (lueurs en trame : le verre ne couvre qu'une part des pixels).

import * as THREE from "three";
import { createToonMaterial, sharedUniforms } from "../../../engine/toon-material.js";
import { buildBlock } from "../../kit/geometry.js";
import { GLASSES, GLOWS, METALS, STONES } from "../../kit/palettes.js";
import {
  PX, buildMasonry, createRigidParts, glyphStrip, mergeParts, mergeToned, metalMaterial, rivetRow, stoneMaterial, withShade,
  withTone,
} from "../../kit/complex-parts.js";
import { resolveParams } from "../../kit/params.js";
import { createRng } from "../../kit/rng.js";
import { choiceParam, numberParam, seedParam, stoneParam, variantsOf } from "../../kit/variation.js";

export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

const DEPTH = 0.6;
const BAND = { y0: 1.0, y1: 1.25 };
const MODELS = {
  standard: { label: "Fenêtre d'observation (1,2 × 0,8 m)", w: 1.2, h: 0.8, sill: 1.4, module: 2, panes: 1, band: true },
  cabin: { label: "Fenêtre de cabine (4,0 × 1,5 m)", w: 4.0, h: 1.5, sill: 1.0, module: 5, panes: 3, band: false },
};
const SHUTTERS = { open: "Volets ouverts", half: "Volets mi-clos", closed: "Volets fermés", cycle: "S'ouvrent et se ferment en boucle" };
const CLOSED = { open: 0, half: 0.5, closed: 1, cycle: 0 };
const BACKLIGHTS = { off: "Salle sombre derrière", amber: "Lueur ambre des consoles" };
const GLYPHS = { lit: "Allumés", dim: "En veille", off: "Éteints" };
const LEVELS = { lit: 2, dim: 1, off: 0 };
const SLIDE = 1.2; // durée d'une course de volet (s)

const params = {
  seed: seedParam("Change l'appareil du mur, les glyphes du bandeau, les tons du cadre, le reflet du verre, l'usure du laiton."),
  model: choiceParam("Modèle", Object.fromEntries(Object.entries(MODELS).map(([k, v]) => [k, v.label])), "Fenêtre d'observation de la galerie (1,2 × 0,8 m) ou grande fenêtre de la cabine de contrôle (4,0 × 1,5 m, trois vitres)."),
  shutters: choiceParam("Volets", SHUTTERS, "Volets de laiton ouverts, mi-clos ou fermés, ou qui coulissent en boucle (pour les regarder). Pilotable : group.userData.window."),
  backlight: choiceParam("Derrière", BACKLIGHTS, "La salle derrière le verre : sombre, ou éclairée par la lueur ambre de ses consoles."),
  glyphs: choiceParam("Glyphes", GLYPHS, "Le bandeau de glyphes du pan de mur (fenêtre d'observation) : allumé, en veille ou éteint."),
  height: numberParam("Hauteur du mur", 4, 3, 8, "Hauteur du pan de mur autour de la fenêtre (4 m dans la galerie, 3 m pour la cabine).", { step: 0.5, unit: "m" }),
  stone: stoneParam("Pierre du mur.", { only: ["blackBasalt", "smoked"] }),
};

export const meta = {
  id: "buildings/structure/observation-window",
  name: "Fenêtre d'observation",
  nameEn: "Observation window",
  category: "buildings",
  subcategory: "structure",
  description:
    "Fenêtre intérieure du Complexe percée dans son pan de mur : cadre de bronze riveté, appui de pierre fumée, verre " +
    "épais en trame avec un reflet d'un pixel, deux volets de laiton qui coulissent sur leurs rails. Fenêtre de galerie " +
    "(1,2 × 0,8 m) ou de cabine (4,0 × 1,5 m, trois vitres) ; volets ouverts, mi-clos, fermés ou pilotés ; salle sombre " +
    "ou éclairée derrière. Fiche GAL-03 (et la fenêtre de E10-04).",
  tags: [
    "fenêtre", "fenêtre d'observation", "hublot", "volets", "volets coulissants", "verre", "bronze", "laiton", "glyphes",
    "cabine de contrôle", "le complexe", "complexe", "ancien-tech", "modulaire", "animé", "pilotable", "intérieur",
    "window", "observation window", "sliding shutters", "glass", "dithered glass", "brass", "control cabin",
    "ancient complex", "ancient-tech", "modular", "animated", "scriptable", "indoor", "procedural",
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-12-11",
  units:
    "1 unité = 1 mètre ; origine au sol, au milieu du pan de mur ; le mur suit l'axe x (2 m, 5 m pour la cabine), " +
    "face avant (cadre, volets) en +z ; la salle observée est derrière, en −z",
  footprint: { radius: 2.6, height: 4 },
  animated: ["shutters"],
  params,
  variants: [
    ...variantsOf("model", params.model),
    { id: "closed", name: "Volets fermés", params: { shutters: "closed" } },
    { id: "lit", name: "Salle éclairée derrière", params: { backlight: "amber", shutters: "half" } },
  ],
};

/**
 * Crée la fenêtre dans son pan de mur.
 * @param {{seed?: number, model?: string, shutters?: string, backlight?: string, glyphs?: string, height?: number,
 *   stone?: string}} [given]
 * @returns {THREE.Group} `userData.window` : { setShutters(t), slideTo(t), closed, opening: { width, height, sill } }
 */
export function create(given = {}) {
  const p = resolveParams(meta.params, given);
  const spec = MODELS[p.model];
  const stone = STONES[p.stone];
  const rng = createRng(p.seed * 7919 + 17);
  const masonryRng = createRng(p.seed * 104729 + 71);
  const glyphRng = createRng(p.seed * 15485863 + 3);
  const W = spec.module;
  const H = Math.max(p.height, spec.sill + spec.h + 0.8);
  const ow = spec.w, oh = spec.h, y0 = spec.sill, y1 = spec.sill + spec.h;
  const front = DEPTH / 2;
  const frame = 0.1; // largeur du cadre de bronze

  // --- Mur percé ; appui de pierre fumée (plus clair dessus, usé au milieu).
  const holes = [{ x0: -ow / 2 - frame, x1: ow / 2 + frame, y0: y0 - frame, y1: y1 + frame }];
  const masonry = buildMasonry(masonryRng, { width: W, height: H, depth: DEPTH, holes, band: spec.band ? BAND : null });
  const stoneParts = masonry.parts;
  stoneParts.push(withTone(buildBlock([ow + frame * 2 + 0.24, 0.12, DEPTH + 0.14], [0, y0 - frame - 0.06, 0.07]), (x, y, z, nx, ny) => (ny > 0.5 ? 0.2 - 0.12 * Math.max(0, 1 - Math.abs(x) / (ow / 2)) : 0.04)));
  // Embrasure : l'intérieur de la baie (tableau), un cran plus sombre, pour que la fenêtre ait de l'épaisseur.
  for (const s of [-1, 1]) stoneParts.push(withTone(buildBlock([0.02, oh + frame * 2, DEPTH], [s * (ow / 2 + frame - 0.01), (y0 + y1) / 2, 0]), -0.3));
  stoneParts.push(withTone(buildBlock([ow + frame * 2, 0.02, DEPTH], [0, y1 + frame - 0.01, 0]), -0.35));

  // --- Bronze : cadre riveté au nu du mur, meneaux (cabine), rails haut et bas des volets.
  const fixed = [];
  const fz = front + 0.03;
  const bar = (w, h, x, y, z = fz, d = 0.08, tone = 0) => fixed.push(withTone(buildBlock([w, h, d], [x, y, z]), tone));
  bar(ow + frame * 2, frame, 0, y1 + frame / 2);
  bar(ow + frame * 2, frame, 0, y0 - frame / 2, fz, 0.08, -0.05);
  for (const s of [-1, 1]) bar(frame, oh, s * (ow / 2 + frame / 2), (y0 + y1) / 2);
  const paneW = ow / spec.panes;
  for (let i = 1; i < spec.panes; i++) bar(PX * 1.5, oh, -ow / 2 + paneW * i, (y0 + y1) / 2, 0, 0.1, -0.05);
  for (const y of [y1 + frame / 2, y0 - frame / 2]) {
    fixed.push(withTone(rivetRow([-ow / 2 - frame / 2, y, fz + 0.045], [ow / 2 + frame / 2, y, fz + 0.045], { spacing: 0.3 }), 0.3));
  }
  // Volets télescopiques : de chaque côté, `n` lames qui couvrent la moitié de la baie fermées, et s'empilent ouvertes
  // sur le bout du pan de mur (le mur n'a pas la place d'un volet d'une pièce). Rails de la largeur du pan de mur.
  const half = ow / 2 + frame;
  const n = Math.max(2, Math.ceil(half / (W / 2 - half + frame * 0.8)));
  const leafW = half / n;
  const stackEnd = Math.min(W / 2 - 0.04, half + leafW * 0.9);
  const rz = front + 0.12;
  const railL = stackEnd * 2 + 0.04;
  for (const [y, h] of [[y1 + frame + 0.05, 0.05], [y0 - frame - 0.16, 0.04]]) {
    fixed.push(withTone(buildBlock([railL, h, 0.05 + n * 0.015], [0, y, rz + n * 0.0075]), 0.15));
    for (const s of [-1, 1]) fixed.push(withTone(buildBlock([0.05, h + 0.06, 0.1], [s * (railL / 2 - 0.03), y, front + 0.05]), -0.1));
  }

  // --- Lames de laiton (pièces mobiles 0..2n−1) : plaque, une traverse, poignée d'un pixel sur la lame du milieu ;
  // construites fermées. Chaque lame a son plan, pour coulisser devant sa voisine.
  const leaves = [];
  const shifts = [];
  const ly = (y0 + y1) / 2, lh = oh + frame * 2 + 0.06;
  for (const [side, s] of [[0, -1], [1, 1]]) {
    for (let k = 0; k < n; k++) {
      const cx = s * (k + 0.5) * leafW;
      const z = rz + 0.03 + (n - 1 - k) * 0.015;
      const tone = 0.22 + rng.range(-0.06, 0.06);
      const parts = [
        withTone(buildBlock([leafW - 0.01, lh, PX * 0.4], [cx, ly, z]), (x, y) => tone - 0.12 * THREE.MathUtils.smoothstep(y, ly, ly + lh / 2)),
        withTone(buildBlock([leafW - 0.05, PX, PX * 0.3], [cx, ly - lh / 4, z + PX * 0.35]), tone - 0.25),
      ];
      if (k === 0) parts.push(withTone(buildBlock([PX, 0.14, PX], [cx - s * (leafW / 2 - 0.06), ly, z + PX * 0.6]), tone + 0.15));
      const id = side * n + k;
      leaves.push(...parts.map((g) => [g, id]));
      shifts[id] = s * (stackEnd - leafW / 2 - (k + 0.5) * leafW);
    }
  }
  const { geometry: metalGeometry, partOf } = mergeParts([...fixed.map((g) => [g, 255]), ...leaves]);

  // --- Verre et glyphes (une matière de lueur en trame) : 0 verre sombre, 1 verre, 2 reflet, 3 glyphes.
  const lit = p.backlight === "amber";
  const glassRamp = lit ? GLOWS.amber.ramp : GLASSES.smoky.ramp;
  const glyphColor = GLOWS.amber.ramp[LEVELS[p.glyphs]];
  const shadeRamp = [glassRamp[lit ? 1 : 0], glassRamp[lit ? 2 : 1], lit ? GLOWS.amber.ramp[3] : GLASSES.clear.ramp[3], glyphColor];
  const glowParts = [];
  const cover = (g, value) => {
    g.setAttribute("aCover", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(value), 1));
    return g;
  };
  for (let i = 0; i < spec.panes; i++) {
    const cx = -ow / 2 + paneW * (i + 0.5);
    // Verre : un aplat sombre en bas, plus clair en haut (deux bandes), d'une pane à l'autre un peu décalé.
    const split = y0 + oh * rng.range(0.35, 0.55);
    glowParts.push(cover(withShade(buildBlock([paneW - 0.02, split - y0, 0.04], [cx, (y0 + split) / 2, 0.02]), 0, 4), lit ? 0.75 : 0.55));
    glowParts.push(cover(withShade(buildBlock([paneW - 0.02, y1 - split, 0.04], [cx, (split + y1) / 2, 0.02]), 1, 4), lit ? 0.8 : 0.45));
    // Reflet d'un pixel en biais, en haut à gauche de la vitre.
    const rx = cx - paneW / 2 + 0.12 + rng.range(0, 0.1), ry = y1 - 0.12;
    for (let k = 0; k < 3; k++) glowParts.push(cover(withShade(buildBlock([PX, PX, 0.01], [rx + k * PX, ry - k * PX, 0.045]), 2, 4), 1));
  }
  if (spec.band) {
    for (const s of [-1, 1]) {
      const a = s < 0 ? -W / 2 : ow / 2 + frame, b = s < 0 ? -ow / 2 - frame : W / 2;
      if (b - a < 0.25) continue;
      const strip = glyphStrip(glyphRng, { length: b - a - 0.1, rows: 2 });
      strip.translate((a + b) / 2, 1.1 - PX, masonry.bandFace);
      glowParts.push(cover(withShade(strip, 3, 4), 1));
    }
  }

  const group = new THREE.Group();
  group.name = meta.name;
  const stoneMesh = new THREE.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: rng.int(0, 96), id: 20, grain: 0.06 }));
  stoneMesh.name = "wall";
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);

  const metalMesh = new THREE.Mesh(metalGeometry, metalMaterial(METALS.patinatedBronze, { id: 22, tone: true }));
  metalMesh.name = "frame";
  metalMesh.castShadow = true;
  metalMesh.receiveShadow = true;
  group.add(metalMesh);

  const glass = new THREE.Mesh(
    mergeToned(glowParts),
    createToonMaterial({ ramp: shadeRamp, steps: [0.25, 0.5, 0.75], unlit: true, shade: true, dither: true, emissive: lit ? 0.001 : 0, glow: false, outline: false, id: 23 }),
  );
  glass.name = "glass";
  group.add(glass);

  // --- Volets : 0 ouverts (rangés de part et d'autre de la baie) → 1 fermés (bord à bord au milieu).
  const rigid = createRigidParts(metalGeometry, partOf, n * 2);
  const state = { closed: -1, target: CLOSED[p.shutters], from: 0, start: 0, moving: false };
  const setShutters = (t) => {
    t = THREE.MathUtils.clamp(t, 0, 1);
    if (t === state.closed) return;
    state.closed = t;
    shifts.forEach((shift, id) => rigid.matrices[id].makeTranslation(shift * (1 - t), 0, 0));
    rigid.apply();
  };
  setShutters(state.target);
  const control = {
    setShutters(t) {
      state.moving = false;
      setShutters(t);
    },
    /** Fait coulisser les volets jusqu'à `t` (0 ouverts, 1 fermés) en un peu plus d'une seconde. */
    slideTo(t) {
      state.from = state.closed;
      state.target = THREE.MathUtils.clamp(t, 0, 1);
      state.start = sharedUniforms.uTime.value;
      state.moving = true;
    },
    get closed() {
      return state.closed;
    },
    opening: { width: ow, height: oh, sill: y0 },
  };
  // En boucle (pour la regarder) : 4 s ouverts, course, 3 s fermés, course. Le temps partagé avance par crans.
  let last = -1;
  const baseUpdate = group.updateMatrixWorld.bind(group);
  group.updateMatrixWorld = (force) => {
    const time = sharedUniforms.uTime.value;
    if (time !== last) {
      last = time;
      animate(time);
    }
    baseUpdate(force);
  };
  const animate = (time) => {
    if (p.shutters === "cycle") {
      const t = time % 10;
      setShutters(t < 4 ? 0 : t < 4 + SLIDE ? smooth((t - 4) / SLIDE) : t < 7 + SLIDE ? 1 : t < 7 + SLIDE * 2 ? 1 - smooth((t - 7 - SLIDE) / SLIDE) : 0);
    } else if (state.moving) {
      const k = Math.min(1, (time - state.start) / SLIDE);
      setShutters(state.from + (state.target - state.from) * smooth(k));
      if (k >= 1) state.moving = false;
    }
  };

  group.userData.asset = { id: meta.id, params: p };
  group.userData.window = control;
  return group;
}

const smooth = (t) => t * t * (3 - 2 * t);
