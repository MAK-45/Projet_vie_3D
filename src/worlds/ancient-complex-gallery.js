// Le Complexe, pièce 4 : la Grande Galerie et la Rotonde (docs/complexe/PIECES.md), la circulation du lieu. Construite
// par le monde du Complexe (`ancient-complex.js`), montrée quand on y est.
//
// - Le couloir de liaison (3 × 8 m, deux travées GAL-14) part de la grande baie nord de l'Atelier.
// - La Grande Galerie : 48 m vers le nord en douze travées de 4 m (GAL-01), le bandeau de glyphes qui file d'un bout à
//   l'autre, une nervure de bronze tous les 4 m, deux chemins de câbles par mur, une applique par travée (alternées).
//   Les cinq portes d'étude (1 et 2 automatiques) : à l'ouest les salles 1, 2, 3, à l'est les
//   salles 4 et 5, chacune avec sa plaque de direction ; deux fenêtres d'observation aux volets clos donnent sur les
//   salles 4 et 5. Le poste de garde à l'entrée sud (aucun voyant : aucune salle ouverte), deux bancs, un chariot
//   d'instruments.
// - La Rotonde (Ø 14 × 7 m) : la rosace de laiton au sol et ses six flèches, douze colonnes cannelées, le grand lustre de
//   24 ampoules ; la porte de la Galerie, grande ouverte au sud, et les cinq grandes portes de liaison gravées, fermées
//   (salles 6 à 10). Sous la coupole surbaissée (vue à la 3e personne).
//
// États : endormi (glyphes en veille, une applique sur deux et le lustre en veille) ; sinon tout est allumé.
// Praticable : on marche du couloir à la Rotonde ; meubles et colonnes en boîtes ; les portes fermées bloquent.
//
// 1 unité = 1 mètre ; repère du monde du Complexe (x vers l'est, z vers le sud). Couloir : x de 19,5 à 22,5 (au nu des
// murs), z de −12 à −20 ; Galerie : x de 19 à 23, z de −20 à −68 ; Rotonde : centre (21, −75), rayon 7 m.

import * as THREE from "three";
import * as complexDoor from "../assets/buildings/structure/complex-door.js";
import * as galleryBay from "../assets/buildings/structure/gallery-bay.js";
import * as glyphColumn from "../assets/buildings/structure/glyph-column.js";
import * as glyphFloorSlab from "../assets/buildings/structure/glyph-floor-slab.js";
import * as glyphWall from "../assets/buildings/structure/glyph-wall.js";
import * as observationWindow from "../assets/buildings/structure/observation-window.js";
import * as rotundaFloor from "../assets/buildings/structure/rotunda-floor.js";
import * as vaultShell from "../assets/buildings/structure/vault-shell.js";
import * as filamentChandelier from "../assets/furniture/lighting/filament-chandelier.js";
import * as filamentLamp from "../assets/furniture/lighting/filament-lamp.js";
import * as stoneBench from "../assets/furniture/seating/stone-bench.js";
import * as glyphPlaque from "../assets/props/decor/glyph-plaque.js";
import * as complexCart from "../assets/props/machines/complex-cart.js";
import * as leverDesk from "../assets/props/machines/lever-desk.js";
import { GLOWS } from "../assets/kit/palettes.js";
import { createRng } from "../assets/kit/rng.js";
import { InteriorKit } from "./kit/interior.js";

/** Le couloir, la Galerie (emprises aux axes des murs) et la Rotonde (centre, rayon au nu du mur). */
export const CORRIDOR = { name: "Couloir de liaison", x0: 19.2, x1: 22.8, z0: -20, z1: -12, h: 4.2 };
export const GALLERY = { name: "Grande Galerie", x0: 18.7, x1: 23.3, z0: -68, z1: -20, h: 5.6 };
export const ROTUNDA = { name: "Rotonde", x: 21, z: -75, radius: 7, h: 9 };

