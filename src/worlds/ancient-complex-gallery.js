// Le Complexe, pièce 4 : la Grande Galerie et la Rotonde (docs/complexe/PIECES.md), la circulation du lieu. Construite
// par le monde du Complexe (`ancient-complex.js`), montrée quand on y est.
//
// - Le couloir de liaison (3 × 8 m, deux travées GAL-14) part de la grande baie nord de l'Atelier.
// - La Grande Galerie : 48 m vers le nord en douze travées de 4 m (GAL-01), le bandeau de glyphes qui file d'un bout à
//   l'autre, une nervure de bronze tous les 4 m, deux chemins de câbles par mur, une applique par travée (alternées).
//   Les cinq portes d'étude (automatiques) : à l'ouest les salles 1, 2, 3, à l'est les
//   salles 4 et 5, chacune avec sa plaque de direction ; deux fenêtres d'observation aux volets clos donnent sur les
//   salles 4 et 5. Le poste de garde à l'entrée sud (aucun voyant : aucune salle ouverte), deux bancs, un chariot
//   d'instruments.
// - La Rotonde (Ø 14 × 7 m) : la rosace de laiton au sol et ses six flèches, douze colonnes cannelées, le grand lustre de
//   24 ampoules ; la porte de la Galerie au sud, et les cinq grandes portes de liaison numérotées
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
const WINDOWS = [
  { bay: 4, side: "e" },
  { bay: 9, side: "e" },
];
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
export function buildGallery({ id, seed, state, colliders, sources, counts, cutObject, layout }) {
  const rng = createRng(seed * 6007 + 313);
  const asleep = state === "asleep";
  const glyphs = asleep ? "dim" : "lit";

  const kit = new InteriorKit(),
    ceiling = new InteriorKit(),
    group = new THREE.Group();
  group.name = { gallery: GALLERY, rotunda: ROTUNDA, corridor: CORRIDOR }[id].name;
  const objects = [];
  const turnY = new THREE.Vector3(0, 1, 0);
  const worldPoint = (local, x, z, rotY, y = 0) =>
    local
      .clone()
      .applyAxisAngle(turnY, rotY)
      .add(new THREE.Vector3(x, y, z));
  const light = (position, color, radius, strength, dust = 4, on = true) => {
    const source = { position, color, radius, strength, dust, on };
    sources.push(source);
    return source;
  };
  const box = (x, z, hx, hz) => colliders.add(x, z, hx, hz);
  const SMALL = { castShadow: false };
  // Un mur de la Galerie (ou du couloir) : son origine est sur l'axe du mur, sa face vers la galerie.
  const side = (s) =>
    s === "w"
      ? { x: GALLERY.x0, rotY: HALF_PI, rib: "start", sign: 1 }
      : { x: GALLERY.x1, rotY: -HALF_PI, rib: "end", sign: -1 };
  // Point d'un repère de mur (x le long du mur, z vers la galerie) dans le monde, pour un mur de la travée k.
  const onWall = (s, k, local) => {
    const w = side(s);
    return worldPoint(local, w.x, bayZ(k), w.rotY);
  };

  const WALL = { cut: WALL_CUT }; // pas d'ombre portée (défaut du kit pour un mur masqué en coupe)

  const SLAB = { castShadow: false };
  if (id !== "rotunda") {
    kit.model("slab", glyphFloorSlab, { variant: "intact", groove: "dark", seed: seed + 301 }, SLAB);
    kit.model("slab-worn", glyphFloorSlab, { variant: "worn", groove: "dark", seed: seed + 302 }, SLAB);
    kit.model("slab-cracked", glyphFloorSlab, { variant: "cracked", groove: "dark", seed: seed + 303 }, SLAB);

    const area = id === "gallery" ? GALLERY : CORRIDOR;
    for (let z = area.z1 - 1; z > area.z0; z -= 2) {
      for (const x of [AXIS - 1, AXIS + 1]) {
        const roll = rng.next();
        kit.place(
          roll < 0.1 ? "slab-cracked" : roll < 0.45 ? "slab-worn" : "slab",
          x,
          z,
          rng.int(0, 3) * HALF_PI,
          -0.2,
        );
        counts.slabs += 1;
      }
    }
  }
  if (id === "corridor") {
    kit.model(
      "link-w",
      galleryBay,
      { seed: seed + 321, model: "link", part: "wall", rib: "start", grime: "stained" },
      WALL,
    );
    kit.model(
      "link-e",
      galleryBay,
      { seed: seed + 322, model: "link", part: "wall", rib: "end", grime: "dusty" },
      WALL,
    );
    for (const z of [-14, -18]) {
      for (const x of [CORRIDOR.x0, CORRIDOR.x1]) box(x, z, 0.3, 2);
      kit.place("link-w", CORRIDOR.x0, z, HALF_PI);
      kit.place("link-e", CORRIDOR.x1, z, -HALF_PI);
      counts.walls += 2;
    }
    ceiling.model("vault-link", galleryBay, { seed: seed + 472, model: "link", part: "vault" }, { castShadow: false });
    for (const z of [-14, -18]) ceiling.place("vault-link", AXIS, z, HALF_PI);
  } else if (id === "gallery") {
    // --- La Galerie : douze travées ; murs pleins (poussiéreux ou tachés) et murs à baie (porte ou fenêtre). ----------
    for (const s of ["w", "e"]) {
      const w = side(s);
      kit.model(
        `wall-${s}-dusty`,
        galleryBay,
        { seed: seed + 331 + w.sign, part: "wall", rib: w.rib, grime: "dusty", glyphs },
        WALL,
      );
      kit.model(
        `wall-${s}-stained`,
        galleryBay,
        { seed: seed + 341 + w.sign, part: "wall", rib: w.rib, grime: "stained", glyphs },
        WALL,
      );
      kit.model(
        `wall-${s}-bay`,
        galleryBay,
        { seed: seed + 351 + w.sign, part: "wall", rib: w.rib, grime: "clean", opening: "door", glyphs },
        WALL,
      );
    }
    const openings = new Set([...STUDY_DOORS, ...WINDOWS].map((d) => `${d.side}${d.bay}`));
    for (let k = 0; k < BAYS; k++) {
      for (const s of ["w", "e"]) {
        const w = side(s);
        const key = openings.has(`${s}${k}`)
          ? `wall-${s}-bay`
          : rng.chance(0.6)
            ? `wall-${s}-dusty`
            : `wall-${s}-stained`;
        kit.place(key, w.x, bayZ(k), w.rotY);
        if (STUDY_DOORS.some((d) => d.side === s && d.bay === k)) {
          for (const sign of [-1, 1]) box(w.x, bayZ(k) + sign * 1.35, 0.3, 0.65);
        } else box(w.x, bayZ(k), 0.3, 2);
        counts.walls += 1;
      }
    }
    // Bouts : au sud, de part et d'autre du couloir, deux pans de 1 m ; au nord, la porte de la Rotonde ferme la Galerie.
    kit.model("end", glyphWall, { seed: seed + 361, variant: "plain", height: 4, width: 1, glyphs }, WALL);
    for (const x of [GALLERY.x0 + 0.3, GALLERY.x1 - 0.3]) kit.place("end", x, GALLERY.z1 - 0.02, Math.PI);

    // Portes d'étude : les cinq donnent sur les salles, voyant ambre, plaque de direction à côté.
    for (const d of STUDY_DOORS) {
      const w = side(d.side);
      const door = complexDoor.create({
        seed: seed * 17 + d.room * 31,
        model: "study",
        number: d.room,
        height: 4,
        state: "closed",
        glyphs,
      });
      door.position.set(w.x, 0, bayZ(d.bay));
      door.rotation.y = w.rotY;
      cutObject(door);
      group.add(door);
      {
        const gate = door.userData.door;

        colliders.add(w.x, bayZ(d.bay), 0.3, 0.7, () => gate.blocking);
      }
      objects.push(door);
      counts.doors += 1;
      // Une seule plaque pour les cinq (le numéro se lit sur la porte) : un modèle de moins par salle.
      const plaqueKey = "plaque";
      kit.model(
        plaqueKey,
        glyphPlaque,
        { seed: seed + 371, model: "direction", arrow: "none", height: 1.75 },
        { cut: WALL_CUT },
      );
      const anchor = new THREE.Vector3(-1.45, 0, 0.31);
      const p = onWall(d.side, d.bay, anchor);
      kit.place(plaqueKey, p.x, p.z, w.rotY);
    }
    // Fenêtres d'observation : volets clos (les salles ne sont pas encore étudiées).
    kit.model(
      "window",
      observationWindow,
      { seed: seed + 381, model: "standard", shutters: "closed", glyphs, height: 4 },
      WALL,
    );
    for (const win of WINDOWS) {
      const w = side(win.side);
      kit.place("window", w.x, bayZ(win.bay), w.rotY);
    }

    // Appliques : une par travée, alternées ouest / est ; endormi, une sur deux est éteinte.
    const lampOn = kit.model(
      "lamp-on",
      filamentLamp,
      { seed: seed + 391, mount: "wall", height: 2.6, state: "lit" },
      { cut: WALL_CUT },
    );
    kit.model(
      "lamp-off",
      filamentLamp,
      { seed: seed + 391, mount: "wall", height: 2.6, state: "off" },
      { cut: WALL_CUT },
    );
    for (let k = 0; k < BAYS; k++) {
      const s = k % 2 ? "e" : "w";
      const w = side(s);
      // Accroches de la travée (userData.bay.anchors) : à côté de la baie quand il y en a une, sinon près du milieu.
      const p = onWall(s, k, new THREE.Vector3(openings.has(`${s}${k}`) ? LAMP_AT.door : LAMP_AT.plain, 0, 0.3));
      const lit = !asleep || k % 2 === 0;
      kit.place(lit ? "lamp-on" : "lamp-off", p.x, p.z, w.rotY);
      const at = worldPoint(lampOn.userData.lightPoint ?? new THREE.Vector3(0, 2.6, 0.2), p.x, p.z, w.rotY);
      if (lit) light(at.add(new THREE.Vector3(0, -0.3, 0)), AMBER, 3.6, 0.6, 3);
      counts.lamps += 1;
    }

    // Mobilier : le poste de garde à l'entrée sud, deux bancs, un chariot d'instruments.
    const desk = leverDesk.create({ seed: seed + 401, model: "guard", lights: 0 });
    desk.position.set(GALLERY.x0 + 0.95, 0, -23.2);
    desk.rotation.y = HALF_PI;
    group.add(desk);
    objects.push(desk);
    box(GALLERY.x0 + 0.95, -23.2, 0.3, 0.55);
    kit.model("bench", stoneBench, { seed: seed + 411, model: "gallery" }, SMALL);
    kit.place("bench", GALLERY.x1 - 0.55, bayZ(6), -HALF_PI);
    box(GALLERY.x1 - 0.55, bayZ(6), 0.25, 0.65);
    kit.place("bench", GALLERY.x0 + 0.55, bayZ(10), HALF_PI);
    box(GALLERY.x0 + 0.55, bayZ(10), 0.25, 0.65);
    kit.model("cart", complexCart, { seed: seed + 421, model: "instruments", load: "half" }, SMALL);
    kit.place("cart", GALLERY.x1 - 0.85, -50.6, 0.08);
    box(GALLERY.x1 - 0.85, -50.6, 0.35, 0.65);
    counts.furniture += 5;

    ceiling.model("vault", galleryBay, { seed: seed + 471, part: "vault" }, { castShadow: false });
    for (let k = 0; k < BAYS; k++) ceiling.place("vault", AXIS, bayZ(k), HALF_PI);
  } else {
    kit.model(
      "rosette",
      rotundaFloor,
      { seed: seed + 311, model: "rosette", radius: ROTUNDA.radius, doors: 6, wear: "worn", glyphs },
      SLAB,
    );
    kit.place("rosette", ROTUNDA.x, ROTUNDA.z, 0, -0.25);
    // --- La Rotonde -----------------------------------------------------------------------------------------------
    // Murs : un pan cintré de 3,5 m entre deux portes ; les portes (4 m, en corde) tous les 60°, la première au sud.
    kit.model(
      "rot-wall",
      glyphWall,
      { seed: seed + 431, variant: "plain", height: ROT_H, width: 3.5, curve: ROT_WALL, glyphs },
      WALL,
    );
    for (let i = 0; i < 6; i++) {
      const az = (i / 6) * Math.PI * 2; // 0 = +z : le sud, vers la Galerie
      const gap = az + Math.PI / 6;
      kit.place("rot-wall", ROTUNDA.x + Math.sin(gap) * ROT_WALL, ROTUNDA.z + Math.cos(gap) * ROT_WALL, gap + Math.PI);
      counts.walls += 1;
      const south = i === 0;
      const door = complexDoor.create({
        seed: seed * 23 + i * 41,
        model: south ? "double" : "link",
        height: ROT_H,
        state: "closed",
        number: [0, 7, 9, 10, 8, 6][i] || 1,
        glyphs,
      });
      door.position.set(ROTUNDA.x + Math.sin(az) * DOOR_R, 0, ROTUNDA.z + Math.cos(az) * DOOR_R);
      door.rotation.y = az + Math.PI;
      cutObject(door);
      group.add(door);
      objects.push(door);

      counts.doors += 1;
    }
    // Colonnes cannelées entre les portes, chapiteaux de glyphes.
    kit.model(
      "column",
      glyphColumn,
      { seed: seed + 441, shape: "fluted", height: ROT_H, diameter: 0.8, flutes: 12, glyphs },
      { cut: VIEW_HIDE, castShadow: true },
    );
    for (let i = 0; !layout && i < 12; i++) {
      const az = ((15 + 30 * i) * Math.PI) / 180;
      const x = ROTUNDA.x + Math.sin(az) * 5.7,
        z = ROTUNDA.z + Math.cos(az) * 5.7;
      kit.place("column", x, z, az);
      box(x, z, 0.42, 0.42);
    }
    // Deux bancs contre le mur, face au centre, de part et d'autre de la porte de la Galerie.
    kit.model("bench", stoneBench, { seed: seed + 451, model: "gallery" }, SMALL);
    for (const deg of [32, -32]) {
      const az = (deg * Math.PI) / 180;
      const x = ROTUNDA.x + Math.sin(az) * 6.45,
        z = ROTUNDA.z + Math.cos(az) * 6.45;
      kit.place("bench", x, z, az + Math.PI);
      box(x, z, 0.5, 0.5);
    }
    counts.furniture += 14;
    // Le grand lustre, au centre (endormi : en veille).
    const chandelier = kit.model(
      "chandelier",
      filamentChandelier,
      { seed: seed + 461, model: "rotunda", height: 4.2, chain: ROT_H - 4.2, state: asleep ? "dim" : "lit" },
      { cut: VIEW_HIDE },
    );
    kit.place("chandelier", ROTUNDA.x, ROTUNDA.z, 0);
    const lp = chandelier.userData.lightPoint ?? new THREE.Vector3(0, 4.2, 0);
    light(
      new THREE.Vector3(ROTUNDA.x + lp.x, lp.y - 1.2, ROTUNDA.z + lp.z),
      AMBER,
      asleep ? 4 : 7,
      asleep ? 0.45 : 0.75,
      10,
    );
    counts.lamps += 1;

    ceiling.model(
      "cupola",
      vaultShell,
      { seed: seed + 481, shape: "dome", radius: ROT_WALL - 0.3, rise: 2.5, ribs: 12, view: "full", glyphs },
      { castShadow: false },
    );
    ceiling.place("cupola", ROTUNDA.x, ROTUNDA.z, 0, ROT_H);
  }
  // Chaque côté dispose de sa porte quand il est seul en mémoire.
  for (const z of id === "corridor" ? [-12, -20] : id === "gallery" ? [-20, -68] : []) {
    const door = complexDoor.create({ model: "double", height: z === -68 ? ROT_H : 5.7, state: "closed", seed });
    door.position.set(AXIS, 0, z);
    cutObject(door);
    group.add(door);
    objects.push(door);
    counts.doors++;
    box(AXIS - 1.77, z, 0.27, 0.3);
    box(AXIS + 1.77, z, 0.27, 0.3);
    colliders.add(AXIS, z, 1.5, 0.3, () => door.userData.door.blocking);
  }
  kit.build();
  group.add(kit.group);
  ceiling.build();
  return {
    group,
    ceiling: ceiling.group,
    stats: () => kit.stats(),
    update() {
      kit.update();
    },
    dispose() {
      kit.dispose();
      ceiling.dispose();
      for (const object of objects) {
        object.traverse((child) => {
          child.geometry?.dispose();
          child.material?.userData?.depthMaterial?.dispose();
          child.material?.dispose?.();
        });
      }

      group.clear();
    },
  };
}
// Balade : du couloir au bout de la Galerie, devant les portes 1 et 5, sous le lustre, devant la porte de la salle 10,
// puis retour vers l'Atelier.
export const hallTour = () => [
  { x: AXIS, z: -10.6, pass: true },
  { x: AXIS, z: -13.5, pass: true, gallery: true },
  { x: AXIS, z: -22.5, pass: true },
  ...[2, 5].flatMap((bay, i) => [
    { x: 20.4, z: bayZ(bay) },
    { x: 17, z: bayZ(bay), [i ? "cassette" : "key"]: true },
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
