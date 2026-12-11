// Travée de la Grande Galerie du Complexe (fiches GAL-01 et GAL-14, docs/complexe/PIECES.md) : 4 m de galerie, deux
// murs de basalte appareillé, le bandeau de glyphes ambre à 1,10 m qui dessine la perspective, une corniche à la
// naissance de la voûte en berceau, et tous les 4 m une nervure de bronze rivetée qui monte le long des murs puis
// traverse la voûte. Deux chemins de câbles courent sur chaque mur (goulotte ouverte, câbles de cuivre et gaines
// noires, colliers de cuir).
//
// - galerie : 4 m de large entre les murs, naissance à 4 m, berceau plein cintre jusqu'à 6 m ; goulottes à 3,3 et
//   3,7 m (au-dessus du linteau des portes ; l'applique de la travée pend dessous, à 2,6 m) ;
// - liaison (GAL-14) : 3 m de large, basalte nu sans bandeau, naissance à 3 m, faîte à 4,5 m ; une goulotte à 2,6 m.
//
// Réglage `part` pour les mondes et la vue en coupe : la travée entière (pour la regarder), un mur seul (origine au
// pied du mur, face vers +z, comme le module de mur) ou la voûte seule (masquée en vue en coupe). Réglage `opening` :
// un mur percé au milieu d'une baie de 2 m où se pose une porte d'étude (`complex-door`, 2 m de large).
// Salissure : propre, poussiéreuse (poussière claire au pied, écaillures), tachée (coulures sous les goulottes, suie).
//
// 3 draw calls : pierre (tons par sommet), lueur des glyphes, bronze (nervure, goulottes, câbles).

import * as THREE from "three";
import { buildBlock } from "../../kit/geometry.js";
import { METALS, STONES } from "../../kit/palettes.js";
import {
  PX, arcBlock, barrelVoussoirs, beam, buildMasonry, glowMaterial, glyphStrip, mergeToned, metalMaterial, rivetRow,
  stoneMaterial, withTone,
} from "../../kit/complex-parts.js";
import { resolveParams } from "../../kit/params.js";
import { createRng } from "../../kit/rng.js";
import { choiceParam, glowParam, seedParam, stoneParam, variantsOf } from "../../kit/variation.js";

export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

const DEPTH = 0.6;
const LENGTH = 4;
const BAND = { y0: 1.0, y1: 1.25 }; // même assise que les murs et les portes : les glyphes se raccordent
const DOOR = 2; // largeur de la baie : une porte d'étude et son pan de mur
const MODELS = {
  gallery: { label: "Galerie (4 × 6 m, voûte en berceau)", width: 4, spring: 4, trays: [3.3, 3.7], band: true },
  link: { label: "Couloir de liaison (3 × 4,5 m, basalte nu)", width: 3, spring: 3, trays: [2.6], band: false },
};
const PARTS = { section: "Travée en coupe (maquette)", bay: "Travée entière", wall: "Un mur", vault: "La voûte" };
const OPENINGS = { none: "Mur plein", door: "Baie de porte au milieu" };
const GRIMES = { clean: "Propre", dusty: "Poussiéreuse", stained: "Tachée (coulures, suie)" };
const GLYPHS = { lit: "Allumés", dim: "En veille", off: "Éteints" };
const LEVELS = { lit: 2, dim: 1, off: 0 };