const HALF_PI = Math.PI / 2;
const AMBER = GLOWS.amber.light;
const WALL_CUT = { rule: "wall", height: -1 };
const VIEW_HIDE = { rule: "view", height: -1 };
const AXIS = 21; // axe nord-sud du couloir et de la Galerie
const BAYS = 12;
const bayZ = (k) => GALLERY.z1 - 2 - 4 * k; // milieu de la travée k (0 au sud)
// Portes d'étude (travée, côté, numéro de salle) : au milieu des travées, au plus près des cotes de la bible.
const STUDY_DOORS = [
  { bay: 2, side: "w", room: 1 },
  { bay: 5, side: "w", room: 2 },
  { bay: 8, side: "w", room: 3 },
  { bay: 3, side: "e", room: 4 },
  { bay: 8, side: "e", room: 5 },
];
const WINDOWS = [{ bay: 4, side: "e" }, { bay: 9, side: "e" }];
const LAMP_AT = { door: 1.45, plain: 0.6 }; // abscisse de l'applique dans le repère du mur (gallery-bay)
const ROT_WALL = 7.3; // rayon de l'axe du mur de la Rotonde
const ROT_H = 7;
const DOOR_R = ROT_WALL * Math.cos(Math.asin(2 / ROT_WALL)); // une porte de 4 m posée en corde du cercle

/**
 * Construit le couloir, la Galerie et la Rotonde.
 * @param {object} o
 * @param {number} o.seed graine du monde
 * @param {"check"|"awake"|"asleep"} o.state état du Complexe
 * @param {import("./kit/interior.js").BoxColliders} o.colliders obstacles du monde
 * @param {Array} o.sources lampes du monde (halo, poussière)
 * @param {object} o.counts compteurs du monde
 * @param {(object: THREE.Object3D) => void} o.cutObject vue en coupe d'un objet posé seul
 */
