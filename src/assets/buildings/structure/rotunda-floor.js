// Sol rond du Complexe (fiches GAL-10 et ORA-01, docs/complexe/PIECES.md et SALLES.md), posé d'un bloc au centre
// d'une salle ronde, dessus au niveau des dalles (y = 0) :
// - rosace (la Rotonde, Ø 14 m) : deux couronnes de secteurs de basalte (12 dedans, 24 dehors, joints décalés) sur un lit
//   de bronze qui affleure dans les joints, une ligne de glyphes autour de la rosace, et au centre une rosace de laiton
//   de Ø 4 m gravée de cercles et de six flèches qui montrent les six portes ;
// - annulaire (la salle de l'Oracle) : neuf anneaux concentriques de 3 m au bord, découpés en secteurs de 15° aux joints
//   décalés d'un anneau à l'autre, des glyphes radiaux ambre sur un secteur sur quatre des anneaux impairs ; le centre
//   reste vide (le socle de l'Oracle s'y pose).
// Usure : neuve, ou usée (les secteurs qui mènent aux portes plus clairs, écaillures). Glyphes allumés, en veille ou
// éteints.
//
// 3 draw calls : pierre (tons par sommet), bronze et laiton (lit des joints, rosace), lueur des glyphes.

import * as THREE from "three";
import { buildBlock, buildLathe } from "../../kit/geometry.js";
import { METALS, STONES } from "../../kit/palettes.js";
import {
  PX, arcBlock, glowMaterial, glyphStrip, mergeToned, metalMaterial, stoneMaterial, withTone,
} from "../../kit/complex-parts.js";
import { resolveParams } from "../../kit/params.js";
import { createRng } from "../../kit/rng.js";
import { choiceParam, glowParam, numberParam, seedParam, stoneParam } from "../../kit/variation.js";

export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

const THICK = 0.25;
const MODELS = { rosette: "Rosace (Rotonde)", annular: "Anneaux de glyphes (Oracle)" };
const WEARS = { new: "Neuve", worn: "Usée (passages vers les portes)" };
const GLYPHS = { lit: "Allumés", dim: "En veille", off: "Éteints" };
const LEVELS = { lit: 2, dim: 1, off: 0 };

const params = {
  seed: seedParam("Change le ton de chaque secteur, les fissures et écaillures, les glyphes, les marques gravées de la rosace."),
  model: choiceParam("Modèle", MODELS, "Rosace de la Rotonde (couronnes de basalte, rosace de laiton à six flèches) ou sol de l'Oracle (neuf anneaux de secteurs, glyphes radiaux, centre vide)."),
  radius: numberParam("Rayon", 7, 4, 12, "Rayon du sol (7 m pour la Rotonde, 10,2 m pour l'Oracle).", { step: 0.1, unit: "m" }),
  doors: { type: "int", default: 6, min: 0, max: 8, label: "Portes", description: "Rosace : nombre de flèches gravées (et de passages usés), une par porte, réparties autour ; la première vers +z." },
  wear: choiceParam("Usure", WEARS, "Neuve, ou usée : les secteurs qui mènent aux portes plus clairs, écaillures."),
  glyphs: choiceParam("Glyphes", GLYPHS, "Les glyphes du sol : allumés, en veille ou éteints."),
  glow: glowParam("Couleur des glyphes (ambre ; cyan près des artefacts)."),
  stone: stoneParam("Pierre des secteurs.", { only: ["blackBasalt", "smoked"] }),
};