const params = {
  seed: seedParam("Change l'appareil des murs et de la voûte, les glyphes du bandeau, le tracé des câbles, la place des coulures et des écaillures."),
  model: choiceParam("Modèle", Object.fromEntries(Object.entries(MODELS).map(([k, v]) => [k, v.label])), "Travée de la Grande Galerie, ou module de couloir de liaison (plus étroit, plus bas, sans bandeau)."),
  part: choiceParam("Partie", PARTS, "La travée en coupe (mur du fond et demi-voûte, pour voir l'intérieur), la travée entière, un mur seul (origine au pied du mur, face vers +z) ou la voûte seule : les mondes posent murs et voûte à part pour la vue en coupe."),
  opening: choiceParam("Baie", OPENINGS, "Mur plein, ou percé au milieu d'une baie de 2 m où se pose une porte d'étude (galerie seulement ; dans la travée entière, sur le mur du fond)."),
  rib: choiceParam("Nervure", { start: "Au bout −x du mur", end: "Au bout +x du mur" }, "Mur seul : de quel bout du mur monte la nervure (un mur posé en face d'un autre la prend à l'autre bout, pour retomber sous le même arc)."),
  grime: choiceParam("Salissure", GRIMES, "Propre, poussiéreuse (poussière claire au pied, écaillures) ou tachée (coulures noires sous les goulottes, suie)."),
  glyphs: choiceParam("Glyphes", GLYPHS, "Le bandeau de glyphes de la galerie : allumé, en veille ou éteint."),
  glow: glowParam("Couleur des glyphes (ambre partout ; rouge en alerte)."),
  stone: stoneParam("Pierre des murs et de la voûte.", { only: ["blackBasalt", "smoked"] }),
};

