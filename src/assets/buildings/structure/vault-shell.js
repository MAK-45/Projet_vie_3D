// Coque de voûte du Complexe (docs/complexe/SALLES.md : dômes des salles du Cœur, de l'Oracle et de l'Orrery, nef en
// berceau de la salle de la Porte ; aussi la coupole surbaissée de la Rotonde) : posée à la naissance de la voûte, au
// sommet des murs. L'intrados est appareillé en voussoirs de basalte (anneaux de pierres aux tons alternés, la suie qui
// noircit le haut), porté par des nervures de bronze ; une corniche court à la naissance, où brillent quelques lignes de
// glyphes ; au sommet du dôme, une clé de bronze.
//
// En vue en coupe, le monde la masque ; elle se voit en plan cadré depuis l'intérieur (3e personne). Réglage `view` :
// en coupe (la moitié du fond, pour la regarder de dehors), ou entière (pour les mondes).
// `userData.hooks` : où pendre les lustres et les tiges de suspension (clé, et un cercle à mi-rayon ; le long du faîte
// pour le berceau).
//
// 3 draw calls : pierre (tons par sommet), bronze (nervures, clé), lueur des glyphes.

import * as THREE from "three";
import { buildBlock, buildLathe } from "../../kit/geometry.js";
import { METALS, STONES } from "../../kit/palettes.js";
import {
  PX, arcBlock, barrelVoussoirs, beam, domeVoussoirs, glowMaterial, glyphStrip, mergeToned, metalMaterial,
  sectorBlock, stoneMaterial, withTone,
} from "../../kit/complex-parts.js";
import { resolveParams } from "../../kit/params.js";
import { createRng } from "../../kit/rng.js";
import { choiceParam, glowParam, numberParam, seedParam, stoneParam } from "../../kit/variation.js";

export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

const SHAPES = { dome: "Dôme (coupole)", barrel: "Berceau (nef)" };
const VIEWS = { section: "En coupe (moitié du fond)", full: "Entière" };
const GLYPHS = { lit: "Allumés", dim: "En veille", off: "Éteints" };
const LEVELS = { lit: 2, dim: 1, off: 0 };

const params = {
  seed: seedParam("Change l'appareil des voussoirs (longueur et ton des pierres, décalage des joints), les glyphes de la corniche, les nervures abîmées."),
  shape: choiceParam("Forme", SHAPES, "Dôme sur plan rond (Cœur, Oracle, Orrery, Rotonde) ou voûte en berceau sur plan rectangulaire (salle de la Porte)."),
  radius: numberParam("Rayon", 7, 3, 13, "Rayon du dôme (au nu des murs), ou demi-portée du berceau.", { step: 0.5, unit: "m" }),
  rise: numberParam("Flèche", 2.5, 1, 13, "Dôme : hauteur de la naissance au sommet (égale au rayon : plein cintre ; moins : surbaissé). Le berceau est toujours plein cintre.", { step: 0.5, unit: "m" }),
  length: numberParam("Longueur", 26, 4, 30, "Berceau : longueur de la nef.", { step: 1, unit: "m" }),
  ribs: { type: "int", default: 8, min: 0, max: 16, label: "Nervures", description: "Nombre de nervures de bronze (méridiens du dôme ; arcs doubleaux du berceau)." },
  view: choiceParam("Vue", VIEWS, "En coupe : seulement la moitié du fond, pour voir l'intrados de dehors ; entière : pour un monde (masquée en vue en coupe)."),
  glyphs: choiceParam("Glyphes", GLYPHS, "Les lignes de glyphes de la corniche : allumées, en veille ou éteintes."),
  glow: glowParam("Couleur des glyphes de la corniche."),
  stone: stoneParam("Pierre de la voûte.", { only: ["blackBasalt", "smoked"] }),
};