export const meta = {
  id: "buildings/structure/rotunda-floor",
  name: "Sol de rotonde",
  nameEn: "Rotunda floor",
  category: "buildings",
  subcategory: "structure",
  description:
    "Sol rond du Complexe : couronnes de secteurs de basalte sur un lit de bronze qui affleure dans les joints. Rosace " +
    "de la Rotonde (Ø 14 m, rosace de laiton de Ø 4 m gravée de six flèches vers les portes, ligne de glyphes) ou sol " +
    "de l'Oracle (neuf anneaux de secteurs de 15°, glyphes radiaux ambre, centre vide) ; neuve ou usée. Fiches GAL-10, " +
    "ORA-01.",
  tags: [
    "sol", "dallage", "rosace", "rotonde", "salle ronde", "secteurs", "anneaux", "laiton", "bronze", "basalte", "glyphes",
    "flèches", "le complexe", "complexe", "ancien-tech", "lumineux", "intérieur",
    "floor", "paving", "rosette", "rotunda", "round hall", "sectors", "rings", "brass", "glyphs", "arrows",
    "ancient complex", "ancient-tech", "glowing", "indoor", "procedural",
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-12-11",
  units: "1 unité = 1 mètre ; origine au centre, sous le sol : dessus en y = 0,25 (le monde le pose en y = −0,25, au niveau du dessus des dalles)",
  footprint: { radius: 7, height: 0.35 },
  animated: [],
  params,
  variants: [
    { id: "rosette", name: "Rosace (Rotonde)", params: { model: "rosette" } },
    { id: "rosette-worn", name: "Rosace usée", params: { model: "rosette", wear: "worn" } },
    { id: "annular", name: "Anneaux de l'Oracle", params: { model: "annular", radius: 10.2 } },
  ],
};

/**
 * Crée le sol rond.
 * @param {{seed?: number, model?: string, radius?: number, doors?: number, wear?: string, glyphs?: string,
 *   glow?: string, stone?: string}} [given]
 * @returns {THREE.Group} `userData.floor` : { radius, inner, doors: angles des flèches (radians, 0 = +z, vers +x) }
 */
export function create(given = {}) {
  const p = resolveParams(meta.params, given);
  const stone = STONES[p.stone];
  const rng = createRng(p.seed * 7919 + 17);
  const glyphRng = createRng(p.seed * 15485863 + 3);
  const R = p.radius;
  const worn = p.wear === "worn";
  const stoneParts = [];
  const metalParts = [];
  const glowParts = [];
  const gap = PX / 2;

  // Angles des portes (0 = +z, vers +x) ; un secteur centré sur chacune.
  const doorCount = p.model === "rosette" ? p.doors : 0;
  const doors = Array.from({ length: doorCount }, (_, i) => (i / doorCount) * Math.PI * 2);
  const nearDoor = (az, width) => doors.some((d) => Math.abs(Math.atan2(Math.sin(az - d), Math.cos(az - d))) < width);

  // Secteur de pierre de r0 à r1, d'azimut b0 à b1 (0 = +z, vers +x), dessus en y = 0.
  // arcBlock travaille dans le plan xy (angle 0 = +x, sens trigonométrique) : on le couche, puis on le tourne.
  const sector = (r0, r1, b0, b1, tone) => {
    const span = b1 - b0;
    const inner = span - (gap * 2) / r1;
    const g = arcBlock({ r0: r0 + gap, r1: r1 - gap, a0: 0, a1: inner, z0: 0, z1: THICK - 0.02, segments: Math.max(1, Math.ceil((span * r1) / 1.4)) });
    g.rotateX(Math.PI / 2); // plan xy → plan xz : le bloc pend sous y = 0
    // Après la rotation, l'angle a va de +x vers +z : azimut b (de +z vers +x) = π/2 − a, donc de π/2 − inner à π/2.
    g.rotateY(b0 + gap / r1 - Math.PI / 2 + inner);
    stoneParts.push(withTone(g, tone));
  };

  // Lit de bronze sous tout le sol : il affleure dans les joints (un pixel plus bas que la pierre).
  const inner = p.model === "annular" ? 3 : 0;
  const bed = buildLathe([[inner, -THICK], [R, -THICK], [R, -0.025], [inner, -0.025]], { segments: 48, facets: true });
  metalParts.push(withTone(bed, -0.15));

  const crack = (r0, r1, b0, b1) => {
    // Fissure : deux ou trois traits d'un pixel, un cran plus sombres, à peine en relief.
    let r = rng.range(r0 + 0.2, r1 - 0.2), b = rng.range(b0 + 0.05, b1 - 0.05);
    for (let k = 0; k < rng.int(2, 3); k++) {
      const len = rng.range(0.25, 0.6);
      const dir = rng.range(-1, 1);
      const x = Math.sin(b) * r, z = Math.cos(b) * r;
      stoneParts.push(withTone(buildBlock([PX * 0.8, 0.008, len], [x, 0.004, z], [0, b + dir, 0]), -0.4));
      b += (len / r) * Math.sin(dir) * 0.8;
      r += len * 0.6 * Math.cos(dir);
      if (r > r1 - 0.1) break;
    }
  };

  if (p.model === "rosette") {
    const rose = 2;
    const mid = (rose + R) / 2 + 0.25;
    const ringTone = (az, r0) => rng.range(-0.08, 0.08) + (worn && nearDoor(az, r0 < mid ? 0.32 : 0.16) ? 0.16 : 0);
    const off = doorCount ? Math.PI / 24 : 0; // secteurs centrés sur les portes
    for (const [r0, r1, count, shift] of [[rose + 0.12, mid, 12, -Math.PI / 12], [mid, R, 24, -off]]) {
      for (let i = 0; i < count; i++) {
        const b0 = shift + (i / count) * Math.PI * 2, b1 = shift + ((i + 1) / count) * Math.PI * 2;
        const center = (b0 + b1) / 2;
        sector(r0, r1, b0, b1, ringTone(center, r0));
        if (rng.chance(worn ? 0.35 : 0.12)) crack(r0, r1, b0, b1);
      }
    }
    // Ligne de glyphes autour de la rosace, sur la couronne de pierre (couchée, lue depuis le centre).
    const circ = 2 * Math.PI * (rose + 0.35);
    const pieces = 12;
    for (let i = 0; i < pieces; i++) {
      const b = (i / pieces) * Math.PI * 2 + Math.PI / 12;
      const strip = glyphStrip(glyphRng, { length: circ / pieces - 0.25, rows: 2 });
      strip.rotateX(-Math.PI / 2); // couché, face vers le haut
      strip.translate(0, 0, rose + 0.3);
      strip.rotateY(b);
      glowParts.push(strip);
    }

    // Rosace de laiton : disque bombé d'un pixel, deux cercles gravés, six flèches, moyeu.
    const brass = 0.12;
    metalParts.push(withTone(buildLathe([[0, -0.03], [rose, -0.03], [rose, 0.01], [rose - 0.15, 0.02], [0, 0.03]], { segments: 32, facets: true }), (x, y, z) => brass + 0.05 * (1 - Math.hypot(x, z) / rose)));
    for (const [r, t] of [[rose - 0.25, -0.35], [rose * 0.55, -0.3], [0.32, -0.25]]) {
      metalParts.push(withTone(buildLathe([[r - PX * 0.5, 0.025], [r + PX * 0.5, 0.025], [r + PX * 0.5, 0.034], [r - PX * 0.5, 0.034]], { segments: 32, facets: true }), t));
    }
    for (const d of doors) {
      // Flèche : hampe du cercle intérieur au bord, pointe en chevron, empennage de deux traits.
      const s = Math.sin(d), c = Math.cos(d);
      const at = (r, side = 0) => [s * r + c * side, c * r - s * side];
      const line = (a, b, tone = -0.4) => {
        const ax = a[0], az = a[1], bx = b[0], bz = b[1];
        const len = Math.hypot(bx - ax, bz - az);
        metalParts.push(withTone(buildBlock([PX * 0.9, 0.012, len], [(ax + bx) / 2, 0.03, (az + bz) / 2], [0, Math.atan2(bx - ax, bz - az), 0]), tone));
      };
      line(at(0.45), at(rose - 0.32));
      line(at(rose - 0.32), at(rose - 0.62, 0.2));
      line(at(rose - 0.32), at(rose - 0.62, -0.2));
      line(at(0.55), at(0.42, 0.12), -0.3);
      line(at(0.55), at(0.42, -0.12), -0.3);
    }
    // Marques gravées de la graine : un petit glyphe entre deux flèches, ici ou là.
    for (let i = 0; i < Math.max(1, doorCount); i++) {
      if (!rng.chance(0.5)) continue;
      const b = ((i + 0.5) / Math.max(1, doorCount)) * Math.PI * 2;
      const r = rng.range(0.8, 1.4);
      metalParts.push(withTone(buildBlock([PX * 3, 0.01, PX], [Math.sin(b) * r, 0.03, Math.cos(b) * r], [0, b + Math.PI / 2, 0]), -0.35));
    }
    metalParts.push(withTone(buildLathe([[0, 0.02], [0.18, 0.02], [0.18, 0.05], [0.1, 0.07], [0, 0.07]], { segments: 12, facets: true }), 0.2)); // moyeu
  } else {
    // Oracle : neuf anneaux, secteurs de 15° décalés d'un demi-secteur d'un anneau à l'autre.
    const rings = 9;
    const w = (R - inner) / rings;
    for (let k = 0; k < rings; k++) {
      const r0 = inner + k * w, r1 = r0 + w;
      const shift = k % 2 ? Math.PI / 24 : 0;
      for (let i = 0; i < 24; i++) {
        const b0 = shift + (i / 24) * Math.PI * 2, b1 = b0 + Math.PI / 12;
        const tone = rng.range(-0.07, 0.07) + (worn ? -0.04 * (k / rings) : 0);
        sector(r0, r1, b0, b1, tone);
        if (rng.chance(worn ? 0.12 : 0.04)) crack(r0, r1, b0, b1);
        // Glyphes radiaux : un secteur sur trois des anneaux impairs.
        if (k % 2 === 1 && (i + k) % 4 === 0) {
          const strip = glyphStrip(glyphRng, { length: w - 0.24, rows: 2 });
          strip.rotateX(-Math.PI / 2);
          strip.rotateY(Math.PI / 2); // le long du rayon
          strip.translate(0, 0, (r0 + r1) / 2);
          strip.rotateY((b0 + b1) / 2);
          glowParts.push(strip);
        }
      }
    }
    // Bord intérieur : une bague de bronze autour du vide central.
    metalParts.push(withTone(buildLathe([[inner - 0.12, -0.2], [inner + 0.02, -0.2], [inner + 0.02, 0.03], [inner - 0.12, 0.03]], { segments: 32, facets: true }), 0.1));
  }

  // Le sol se pose comme les dalles : construit autour de y = 0 (dessus), il est remonté de son épaisseur ; le monde
  // le pose en y = −0,25.
  for (const list of [stoneParts, metalParts, glowParts]) for (const g of list) g.translate(0, THICK, 0);

  const group = new THREE.Group();
  group.name = meta.name;
  const stoneMesh = new THREE.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: rng.int(0, 96), id: 20, grain: 0.06 }));
  stoneMesh.name = "floor";
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  const metal = new THREE.Mesh(mergeToned(metalParts), metalMaterial(METALS.blackenedBrass, { id: 22, tone: true }));
  metal.name = "brass";
  metal.receiveShadow = true;
  group.add(metal);
  if (glowParts.length) {
    const glyphs = new THREE.Mesh(mergeToned(glowParts), glowMaterial(p.glow, { level: LEVELS[p.glyphs], id: 21 }));
    glyphs.name = "glyphs";
    group.add(glyphs);
  }

  group.userData.asset = { id: meta.id, params: p };
  group.userData.floor = { radius: R, inner, doors };
  return group;
}