export const meta = {
  id: "buildings/structure/gallery-bay",
  name: "Travée de galerie",
  nameEn: "Gallery bay",
  category: "buildings",
  subcategory: "structure",
  description:
    "Travée de 4 m de la Grande Galerie du Complexe : murs de basalte appareillé, bandeau de glyphes ambre à 1,10 m, " +
    "corniche, voûte en berceau, nervure de bronze rivetée qui monte les murs et traverse la voûte, deux chemins de " +
    "câbles par mur. Modèle galerie (4 × 6 m) ou couloir de liaison (3 × 4,5 m, basalte nu) ; travée entière, mur seul " +
    "ou voûte seule ; mur plein ou baie de porte ; propre, poussiéreuse ou tachée. Fiches GAL-01, GAL-14.",
  tags: [
    "galerie", "couloir", "travée", "voûte en berceau", "nervure", "bronze", "basalte", "glyphes", "bandeau", "chemin de câbles",
    "câbles", "corniche", "le complexe", "complexe", "ancien-tech", "modulaire", "grille de 4 m", "lumineux", "intérieur",
    "gallery", "corridor", "bay", "barrel vault", "rib", "glyphs", "glyph band", "cable tray", "cables",
    "cornice", "ancient complex", "modular", "4 m grid", "glowing", "indoor", "procedural",
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-12-11",
  units:
    "1 unité = 1 mètre ; travée (entière ou en coupe) et voûte : origine au sol, au milieu de la travée, la galerie file selon x " +
    "(de −2 à +2), les murs de part et d'autre en z ; mur seul : origine au sol au milieu du mur (axe du mur), face " +
    "vers +z, comme le module de mur",
  footprint: { radius: 3.3, height: 6.1 },
  animated: [],
  params,
  variants: [
    ...variantsOf("model", params.model),
    { id: "door", name: "Galerie, baie de porte", params: { opening: "door" } },
    { id: "bay", name: "Travée entière (fermée)", params: { part: "bay", grime: "dusty" } },
    { id: "wall", name: "Mur seul", params: { part: "wall", opening: "door", grime: "stained" } },
    { id: "vault", name: "Voûte seule", params: { part: "vault" } },
  ],
};

/**
 * Crée la travée (ou un de ses murs, ou sa voûte).
 * @param {{seed?: number, model?: string, part?: string, opening?: string, grime?: string, glyphs?: string,
 *   glow?: string, stone?: string}} [given]
 * @returns {THREE.Group} `userData.bay` : { length, width, spring, crown, trays, anchors: { lamp, plaque } } (repère
 *   d'un mur : x le long du mur, face en z = 0,3)
 */
export function create(given = {}) {
  const p = resolveParams(meta.params, given);
  const spec = MODELS[p.model];
  const stone = STONES[p.stone];
  const W = spec.width;
  const R = W / 2;
  const spring = spec.spring;
  const door = p.opening === "door" && p.model === "gallery";

  const stoneParts = [];
  const glowParts = [];
  const metalParts = [];

  // Un mur, dans son repère : le long de x, face en z = +0,3 ; `matrix` le pose dans la travée.
  const buildWall = (seed, withDoor, matrix, ribSide = -1) => {
    const rng = createRng(seed * 7919 + 17);
    const masonryRng = createRng(seed * 104729 + 71);
    const glyphRng = createRng(seed * 15485863 + 3);
    const front = DEPTH / 2;
    const holes = withDoor ? [{ x0: -DOOR / 2, x1: DOOR / 2, y0: 0, y1: spring }] : [];
    const masonry = buildMasonry(masonryRng, {
      width: LENGTH, height: spring, depth: DEPTH, holes, band: spec.band ? BAND : null, course: [0.42, 0.62],
    });
    const stones = [...masonry.parts];
    const metal = [];
    const glow = [];
    const ribX = ribSide * (LENGTH / 2 - 0.2);

    // Corniche de naissance : un listel de pierre qui déborde d'un pixel et demi, un cran plus clair dessus.
    stones.push(withTone(buildBlock([LENGTH, 0.14, 0.12], [0, spring - 0.07, front + 0.06]), (x, y, z, nx, ny) => (ny > 0.5 ? 0.16 : 0.04)));
    stones.push(withTone(buildBlock([LENGTH, PX, 0.06], [0, spring - 0.14 - PX / 2, front + 0.03]), -0.05));

    // Bandeau de glyphes (galerie), coupé par la baie.
    if (spec.band) {
      const spans = withDoor ? [[-LENGTH / 2, -DOOR / 2], [DOOR / 2, LENGTH / 2]] : [[-LENGTH / 2, LENGTH / 2]];
      for (const [a, b] of spans) {
        const strip = glyphStrip(glyphRng, { length: b - a - 0.16, rows: 2 });
        strip.translate((a + b) / 2, 1.1 - PX, masonry.bandFace);
        glow.push(strip);
      }
    }

    // Nervure de bronze : un plat de 0,3 m qui monte du sol à la corniche, rivets en deux files, une bague à 2,5 m.
    metal.push(withTone(buildBlock([0.3, spring - 0.14, 0.07], [ribX, (spring - 0.14) / 2, front + 0.035]), (x, y) => -0.12 * THREE.MathUtils.smoothstep(y, 0, 0.6) + 0.02));
    metal.push(withTone(buildBlock([0.36, 0.12, 0.11], [ribX, 0.06, front + 0.055]), -0.1)); // sabot
    for (const dx of [-0.09, 0.09]) metal.push(withTone(rivetRow([ribX + dx, 0.4, front + 0.07], [ribX + dx, spring - 0.3, front + 0.07], { spacing: 0.4 }), 0.3));

    // Chemins de câbles : goulotte ouverte sur pattes, 2 à 4 câbles dedans, colliers de cuir ; la goulotte passe
    // devant la nervure.
    spec.trays.forEach((y, t) => {
      const depth = 0.24;
      const z0 = front + 0.08; // décollée du mur par ses pattes
      metal.push(withTone(buildBlock([LENGTH, PX * 0.7, depth], [0, y, z0 + depth / 2]), 0.05)); // fond
      metal.push(withTone(buildBlock([LENGTH, 0.1, PX * 0.7], [0, y + 0.05, z0 + depth]), 0.1)); // rebord
      metal.push(withTone(buildBlock([LENGTH, 0.05, PX * 0.7], [0, y + 0.025, z0]), -0.1)); // dos bas
      for (const x of [-1.3, 0.1, 1.5]) {
        metal.push(withTone(buildBlock([PX, 0.16, 0.08 + PX], [x, y - 0.06, front + 0.04]), -0.15)); // patte
      }
      const count = rng.int(2, 4);
      for (let c = 0; c < count; c++) {
        const cz = z0 + 0.04 + (c * (depth - 0.08)) / Math.max(1, count - 1);
        const r = c === 0 ? PX * 0.9 : PX * 0.7;
        const tone = rng.pick([-0.45, -0.45, 0.12, -0.2]); // gaine noire, cuivre nu, bronze terni
        const sag = rng.range(-0.01, 0.01);
        metal.push(withTone(beam([-LENGTH / 2, y + PX + r / 2 + sag, cz], [LENGTH / 2, y + PX + r / 2, cz], r, r), tone));
      }
      // Colliers de cuir : un tous les 1,3 m environ, un sur la graine est ouvert (absent).
      const missing = rng.int(0, 2);
      [-1.4, 0, 1.4].forEach((x, i) => {
        if (i === missing && t === 0 && rng.chance(0.5)) return;
        metal.push(withTone(buildBlock([PX * 1.2, 0.12, depth + PX], [x + rng.range(-0.1, 0.1), y + 0.07, z0 + depth / 2]), -0.55));
      });
    });

    // Salissure.
    if (p.grime === "dusty") {
      // Poussière claire au pied, quelques écaillures claires sur les blocs.
      stones.push(withTone(buildBlock([LENGTH - (withDoor ? 0 : 0), 0.05, 0.08], [0, 0.025, front + 0.04]), 0.22));
      for (let i = 0; i < 6; i++) {
        const x = rng.range(-LENGTH / 2 + 0.3, LENGTH / 2 - 0.3);
        if (withDoor && Math.abs(x) < DOOR / 2 + 0.1) continue;
        stones.push(withTone(buildBlock([PX * rng.int(1, 3), PX * rng.int(1, 2), 0.01], [x, rng.range(0.4, spring - 0.4), front + 0.005]), 0.3));
      }
    } else if (p.grime === "stained") {
      // Coulures noires qui tombent des goulottes, suie au pied.
      const yTop = spec.trays[0] - 0.08;
      for (let i = 0; i < 5; i++) {
        const x = rng.range(-LENGTH / 2 + 0.4, LENGTH / 2 - 0.3);
        if (withDoor && Math.abs(x) < DOOR / 2 + 0.05) continue;
        const len = rng.range(0.5, 1.6);
        stones.push(withTone(buildBlock([PX * rng.pick([1, 1, 2]), len, 0.01], [x, yTop - len / 2, front + 0.005]), -0.4));
      }
      for (let i = 0; i < 2; i++) {
        const x = rng.range(-LENGTH / 2 + 0.5, LENGTH / 2 - 0.5);
        if (withDoor && Math.abs(x) < DOOR / 2 + 0.3) continue;
        stones.push(withTone(buildBlock([rng.range(0.4, 0.9), rng.range(0.15, 0.35), 0.01], [x, 0.12, front + 0.005]), -0.35));
      }
    }

    for (const list of [stones, metal, glow]) for (const g of list) g.applyMatrix4(matrix);
    stoneParts.push(...stones);
    metalParts.push(...metal);
    glowParts.push(...glow);
    return { ribX };
  };

  // La voûte, dans le repère de la travée (axe de la galerie selon x) : voussoirs, arc de bronze riveté sur la nervure.
  const buildVault = (half = false) => {
    const arc = half ? [Math.PI / 2, Math.PI] : [0, Math.PI];
    const rng = createRng(p.seed * 3571 + 29);
    const course = p.model === "gallery" ? 0.5 : 0.45;
    for (const g of barrelVoussoirs(rng, { radius: R, length: LENGTH, thickness: 0.35, course, block: [0.7, 1.4], arc })) {
      g.translate(0, spring, 0);
      stoneParts.push(g);
    }
    const ribX = -LENGTH / 2 + 0.2;
    const arch = arcBlock({ r0: R - 0.07, r1: R + 0.02, a0: arc[0], a1: arc[1], z0: -0.15, z1: 0.15, segments: half ? 8 : 16 });
    arch.rotateY(-Math.PI / 2);
    arch.translate(ribX, spring, 0);
    metalParts.push(withTone(arch, (x, y) => -0.1 * THREE.MathUtils.smoothstep(y, spring, spring + R)));
    // Rivets sur l'intrados de l'arc, deux files.
    const n = Math.round((Math.PI * R) / 0.4);
    for (let i = 1; i < n; i++) {
      const a = (Math.PI * i) / n;
      if (a < arc[0]) continue;
      const c = Math.cos(a), s = Math.sin(a);
      for (const dx of [-0.09, 0.09]) {
        const r0 = R - 0.07 - PX * 0.6, r1 = R - 0.07 + 0.005;
        metalParts.push(withTone(beam([ribX + dx, spring + s * r0, c * r0], [ribX + dx, spring + s * r1, c * r1], PX, PX), 0.3));
      }
    }
    // Clé de l'arc : un bloc de bronze au faîte.
    metalParts.push(withTone(buildBlock([0.36, 0.12, 0.22], [ribX, spring + R - 0.1, 0]), 0.12));
  };

  let ribX = -LENGTH / 2 + 0.2;
  const m = new THREE.Matrix4();
  if (p.part === "wall") {
    ({ ribX } = buildWall(p.seed, door, m.identity(), p.rib === "end" ? 1 : -1));
  } else if (p.part === "vault") {
    buildVault();
  } else if (p.part === "section") {
    // En coupe : le mur du fond et la moitié de la voûte qui s'appuie dessus.
    buildWall(p.seed, door, new THREE.Matrix4().makeTranslation(0, 0, -(R + DEPTH / 2)));
    buildVault(true);
  } else {
    // Travée entière : le mur du fond (−z, face vers la galerie) porte la baie ; le mur avant est tourné d'un demi-tour.
    buildWall(p.seed, door, new THREE.Matrix4().makeTranslation(0, 0, -(R + DEPTH / 2)));
    // Le mur d'en face, tourné d'un demi-tour : sa nervure est dessinée de l'autre côté pour retomber sous l'arc.
    const back = new THREE.Matrix4().makeTranslation(0, 0, R + DEPTH / 2).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
    buildWall(p.seed + 1, false, back, +1);
    buildVault();
  }

  const group = new THREE.Group();
  group.name = meta.name;
  const stoneMesh = new THREE.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: p.seed % 97, id: 20, grain: 0.06 }));
  stoneMesh.name = "stone";
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  if (glowParts.length) {
    const glyphs = new THREE.Mesh(mergeToned(glowParts), glowMaterial(p.glow, { level: LEVELS[p.glyphs], id: 21 }));
    glyphs.name = "glyphs";
    group.add(glyphs);
  }
  if (metalParts.length) {
    const metal = new THREE.Mesh(mergeToned(metalParts), metalMaterial(METALS.patinatedBronze, { id: 22, tone: true }));
    metal.name = "bronze";
    metal.castShadow = true;
    metal.receiveShadow = true;
    group.add(metal);
  }

  const front = DEPTH / 2;
  group.userData.asset = { id: meta.id, params: p };
  group.userData.bay = {
    length: LENGTH,
    width: W,
    spring,
    crown: spring + R,
    trays: spec.trays.slice(),
    rib: ribX,
    anchors: {
      // Dans le repère d'un mur : l'applique de la travée (sous les goulottes), une plaque près de la baie.
      lamp: new THREE.Vector3(door ? 1.45 : 0.6, 2.6, front),
      plaque: new THREE.Vector3(door ? -1.45 : -0.6, 1.75, front),
    },
  };
  return group;
}