export const meta = {
  id: "buildings/structure/vault-shell",
  name: "Coque de voûte",
  nameEn: "Vault shell",
  category: "buildings",
  subcategory: "structure",
  description:
    "Voûte appareillée des grandes salles du Complexe, posée à la naissance : intrados en voussoirs de basalte (suie " +
    "vers le haut), nervures de bronze, corniche à lignes de glyphes, clé de bronze au sommet. Dôme réglable (Rotonde " +
    "surbaissée, Cœur, Oracle, Orrery) ou berceau (nef de la salle de la Porte) ; en coupe pour la regarder, entière " +
    "pour un monde ; points d'accroche des lustres. Dômes de E7, E8, E9, berceau de E10.",
  tags: [
    "voûte", "dôme", "coupole", "berceau", "nef", "voussoirs", "nervures", "clé de voûte", "corniche", "plafond",
    "bronze", "basalte", "glyphes", "salle ronde", "le complexe", "complexe", "ancien-tech", "intérieur",
    "vault", "dome", "cupola", "barrel vault", "nave", "ribs", "keystone", "cornice", "ceiling", "basalt",
    "glyphs", "round hall", "ancient complex", "ancient-tech", "indoor", "procedural",
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-12-11",
  units:
    "1 unité = 1 mètre ; origine au centre, à la naissance de la voûte (le monde la pose au sommet des murs) ; dôme de " +
    "révolution autour de y ; berceau d'axe x ; en coupe, c'est la moitié du côté −z (et −x pour le dôme) qui reste",
  footprint: { radius: 7.3, height: 2.7 },
  animated: [],
  params,
  variants: [
    { id: "rotunda", name: "Coupole de la Rotonde (Ø 14, surbaissée)", params: { shape: "dome", radius: 7, rise: 2.5, ribs: 12 } },
    { id: "heart", name: "Dôme du Cœur (Ø 14)", params: { shape: "dome", radius: 7, rise: 5, ribs: 12 } },
    { id: "oracle", name: "Dôme de l'Oracle (Ø 20)", params: { shape: "dome", radius: 10, rise: 6, ribs: 8 } },
    { id: "orrery", name: "Dôme de l'Orrery (Ø 16)", params: { shape: "dome", radius: 8, rise: 7, ribs: 8 } },
    { id: "gate", name: "Berceau de la salle de la Porte (18 × 26 m)", params: { shape: "barrel", radius: 9, length: 26, ribs: 6 } },
  ],
};

/**
 * Crée la voûte.
 * @param {{seed?: number, shape?: string, radius?: number, rise?: number, length?: number, ribs?: number, view?: string,
 *   glyphs?: string, glow?: string, stone?: string}} [given]
 * @returns {THREE.Group} `userData.vault` : { shape, radius, rise, crown, hooks: THREE.Vector3[] }
 */
export function create(given = {}) {
  const p = resolveParams(meta.params, given);
  const stone = STONES[p.stone];
  const rng = createRng(p.seed * 7919 + 17);
  const glyphRng = createRng(p.seed * 15485863 + 3);
  const R = p.radius;
  const half = p.view === "section";
  const stoneParts = [];
  const metalParts = [];
  const glowParts = [];
  const hooks = [];
  // Taille des pierres selon la taille de la voûte : de 0,6 m dans une petite coupole à 1,1 m dans la nef.
  const course = THREE.MathUtils.clamp(R * 0.11, 0.6, 1.1);
  const block = [course * 1.2, course * 2.1];
  const thickness = 0.5;
  const cornice = { h: 0.32, out: 0.22 };
  let crown;

  if (p.shape === "dome") {
    const rise = Math.min(p.rise, R * 1.2);
    crown = rise;
    // En coupe : la moitié tournée vers −x −z (la caméra de la galerie regarde depuis +x +z).
    const arc = half ? [Math.PI * 0.75, Math.PI * 1.75] : null;
    const top = 0.98;
    const shell = domeVoussoirs(rng, { radius: R, rise, thickness, course, block, top, arc });
    stoneParts.push(...shell.parts);
    const [az0, az1] = arc ?? [0, Math.PI * 2];
    const at = (az, el, grow = 0) => {
      const r = (R + grow) * Math.cos(el), y = (rise + grow) * Math.sin(el);
      return new THREE.Vector3(Math.sin(az) * r, y, Math.cos(az) * r);
    };
    const elTop = Math.asin(top);

    // Nervures : plats de bronze qui suivent les méridiens, sous l'intrados, de la corniche à la clé.
    const ribCount = p.ribs;
    for (let i = 0; i < ribCount; i++) {
      const az = (i / ribCount) * Math.PI * 2 + Math.PI / ribCount;
      if (half && !inArc(az, az0, az1)) continue;
      const broken = rng.chance(0.12); // une nervure sur huit a perdu un tronçon
      const steps = 8;
      for (let k = 0; k < steps; k++) {
        if (broken && k === 4) continue;
        const e0 = (elTop * k) / steps, e1 = (elTop * (k + 1)) / steps;
        const a = at(az, e0, -0.06), b = at(az, e1, -0.06);
        const n = at(az, (e0 + e1) / 2, 0).normalize();
        metalParts.push(withTone(beam(a, b, 0.24, 0.1, 0, n), -0.12 * Math.sin((e0 + e1) / 2)));
      }
    }
    // Clé : un disque de bronze bombé qui ferme le haut, cerclé d'une bague.
    const keyR = R * Math.cos(elTop) + 0.25;
    const keyY = rise * top;
    if (!half) {
      metalParts.push(withTone(buildLathe([[0, keyY - 0.12], [keyR, keyY - 0.12], [keyR, keyY + 0.15], [0, keyY + 0.3]], { segments: 16, facets: true }), -0.35));
      metalParts.push(withTone(buildLathe([[0, keyY - 0.45], [0.18, keyY - 0.4], [0.24, keyY - 0.12], [0, keyY - 0.12]], { segments: 8, facets: true }), 0.15));
    } else {
      const g = sectorBlock({ r0: 0, r1: keyR, b0: az0, b1: az1, y0: keyY - 0.12, y1: keyY + 0.15, segments: 8 });
      metalParts.push(withTone(g, -0.1));
    }
    hooks.push(new THREE.Vector3(0, keyY - 0.45, 0));
    for (let i = 0; i < 3; i++) {
      const az = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const r = R * 0.5;
      hooks.push(new THREE.Vector3(Math.sin(az) * r, rise * Math.sqrt(1 - 0.25) - 0.1, Math.cos(az) * r));
    }

    // Corniche : un anneau de pierre qui déborde vers l'intérieur, à la naissance ; glyphes sur sa tranche, par tronçons.
    const pieces = Math.max(6, Math.round((R * (az1 - az0)) / 1.4));
    for (let i = 0; i < pieces; i++) {
      const b0 = az0 + ((az1 - az0) * i) / pieces, b1 = az0 + ((az1 - az0) * (i + 1)) / pieces;
      stoneParts.push(withTone(sectorBlock({ r0: R - cornice.out, r1: R + 0.1, b0: b0 + 0.002, b1: b1 - 0.002, y0: -cornice.h, y1: 0, segments: 1 }), (x, y, z, nx, ny) => (ny < -0.5 ? -0.25 : rng.range(0.02, 0.1))));
    }
    const strips = Math.max(3, Math.round((R * (az1 - az0)) / 3.2));
    for (let i = 0; i < strips; i++) {
      const b = az0 + ((az1 - az0) * (i + 0.5)) / strips;
      const strip = glyphStrip(glyphRng, { length: 1.1, rows: 2 });
      strip.translate(0, -cornice.h / 2 - PX, 0);
      // Face vers le centre, sur la tranche de la corniche.
      strip.rotateY(Math.PI);
      strip.translate(0, 0, R - cornice.out - 0.005);
      strip.rotateY(b);
      glowParts.push(strip); // 1,1 m de corde : à ce rayon, l'écart à la courbe ne fait pas un pixel
    }
  } else {
    // Berceau d'axe x, plein cintre.
    const L = p.length;
    crown = R;
    const arc = half ? [Math.PI / 2, Math.PI] : [0, Math.PI];
    stoneParts.push(...barrelVoussoirs(rng, { radius: R, length: L, thickness, course, block, arc }));
    // Arcs doubleaux de bronze, régulièrement espacés.
    for (let i = 0; i < p.ribs; i++) {
      const x = -L / 2 + (L * (i + 0.5)) / p.ribs;
      const g = arcBlock({ r0: R - 0.1, r1: R + 0.02, a0: arc[0], a1: arc[1], z0: -0.16, z1: 0.16, segments: half ? 10 : 20 });
      g.rotateY(-Math.PI / 2);
      g.translate(x, 0, 0);
      metalParts.push(withTone(g, -0.1));
      hooks.push(new THREE.Vector3(x, R - 0.2, 0));
    }
    // Corniches le long des deux murs (une seule en coupe), glyphes par tronçons.
    for (const side of half ? [-1] : [-1, 1]) {
      stoneParts.push(withTone(buildBlock([L, cornice.h, cornice.out + 0.1], [0, -cornice.h / 2, side * (R - cornice.out / 2 + 0.05)]), (x, y, z, nx, ny) => (ny < -0.5 ? -0.25 : 0.06)));
      for (let x = -L / 2 + 1.6; x < L / 2 - 1; x += 3.2) {
        const strip = glyphStrip(glyphRng, { length: 1.1, rows: 2 });
        strip.translate(x, -cornice.h / 2 - PX, 0);
        if (side > 0) strip.rotateY(Math.PI); // face vers l'axe de la nef
        strip.translate(0, 0, side * (R - cornice.out - 0.005));
        glowParts.push(strip);
      }
    }
  }

  const group = new THREE.Group();
  group.name = meta.name;
  const stoneMesh = new THREE.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: rng.int(0, 96), id: 20, grain: 0.06 }));
  stoneMesh.name = "vault";
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  if (metalParts.length) {
    const metal = new THREE.Mesh(mergeToned(metalParts), metalMaterial(METALS.patinatedBronze, { id: 22, tone: true }));
    metal.name = "ribs";
    metal.castShadow = true;
    group.add(metal);
  }
  if (glowParts.length) {
    const glyphs = new THREE.Mesh(mergeToned(glowParts), glowMaterial(p.glow, { level: LEVELS[p.glyphs], id: 21 }));
    glyphs.name = "glyphs";
    group.add(glyphs);
  }

  group.userData.asset = { id: meta.id, params: p };
  group.userData.vault = { shape: p.shape, radius: R, rise: p.shape === "dome" ? crown : R, crown, hooks };
  return group;
}

const inArc = (az, a0, a1) => {
  const t = ((az - a0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  return t <= a1 - a0;
};