export function buildGallery({ seed, state, colliders, sources, counts, cutObject }) {
  const rng = createRng(seed * 6007 + 313);
  const asleep = state === "asleep";
  const glyphs = asleep ? "dim" : "lit";
  const corridor = new InteriorKit();
  const gallery = new InteriorKit();
  const rotunda = new InteriorKit();
  const corridorGroup = new THREE.Group();
  corridorGroup.name = "Couloir de liaison";
  const galleryGroup = new THREE.Group();
  galleryGroup.name = "Galerie";
  const rotundaGroup = new THREE.Group();
  rotundaGroup.name = "Rotonde";
  const objects = [];
  const turnY = new THREE.Vector3(0, 1, 0);
  const worldPoint = (local, x, z, rotY, y = 0) => local.clone().applyAxisAngle(turnY, rotY).add(new THREE.Vector3(x, y, z));
  const light = (position, color, radius, strength, dust = 4, on = true) => {
    const source = { position, color, radius, strength, dust, on };
    sources.push(source);
    return source;
  };
  const box = (x, z, hx, hz) => colliders.add(x, z, hx, hz);
  const SMALL = { castShadow: false };
  // Un mur de la Galerie (ou du couloir) : son origine est sur l'axe du mur, sa face vers la galerie.
  const side = (s) => (s === "w" ? { x: GALLERY.x0, rotY: HALF_PI, rib: "start", sign: 1 } : { x: GALLERY.x1, rotY: -HALF_PI, rib: "end", sign: -1 });
  // Point d'un repère de mur (x le long du mur, z vers la galerie) dans le monde, pour un mur de la travée k.
  const onWall = (s, k, local) => {
    const w = side(s);
    return worldPoint(local, w.x, bayZ(k), w.rotY);
  };

  // --- Sols : dalles de basalte (allée usée au milieu du couloir), puis la rosace de la Rotonde. -------------------
  const SLAB = { castShadow: false };
  for (const k of [corridor, gallery]) {
    k.model("slab", glyphFloorSlab, { variant: "intact", groove: "dark", seed: seed + 301 }, SLAB);
    k.model("slab-worn", glyphFloorSlab, { variant: "worn", groove: "dark", seed: seed + 302 }, SLAB);
    k.model("slab-cracked", glyphFloorSlab, { variant: "cracked", groove: "dark", seed: seed + 303 }, SLAB);
  }
  for (let z = CORRIDOR.z1 - 1; z > GALLERY.z0; z -= 2) {
    for (const x of [AXIS - 1, AXIS + 1]) {
      const roll = rng.next();
      (z > CORRIDOR.z0 ? corridor : gallery).place(roll < 0.1 ? "slab-cracked" : roll < 0.45 ? "slab-worn" : "slab", x, z, rng.int(0, 3) * HALF_PI, -0.2);
      counts.slabs += 1;
    }
  }
  rotunda.model("rosette", rotundaFloor, { seed: seed + 311, model: "rosette", radius: ROTUNDA.radius, doors: 6, wear: "worn", glyphs }, SLAB);
  rotunda.place("rosette", ROTUNDA.x, ROTUNDA.z, 0, -0.25);

  // --- Le couloir de liaison : deux travées de basalte nu, sa voûte (3e personne). --------------------------------
  const WALL = { cut: WALL_CUT }; // pas d'ombre portée (défaut du kit pour un mur masqué en coupe)
  // Murs et voûte dans le même jeu : vus de l'Atelier, seul le couloir se montre (la Galerie reste dans le noir).
  corridor.model("link-w", galleryBay, { seed: seed + 321, model: "link", part: "wall", rib: "start", grime: "stained" }, WALL);
  corridor.model("link-e", galleryBay, { seed: seed + 322, model: "link", part: "wall", rib: "end", grime: "dusty" }, WALL);
  for (const z of [-14, -18]) {
    corridor.place("link-w", CORRIDOR.x0, z, HALF_PI);
    corridor.place("link-e", CORRIDOR.x1, z, -HALF_PI);
    counts.walls += 2;
  }

  // --- La Galerie : douze travées ; murs pleins (poussiéreux ou tachés) et murs à baie (porte ou fenêtre). ----------
  for (const s of ["w", "e"]) {
    const w = side(s);
    gallery.model(`wall-${s}-dusty`, galleryBay, { seed: seed + 331 + w.sign, part: "wall", rib: w.rib, grime: "dusty", glyphs }, WALL);
    gallery.model(`wall-${s}-stained`, galleryBay, { seed: seed + 341 + w.sign, part: "wall", rib: w.rib, grime: "stained", glyphs }, WALL);
    gallery.model(`wall-${s}-bay`, galleryBay, { seed: seed + 351 + w.sign, part: "wall", rib: w.rib, grime: "clean", opening: "door", glyphs }, WALL);
  }
  const openings = new Set([...STUDY_DOORS, ...WINDOWS].map((d) => `${d.side}${d.bay}`));
  for (let k = 0; k < BAYS; k++) {
    for (const s of ["w", "e"]) {
      const w = side(s);
      const key = openings.has(`${s}${k}`) ? `wall-${s}-bay` : rng.chance(0.6) ? `wall-${s}-dusty` : `wall-${s}-stained`;
      gallery.place(key, w.x, bayZ(k), w.rotY);
      counts.walls += 1;
    }
  }
  // Bouts : au sud, de part et d'autre du couloir, deux pans de 1 m ; au nord, la porte de la Rotonde ferme la Galerie.
  gallery.model("end", glyphWall, { seed: seed + 361, variant: "plain", height: 4, width: 1, glyphs }, WALL);
  for (const x of [GALLERY.x0 + 0.3, GALLERY.x1 - 0.3]) gallery.place("end", x, GALLERY.z1 - 0.02, Math.PI);

  // Portes d'étude : les cinq donnent sur les salles, voyant ambre, plaque de direction à côté.
  const gates = [];
  for (const d of STUDY_DOORS) {
    const w = side(d.side);
    const door = complexDoor.create({ seed: seed * 17 + d.room * 31, model: "study", number: d.room, height: 4, state: "closed", glyphs });
    door.position.set(w.x, 0, bayZ(d.bay));
    door.rotation.y = w.rotY;
    cutObject(door);
    galleryGroup.add(door);
    {
      const gate = door.userData.door;
      gates.push({ gate, door, z: bayZ(d.bay) });
      colliders.add(w.x, bayZ(d.bay), .3, .7, () => gate.blocking);
    }
    objects.push(door);
    counts.doors += 1;
    // Une seule plaque pour les cinq (le numéro se lit sur la porte) : un modèle de moins par salle.
    const plaqueKey = "plaque";
    gallery.model(plaqueKey, glyphPlaque, { seed: seed + 371, model: "direction", arrow: "none", height: 1.75 }, { cut: WALL_CUT });
    const anchor = new THREE.Vector3(-1.45, 0, 0.31);
    const p = onWall(d.side, d.bay, anchor);
    gallery.place(plaqueKey, p.x, p.z, w.rotY);
  }
  // Fenêtres d'observation : volets clos (les salles ne sont pas encore étudiées).
  gallery.model("window", observationWindow, { seed: seed + 381, model: "standard", shutters: "closed", glyphs, height: 4 }, WALL);
  for (const win of WINDOWS) {
    const w = side(win.side);
    gallery.place("window", w.x, bayZ(win.bay), w.rotY);
  }

  // Appliques : une par travée, alternées ouest / est ; endormi, une sur deux est éteinte.
  const lampOn = gallery.model("lamp-on", filamentLamp, { seed: seed + 391, mount: "wall", height: 2.6, state: "lit" }, { cut: WALL_CUT });
  gallery.model("lamp-off", filamentLamp, { seed: seed + 391, mount: "wall", height: 2.6, state: "off" }, { cut: WALL_CUT });
  for (let k = 0; k < BAYS; k++) {
    const s = k % 2 ? "e" : "w";
    const w = side(s);
    // Accroches de la travée (userData.bay.anchors) : à côté de la baie quand il y en a une, sinon près du milieu.
    const p = onWall(s, k, new THREE.Vector3(openings.has(`${s}${k}`) ? LAMP_AT.door : LAMP_AT.plain, 0, 0.3));
    const lit = !asleep || k % 2 === 0;
    gallery.place(lit ? "lamp-on" : "lamp-off", p.x, p.z, w.rotY);
    const at = worldPoint(lampOn.userData.lightPoint ?? new THREE.Vector3(0, 2.6, 0.2), p.x, p.z, w.rotY);
    if (lit) light(at.add(new THREE.Vector3(0, -0.3, 0)), AMBER, 3.6, 0.6, 3);
    counts.lamps += 1;
  }

  // Mobilier : le poste de garde à l'entrée sud, deux bancs, un chariot d'instruments.
  const desk = leverDesk.create({ seed: seed + 401, model: "guard", lights: 0 });
  desk.position.set(GALLERY.x0 + 0.95, 0, -23.2);
  desk.rotation.y = HALF_PI;
  galleryGroup.add(desk);
  objects.push(desk);
  box(GALLERY.x0 + 0.95, -23.2, 0.3, 0.55);
  gallery.model("bench", stoneBench, { seed: seed + 411, model: "gallery" }, SMALL);
  gallery.place("bench", GALLERY.x1 - 0.55, bayZ(6), -HALF_PI);
  box(GALLERY.x1 - 0.55, bayZ(6), 0.25, 0.65);
  gallery.place("bench", GALLERY.x0 + 0.55, bayZ(10), HALF_PI);
  box(GALLERY.x0 + 0.55, bayZ(10), 0.25, 0.65);
  gallery.model("cart", complexCart, { seed: seed + 421, model: "instruments", load: "half" }, SMALL);
  gallery.place("cart", GALLERY.x1 - 0.85, -50.6, 0.08);
  box(GALLERY.x1 - 0.85, -50.6, 0.35, 0.65);
  counts.furniture += 5;

  // --- La Rotonde -----------------------------------------------------------------------------------------------
  // Murs : un pan cintré de 3,5 m entre deux portes ; les portes (4 m, en corde) tous les 60°, la première au sud.
  rotunda.model("rot-wall", glyphWall, { seed: seed + 431, variant: "plain", height: ROT_H, width: 3.5, curve: ROT_WALL, glyphs }, WALL);
  const rotDoors = [];
  for (let i = 0; i < 6; i++) {
    const az = (i / 6) * Math.PI * 2; // 0 = +z : le sud, vers la Galerie
    const gap = az + Math.PI / 6;
    rotunda.place("rot-wall", ROTUNDA.x + Math.sin(gap) * ROT_WALL, ROTUNDA.z + Math.cos(gap) * ROT_WALL, gap + Math.PI);
    counts.walls += 1;
    const south = i === 0;
    const door = complexDoor.create({
      seed: seed * 23 + i * 41, model: south ? "double" : "link", height: ROT_H, state: south ? "open" : "closed", glyphs,
    });
    door.position.set(ROTUNDA.x + Math.sin(az) * DOOR_R, 0, ROTUNDA.z + Math.cos(az) * DOOR_R);
    door.rotation.y = az + Math.PI;
    cutObject(door);
    rotundaGroup.add(door);
    objects.push(door);
    rotDoors.push(door);
    counts.doors += 1;
  }
  // Colonnes cannelées entre les portes, chapiteaux de glyphes.
  rotunda.model("column", glyphColumn, { seed: seed + 441, shape: "fluted", height: ROT_H, diameter: 0.8, flutes: 12, glyphs }, { cut: VIEW_HIDE, castShadow: true });
  for (let i = 0; i < 12; i++) {
    const az = ((15 + 30 * i) * Math.PI) / 180;
    const x = ROTUNDA.x + Math.sin(az) * 5.7, z = ROTUNDA.z + Math.cos(az) * 5.7;
    rotunda.place("column", x, z, az);
    box(x, z, 0.42, 0.42);
  }
  // Deux bancs contre le mur, face au centre, de part et d'autre de la porte de la Galerie.
  rotunda.model("bench", stoneBench, { seed: seed + 451, model: "gallery" }, SMALL);
  for (const deg of [32, -32]) {
    const az = (deg * Math.PI) / 180;
    const x = ROTUNDA.x + Math.sin(az) * 6.45, z = ROTUNDA.z + Math.cos(az) * 6.45;
    rotunda.place("bench", x, z, az + Math.PI);
    box(x, z, 0.5, 0.5);
  }
  counts.furniture += 14;
  // Le grand lustre, au centre (endormi : en veille).
  const chandelier = rotunda.model("chandelier", filamentChandelier, { seed: seed + 461, model: "rotunda", height: 4.2, chain: ROT_H - 4.2, state: asleep ? "dim" : "lit" }, { cut: VIEW_HIDE });
  rotunda.place("chandelier", ROTUNDA.x, ROTUNDA.z, 0);
  const lp = chandelier.userData.lightPoint ?? new THREE.Vector3(0, 4.2, 0);
  light(new THREE.Vector3(ROTUNDA.x + lp.x, lp.y - 1.2, ROTUNDA.z + lp.z), AMBER, asleep ? 4 : 7, asleep ? 0.45 : 0.75, 10);
  counts.lamps += 1;

  corridor.build();
  corridorGroup.add(corridor.group);
  gallery.build();
  galleryGroup.add(gallery.group);
  rotunda.build();
  rotundaGroup.add(rotunda.group);

  // --- Plafonds (3e personne) : voûte de chaque travée, du couloir, coupole de la Rotonde. -------------------------
  const ceiling = new InteriorKit();
  ceiling.model("vault", galleryBay, { seed: seed + 471, part: "vault" }, { castShadow: false });
  for (let k = 0; k < BAYS; k++) ceiling.place("vault", AXIS, bayZ(k), HALF_PI);
  ceiling.build();
  ceiling.group.visible = false;
  const corridorCeiling = new InteriorKit();
  corridorCeiling.model("vault-link", galleryBay, { seed: seed + 472, model: "link", part: "vault" }, { castShadow: false });
  for (const z of [-14, -18]) corridorCeiling.place("vault-link", AXIS, z, HALF_PI);
  corridorCeiling.build();
  corridorCeiling.group.visible = false;
  const rotundaCeiling = new InteriorKit();
  rotundaCeiling.model("cupola", vaultShell, { seed: seed + 481, shape: "dome", radius: ROT_WALL - 0.3, rise: 2.5, ribs: 12, view: "full", glyphs }, { castShadow: false });
  rotundaCeiling.place("cupola", ROTUNDA.x, ROTUNDA.z, 0, ROT_H);
  rotundaCeiling.build();
  rotundaCeiling.group.visible = false;

  // --- Où l'on marche : le couloir, la Galerie, le seuil de la Rotonde, le disque de la Rotonde. -------------------
  const rects = [
    { minX: CORRIDOR.x0 + 0.3, maxX: CORRIDOR.x1 - 0.3, minZ: CORRIDOR.z0 - 0.3, maxZ: CORRIDOR.z1 + 0.6 },
    { minX: GALLERY.x0 + 0.3, maxX: GALLERY.x1 - 0.3, minZ: GALLERY.z0, maxZ: GALLERY.z1 },
    { minX: AXIS - 1.4, maxX: AXIS + 1.4, minZ: ROTUNDA.z + DOOR_R - 0.8, maxZ: GALLERY.z0 + 0.2 },
  ];
  const firstGates = gates.slice(0, 2);
  for (const [i, gate] of firstGates.entries()) {
    const half = i === 0 ? 4 : 3;
    rects.push({ minX: 10.4 + i, maxX: 18.4, minZ: gate.z - half, maxZ: gate.z + half },
      { minX: 18.3, maxX: 19.1, minZ: gate.z - .7, maxZ: gate.z + .7 });
  }
  const disc = ROTUNDA.radius - 0.35;
  const inRect = (x, z, b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;
  const walkable = (x, z) => rects.some((b) => inRect(x, z, b)) || Math.hypot(x - ROTUNDA.x, z - ROTUNDA.z) < disc;
  /** Le point praticable le plus proche (rectangles et disque), et sa distance. */
  const nearest = (x, z) => {
    let best = null;
    const consider = (px, pz) => {
      const d = Math.hypot(px - x, pz - z);
      if (!best || d < best[2]) best = [px, pz, d];
    };
    for (const b of rects) consider(THREE.MathUtils.clamp(x, b.minX + 0.05, b.maxX - 0.05), THREE.MathUtils.clamp(z, b.minZ + 0.05, b.maxZ - 0.05));
    const dx = x - ROTUNDA.x, dz = z - ROTUNDA.z;
    const d = Math.hypot(dx, dz) || 1;
    const r = Math.min(d, disc - 0.05);
    consider(ROTUNDA.x + (dx / d) * r, ROTUNDA.z + (dz / d) * r);
    return best;
  };

  /** Où l'on est : dans le couloir, la Galerie, la Rotonde (pour montrer les pièces une à une). */
  const where = (x, z) => ({
    corridor: x > CORRIDOR.x0 && x < CORRIDOR.x1 && z > CORRIDOR.z0 && z < CORRIDOR.z1,
    gallery: x > GALLERY.x0 && x < GALLERY.x1 && z > GALLERY.z0 && z <= GALLERY.z1,
    rotunda: Math.hypot(x - ROTUNDA.x, z - ROTUNDA.z) < ROTUNDA.radius + 0.6,
  });

  /** Hauteur sous plafond (la caméra à la 3e personne reste dessous). */
  const ceilingAt = (x, z) => {
    const w = where(x, z);
    return w.rotunda ? ROTUNDA.h : w.gallery ? GALLERY.h : w.corridor ? CORRIDOR.h : null;
  };

  // Balade : du couloir au bout de la Galerie, devant les portes 1 et 5, sous le lustre, devant la porte de la salle 10,
  // puis retour vers l'Atelier.
  const tour = () => [
    { x: AXIS, z: -10.6, pass: true },
    { x: AXIS, z: -13.5, pass: true, gallery: true },
    { x: AXIS, z: -22.5, pass: true },
    ...[2, 5].flatMap((bay, i) => [
      { x: 20.4, z: bayZ(bay) }, { x: 17, z: bayZ(bay), [i ? "cassette" : "key"]: true },
      { x: 20.4, z: bayZ(bay) },
    ]),
    { x: AXIS, z: -46, pass: true },
    { x: 21.4, z: bayZ(8) }, // entre les portes des salles 3 et 5
    { x: AXIS, z: -66, pass: true },
    { x: AXIS, z: -70.5, pass: true },
    { x: AXIS, z: ROTUNDA.z }, // sous le lustre
    { x: 23.4, z: -77.6, pass: true },
    { x: AXIS, z: ROTUNDA.z - 5.4 }, // devant la porte de la salle 10
    { x: 18.6, z: -77.6, pass: true },
    { x: AXIS, z: -70.5, pass: true },
    { x: AXIS, z: -40, pass: true },
    { x: AXIS, z: -14, pass: true },
    { x: AXIS, z: -10.6, pass: true },
  ];

  return {
    corridorGroup,
    corridorCeiling: corridorCeiling.group,
    galleryGroup,
    rotundaGroup,
    ceiling: ceiling.group,
    rotundaCeiling: rotundaCeiling.group,
    gates, rotDoors,
    walkable,
    nearest,
    where,
    ceilingAt,
    tour,
    update(target, dt) {
      for (const { gate, z } of firstGates) {
        const near = Math.abs(target.x - GALLERY.x0) < 2.45 && Math.abs(target.z - z) < 1.6;
        if (gate.openness !== Number(near)) gate.setOpen(THREE.MathUtils.clamp(gate.openness + (near ? 1 : -1) * dt * 4, 0, 1));
      }
      corridor.update();
      gallery.update();
      rotunda.update();
    },
    stats: () => {
      const parts = [corridor.stats(), gallery.stats(), rotunda.stats()];
      const sum = (k) => parts.reduce((t, p) => t + p[k], 0);
      return { meshes: sum("meshes"), triangles: sum("triangles"), models: sum("models") };
    },
    dispose() {
      corridor.dispose();
      corridorCeiling.dispose();
      gallery.dispose();
      rotunda.dispose();
      ceiling.dispose();
      rotundaCeiling.dispose();
      for (const object of objects) {
        object.traverse((child) => {
          child.geometry?.dispose();
          child.material?.userData?.depthMaterial?.dispose();
          child.material?.dispose?.();
        });
      }
      corridorGroup.clear();
      galleryGroup.clear();
      rotundaGroup.clear();
    },
  };
}
