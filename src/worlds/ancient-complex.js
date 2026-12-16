import { wings, wingPlan, buildWing } from "./ancient-complex-wings.js";
import { buildStudy } from "./ancient-complex-studies.js";
import * as THREE from "three";
import { disposeObject, sharedUniforms, enableCutaway, enableReveal, rgb } from "../engine/toon-material.js";
import { GLOWS, STONES } from "../assets/kit/palettes.js";
import { createRng } from "../assets/kit/rng.js";
import * as bronzeRailing from "../assets/buildings/structure/bronze-railing.js";
import * as cofferedVault from "../assets/buildings/structure/coffered-vault.js";
import * as complexDoor from "../assets/buildings/structure/complex-door.js";
import * as glyphColumn from "../assets/buildings/structure/glyph-column.js";
import * as glyphFloorSlab from "../assets/buildings/structure/glyph-floor-slab.js";
import * as glyphWall from "../assets/buildings/structure/glyph-wall.js";
import * as irisDoor from "../assets/buildings/structure/iris-door.js";
import * as ventGrate from "../assets/buildings/structure/vent-grate.js";
import * as filamentLamp from "../assets/furniture/lighting/filament-lamp.js";
import * as stoneBench from "../assets/furniture/seating/stone-bench.js";
import * as equipmentLocker from "../assets/furniture/storage/equipment-locker.js";
import * as travelTrunk from "../assets/furniture/storage/travel-trunk.js";
import * as glyphPlaque from "../assets/props/decor/glyph-plaque.js";
import * as braidedCable from "../assets/props/machines/braided-cable.js";
import * as copperPipe from "../assets/props/machines/copper-pipe.js";
import * as leverDesk from "../assets/props/machines/lever-desk.js";
import * as wheelValve from "../assets/props/machines/wheel-valve.js";
import * as handLamp from "../assets/props/tools/hand-lamp.js";
import { createLampDust } from "../fx/lamp-dust.js";
import { createDaylight } from "./kit/sky.js";
import { BoxColliders, createHaloPool, InteriorKit, WalkSurfaces } from "./kit/interior.js";
import { ARCHIVES, buildArchives } from "./ancient-complex-archives.js";
import { ATELIER, buildAtelier } from "./ancient-complex-atelier.js";
import { hallTour, CORRIDOR, buildGallery, GALLERY, ROTUNDA } from "./ancient-complex-gallery.js";

export const COMPLEX_ROOMS = {
  vestibule: { label: "Vestibule" },
  corridor: { label: "Couloir de liaison" },
  sas: { label: "Le Sas", meters: 10 },
  archives: { label: "Les Archives", meters: 18 },
  atelier: { label: "L'Atelier", meters: 12 },
  key: { label: "Salle 1 · La Clef", meters: 8 },
  cassette: { label: "Salle 2 · La Cassette", meters: 7 },
  ...Object.fromEntries(
    wings.map(({ id, label, depth }, i) => [id, { label: "Salle " + (i + 3) + " · " + label, meters: depth }]),
  ),
  gallery: { label: "La Grande Galerie", meters: 48 },
  rotunda: { label: "La Rotonde", meters: 14 },
};

/** États du Sas. */
export const SAS_STATES = {
  check: { label: "Vérification" },
  awake: { label: "Éveillé" },
  asleep: { label: "Endormi" },
};

/** Pièces : emprise aux axes des murs (m), hauteur sous plafond. */
const ROOMS = {
  sas: { name: "Sas de Scellement", x0: -5, x1: 5, z0: 0, z1: 6, h: 5 },
  vestibule: { name: "Vestibule", x0: -3, x1: 3, z0: 6, z1: 10, h: 4 },
  archives: ARCHIVES,
  atelier: ATELIER,
};

// Vue en coupe : les murs, portes et piliers d'angle entre le promeneur et la caméra sont masqués en entier (un mur
// coupé à mi-hauteur laissait un moignon disgracieux en vue isométrique).
const WALL_CUT = { rule: "wall", height: -1 };
const HIDE_ON_WALL = { rule: "wall", height: -1 };
const CORNER_CUT = { rule: "corner", height: -1 };
const VIEW_HIDE = { rule: "view", height: -1 };
const AMBER = GLOWS.amber.light;
const HALF_PI = Math.PI / 2;
const STEP_UP = 0.4; // plus haute marche qu'on monte en marchant (m)

// La vérification : place de l'opérateur devant le pupitre, vitesse de la vague, portée.
const DESK = { x: -4.4, z: 3 };
const OPERATOR = { x: -3.45, z: 3, radius: 1.0 };
const LEVER_STEP = 0.22; // s entre deux leviers
const WAVE_SPEED = 3.4; // m/s
const WAVE_REACH = 13; // m : tout le Sas est allumé

const cutObject = (object) => {
  object.traverse((child) => {
    if (!child.isMesh || !child.material.uniforms?.uRamp) return;
    enableCutaway(child.material, WALL_CUT.rule, WALL_CUT.height);
    child.customDepthMaterial = child.material.userData.depthMaterial;
  });
};

function buildEntrance({ id, seed, state, colliders, counts, sources, sequence, refresh }) {
  const R = ROOMS,
    rooms = [{ id, ...R[id] }],
    vestibule = id === "vestibule";
  const rng = createRng(seed * 7919 + 501);
  const kit = new InteriorKit();
  const group = new THREE.Group();
  const objects = []; // objets posés seuls (portes, pupitre) : à libérer

  // La vague de la vérification : une sphère centrée sur le pupitre (rayon 0 : tout éteint).
  const reveal = { value: new THREE.Vector4(DESK.x, 1.1, DESK.z, state === "awake" ? WAVE_REACH : 0) };
  const GLYPH_OFF = GLOWS.amber.ramp[0];
  const GROOVE_OFF = STONES.blackBasalt.ink;
  const GROOVE_ON = "#7c3a16";

  // Pose d'une copie avec, en option, une emprise au sol : largeur × profondeur dans le repère de l'objet, décalée
  // de `oz` vers son +z (meubles muraux : l'origine est au mur).
  const put = (key, x, z, rotY = 0, box = null, y = 0) => {
    const index = kit.place(key, x, z, rotY, y);
    if (box) addBox(x, z, rotY, box);
    return index;
  };
  const addBox = (x, z, rotY, [w, d, oz = 0]) => {
    const c = Math.cos(rotY),
      s = Math.sin(rotY);
    const swap = Math.abs(s) > 0.5;
    colliders.add(x + s * oz, z + c * oz, (swap ? d : w) / 2, (swap ? w : d) / 2);
  };
  // Pose contre un mur : `side` n, s, e, w ; `t` coordonnée le long du mur ; `inset` distance au nu du mur.
  const onWall = (r, side, t, inset = 0) => {
    const face = 0.3 + inset;
    if (side === "n") return [t, r.z0 + face, 0];
    if (side === "s") return [t, r.z1 - face, Math.PI];
    if (side === "w") return [r.x0 + face, t, HALF_PI];
    return [r.x1 - face, t, -HALF_PI];
  };
  const wallItem = (key, r, side, t, inset, box = null) => {
    const [x, z, turn] = onWall(r, side, t, inset);
    counts.furniture += 1;
    return put(key, x, z, turn, box);
  };

  // --- Sols ------------------------------------------------------------------------------------------------------
  // Le Sas : rainures ambre (éteintes jusqu'à la vague), diagonales tournées pour pointer vers la porte nord (0, 0) :
  // des chevrons. L'allée du milieu est usée. Le vestibule : rainures sombres, dalles usées et fissurées.
  const SLAB = { castShadow: false };
  const grooveReveal = { mesh: "groove", uniform: reveal, off: GROOVE_OFF };

  if (!vestibule) {
    kit.model(
      "slab",
      glyphFloorSlab,
      { variant: "intact", groove: "amber", seed: seed + 1 },
      { ...SLAB, reveal: grooveReveal },
    );
    kit.model(
      "slab-worn",
      glyphFloorSlab,
      { variant: "worn", groove: "amber", seed: seed + 2 },
      { ...SLAB, reveal: grooveReveal },
    );
    kit.model(
      "slab-cracked",
      glyphFloorSlab,
      { variant: "cracked", groove: "amber", seed: seed + 3 },
      { ...SLAB, reveal: grooveReveal },
    );
    kit.model(
      "slab-trapdoor",
      glyphFloorSlab,
      { variant: "trapdoor", groove: "amber", seed: seed + 4 },
      { ...SLAB, reveal: grooveReveal },
    );
    // Allumées, les rainures restent à peine plus claires que la pierre (« émissive très faible », bible SAS-01) : un
    // ton d'ambre sourd, sinon le sol entier devient un quadrillage orange.
    for (const key of ["slab", "slab-worn", "slab-cracked", "slab-trapdoor"]) {
      kit.models.get(key).prototype.traverse((child) => {
        if (child.isMesh && child.name === "groove")
          child.material.uniforms.uRamp.value.forEach((c) => c.copy(rgb(GROOVE_ON)));
      });
    }
  } else {
    kit.model("slab-out", glyphFloorSlab, { variant: "worn", groove: "dark", seed: seed + 5 }, SLAB);
    kit.model("slab-out-cracked", glyphFloorSlab, { variant: "cracked", groove: "dark", seed: seed + 6 }, SLAB);
  }
  // Une trappe et une fissure, hors de l'allée et des meubles, selon la graine.
  const spots = [
    [-2, 1],
    [2, 1],
    [-2, 5],
    [2, 5],
    [-4, 3],
    [4, 1],
  ];
  const trap = spots[rng.int(0, 3)];
  const crack = spots[(spots.indexOf(trap) + 1 + rng.int(0, 3)) % spots.length];
  for (const r of rooms) {
    for (let x = r.x0 + 1; x < r.x1; x += 2) {
      for (let z = r.z0 + 1; z < r.z1; z += 2) {
        const flip = rng.chance(0.5) ? Math.PI : 0; // tirer d'abord, décider ensuite
        const roll = rng.next();
        let key;
        let turn;
        if (r.id === "sas") {
          // Diagonale (1, 1) à 0 ou π, (1, −1) à ±π/2 : celle qui pointe le mieux vers la porte.
          const toward = Math.abs(-x - z) >= Math.abs(-x + z) ? 0 : HALF_PI;
          turn = toward + flip;
          key =
            x === 0
              ? "slab-worn"
              : trap[0] === x && trap[1] === z
                ? "slab-trapdoor"
                : crack[0] === x && crack[1] === z
                  ? "slab-cracked"
                  : "slab";
        } else {
          turn = rng.int(0, 3) * HALF_PI;
          key = roll < 0.35 ? "slab-out-cracked" : "slab-out";
        }
        put(key, x, z, turn, null, -0.2);
        counts.slabs += 1;
      }
    }
  }

  // --- Murs et portes --------------------------------------------------------------------------------------------
  // Chaque bord de pièce est découpé en modules de 2 m ; un module commun à deux pièces n'est posé qu'une fois.
  const pieces = new Map();
  const addEdge = (r, axis, line, from, to, inward) => {
    for (let c = from + 1; c < to; c += 2) {
      const key = `${axis}:${line}:${c}`;
      const piece = pieces.get(key);
      if (piece) piece.shared = true;
      else pieces.set(key, { axis, line, c, inward, room: r, shared: false });
    }
  };
  for (const r of rooms) {
    addEdge(r, "x", r.z0, r.x0, r.x1, +1); // mur nord : la pièce est vers +z
    addEdge(r, "x", r.z1, r.x0, r.x1, -1);
    addEdge(r, "z", r.x0, r.z0, r.z1, +1);
    addEdge(r, "z", r.x1, r.z0, r.z1, -1);
  }
  const wallTurn = (axis, inward) => (axis === "x" ? (inward > 0 ? 0 : Math.PI) : inward > 0 ? HALF_PI : -HALF_PI);
  const wallXZ = (axis, line, c) => (axis === "x" ? [c, line] : [line, c]);
  // La Porte-Iris (6 m de mur, face décorée vers le Sas) et la porte nord (glyphes du chambranle dans la vague).

  const addDoor = ({ axis, line, at, width, object }) => {
    const centers = width === 6 ? [at - 2, at, at + 2] : [at];
    const first = pieces.get(`${axis}:${line}:${centers[0]}`);
    for (const c of centers) pieces.delete(`${axis}:${line}:${c}`);
    const [x, z] = wallXZ(axis, line, at);
    object.position.set(x, 0, z);
    object.rotation.y = wallTurn(axis, first.inward);
    cutObject(object);
    group.add(object);
    objects.push(object);
    const door = object.userData.door;
    const open = door.opening.width;
    // Emprise : les jambages toujours, la baie tant que la porte bloque.
    for (const s of [-1, 1]) colliders.add(x + (s * (width / 2 + open / 2)) / 2, z, (width / 2 - open / 2) / 2, 0.3);
    colliders.add(x, z, open / 2, 0.3, () => door.blocking);

    counts.doors += 1;
    return door;
  };
  const iris = addDoor({
    axis: "x",
    line: 6,
    at: 0,
    width: 6,

    object: irisDoor.create({ seed: seed * 31 + 11, height: R.sas.h, state: "closed" }),
  });

  if (!vestibule) {
    const northObject = complexDoor.create({
      seed: seed * 31 + 12,
      model: "standard",
      height: R.sas.h,
      state: "closed",
      glyphs: "lit",
    });
    northObject.traverse((child) => {
      if (child.isMesh && child.name === "glow") enableReveal(child.material, reveal, GLYPH_OFF);
    });
    addDoor({ axis: "x", line: 0, at: 0, width: 2, object: northObject });
  }
  // Seuil de l'Iris : une marche de 0,20 m (surface de marche), praticable sur la largeur de l'ouverture.
  const sill = iris.opening;
  const surfaces = [{ minX: -sill.width / 2, maxX: sill.width / 2, minZ: 5.66, maxZ: 6.34, top: sill.sill }];

  // Modules de mur : le Sas (5 m, glyphes dans la vague), le vestibule (4 m, glyphes éteints). Une niche au mur
  // ouest, au nord ou au sud du pupitre selon la graine.
  const nicheAt = rng.chance(0.5) ? 1 : 5;
  const wallModel = (h, variant, glyphs) => {
    const key = `wall-${h}-${variant}-${glyphs}`;
    kit.model(
      key,
      glyphWall,
      { seed: seed * 13 + h * 7 + variant.length, variant, height: h, width: 2, glyphs },
      {
        cut: WALL_CUT,
        castShadow: true,
        reveal: glyphs === "lit" ? { mesh: "glyphs", uniform: reveal, off: GLYPH_OFF } : null,
      },
    );
    return key;
  };
  for (const piece of pieces.values()) {
    const [x, z] = wallXZ(piece.axis, piece.line, piece.c);
    const sas = piece.room.id === "sas";
    const variant = sas && piece.axis === "z" && piece.line === R.sas.x0 && piece.c === nicheAt ? "niche" : "plain";
    put(wallModel(piece.room.h, variant, sas ? "lit" : "off"), x, z, wallTurn(piece.axis, piece.inward));
    if (piece.axis === "x") colliders.add(x, z, 1, 0.3);
    else colliders.add(x, z, 0.3, 1);
    counts.walls += 1;
  }

  // Piliers d'angle carrés (ils cachent la jonction des murs) ; ceux du vestibule à sa hauteur.
  const corners = new Map();
  for (const r of rooms) {
    for (const [x, z] of [
      [r.x0, r.z0],
      [r.x1, r.z0],
      [r.x0, r.z1],
      [r.x1, r.z1],
    ]) {
      const key = `${x},${z}`;
      corners.set(key, Math.max(corners.get(key) ?? 0, r.h));
    }
  }
  for (const [key, h] of corners) {
    const [x, z] = key.split(",").map(Number);
    const model = `pillar-${h}`;
    kit.model(
      model,
      glyphColumn,
      { seed: seed + h, shape: "square", height: h, diameter: 0.9 },
      { cut: CORNER_CUT, castShadow: true },
    );
    put(model, x, z, 0, [0.9, 0.9]);
  }

  const base = {
    group,
    surfaces,
    stats: () => kit.stats(),
    dispose() {
      kit.dispose();
      objects.forEach((o) => disposeObject(o));
    },
  };
  if (vestibule) {
    kit.model("hand-lamp", handLamp, { seed: seed + 44, pose: "standing", state: "lit" }, SLAB);
    // Vestibule : la lampe portative, laissée allumée près de l'Iris.
    put("hand-lamp", 1.85, 7.0, -0.6);
    sources.push({ position: new THREE.Vector3(1.85, 0.55, 7.0), color: AMBER, radius: 2.6, strength: 0.75, dust: 6 });
    counts.furniture += 1;

    kit.build();
    group.add(kit.group);
    return {
      ...base,
      hooks: new Set(),
      update() {
        kit.update();
      },
    };
  }
  // --- Mobilier du Sas ---------------------------------------------------------------------------------------------
  const sas = R.sas;
  kit.model("bench", stoneBench, { seed: seed + 21, model: "sas" });
  kit.model("locker", equipmentLocker, { seed: seed + 24, model: "locker" }, { cut: HIDE_ON_WALL });
  kit.model(
    "grate",
    ventGrate,
    { seed: seed + 31, model: "wall", height: 0.5, light: "standby" },
    { cut: HIDE_ON_WALL },
  );
  kit.model("plaque", glyphPlaque, { seed: seed + 32, model: "inscription", height: 2.15 }, { cut: HIDE_ON_WALL });
  kit.model(
    "plaque-archives",
    glyphPlaque,
    { seed: seed + 33, model: "direction", room: 1, arrow: "none", height: 2.05 },
    { cut: HIDE_ON_WALL },
  );
  kit.model("pipe", copperPipe, { seed: seed + 35, piece: "straight", height: 3.4 }, { cut: HIDE_ON_WALL });
  kit.model("valve", wheelValve, { seed: seed + 37, height: 1.3 }, { cut: HIDE_ON_WALL });
  kit.model("cable", braidedCable, { seed: seed + 40, layout: "floor", gauge: "study", length: 2 }, SLAB);
  kit.model("trunk-open", travelTrunk, {
    seed: seed + 42,
    state: "open",
    content: rng.chance(0.6) ? "cassettes" : "tools",
  });
  kit.model("trunk-closed", travelTrunk, { seed: seed + 43, state: "closed", size: "large" });
  const posts = kit.model("posts", bronzeRailing, { seed: seed + 45, kind: "chain", segments: 2, span: 1.1 });
  // Emprise d'une rambarde : une boîte fine par segment (tracés tournés d'un quart de tour au plus).
  const railing = (x, z, rotY) => {
    put("posts", x, z, rotY);
    const c = Math.cos(rotY),
      s = Math.sin(rotY);
    for (const [x1, z1, x2, z2] of posts.userData.blocking) {
      const ax = x + x1 * c + z1 * s,
        az = z - x1 * s + z1 * c;
      const bx = x + x2 * c + z2 * s,
        bz = z - x2 * s + z2 * c;
      colliders.add((ax + bx) / 2, (az + bz) / 2, Math.abs(bx - ax) / 2 + 0.08, Math.abs(bz - az) / 2 + 0.08);
    }
    counts.furniture += 1;
  };

  // Ouest : le pupitre (posé seul : ses leviers bougent), la plaque gravée au-dessus, la grille basse sous la niche
  // opposée, un câble au sol qui longe le mur.
  const deskObject = leverDesk.create({ seed: seed + 27, model: "check" });
  deskObject.position.set(DESK.x, 0, DESK.z);
  deskObject.rotation.y = HALF_PI;
  group.add(deskObject);
  objects.push(deskObject);
  addBox(DESK.x, DESK.z, HALF_PI, [1.0, 0.55]);
  counts.furniture += 1;
  const desk = deskObject.userData.desk;
  wallItem("plaque", sas, "w", 3, 0.01);
  wallItem("grate", sas, "w", nicheAt === 1 ? 5 : 1, 0);
  put("cable", sas.x0 + 0.5, nicheAt === 1 ? 1.3 : 4.7, HALF_PI);
  // Est : deux casiers sous le tuyau ; nord : les bancs de part et d'autre de la porte, la plaque des Archives, la
  // valve près de l'angle et le tuyau qui en part.
  for (const t of [2, 4]) wallItem("locker", sas, "e", t, 0, [1.8, 0.4, 0.2]);
  for (const t of [2, 4]) wallItem("pipe", sas, "e", t, 0);
  wallItem("pipe", sas, "n", 3, 0);
  wallItem("valve", sas, "n", 4.1, 0, [0.4, 0.3, 0.15]);
  for (const t of [-2.6, 2.6]) wallItem("bench", sas, "n", t, 0.3, [2.2, 0.55]);
  wallItem("plaque-archives", sas, "n", 1.45, 0.01);
  // Sud : les malles dans les coins, de part et d'autre de l'Iris.
  put("trunk-open", -3.8, 5.15, Math.PI - 0.12, [0.8, 0.5]);
  put("trunk-closed", 3.75, 5.2, Math.PI + 0.08, [0.95, 0.6]);
  counts.furniture += 2;
  // La file d'attente : deux lignes de poteaux qui mènent de l'Iris vers le milieu du Sas, puis le pupitre.
  railing(-1.6, 4.15, HALF_PI);
  railing(1.6, 4.15, HALF_PI);
  // --- Lampes ------------------------------------------------------------------------------------------------------
  // Chaque lampe est posée deux fois, allumée et éteinte : une seule des deux copies se voit (elle s'allume au
  // passage de la vague). Deux suspendues au milieu du Sas, une applique au-dessus des casiers, une à l'ouest.
  const lampModels = {
    hanging: { asset: filamentLamp, params: { height: 3, chain: 1.5 }, cut: VIEW_HIDE, radius: 4.4, drop: 0.8 },
    wall: { asset: filamentLamp, params: { mount: "wall", height: 2.6 }, cut: HIDE_ON_WALL, radius: 3.6, drop: 0 },
  };
  const lamps = [];
  const hooks = new Set();
  const _v = new THREE.Vector3();
  const lamp = (kind, x, z, turn, lit) => {
    const spec = lampModels[kind];
    const onKey = `lamp-${kind}-on`;
    const offKey = `lamp-${kind}-off`;
    const proto = kit.model(onKey, spec.asset, { seed: seed + 70, ...spec.params, state: "lit" }, { cut: spec.cut });
    kit.model(offKey, spec.asset, { seed: seed + 70, ...spec.params, state: "off" }, { cut: spec.cut });
    const on = kit.place(onKey, x, z, turn);
    const off = kit.place(offKey, x, z, turn);
    if (kind === "hanging") hooks.add(`${x},${z}`);
    _v.copy(proto.userData.lightPoint ?? new THREE.Vector3(0, 2.5, 0)).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
    // Suspendue : la source est un peu sous l'ampoule, pour que la flaque de lumière tombe sur le sol.
    const source = {
      position: new THREE.Vector3(x + _v.x, _v.y - spec.drop, z + _v.z),
      color: AMBER,
      radius: spec.radius,
      strength: 0.62,
      on: lit,
    };
    sources.push(source);
    lamps.push({
      onKey,
      offKey,
      on,
      off,
      source,
      rest: lit,
      distance: source.position.distanceTo(_v.set(reveal.value.x, reveal.value.y, reveal.value.z)),
    });
    counts.lamps += 1;
  };
  // Endormi : une des deux suspendues (selon la graine) reste allumée.
  const keep = rng.chance(0.5) ? -2 : 2;
  const awake = state === "awake";
  lamp("hanging", -2, 3, 0, awake || keep === -2);
  lamp("hanging", 2, 3, 0, awake || keep === 2);
  {
    const [x, z, turn] = onWall(sas, "e", 3, 0);
    lamp("wall", x, z, turn, awake);
  }
  {
    const [x, z, turn] = onWall(sas, "w", nicheAt === 1 ? 4.8 : 1.2, 0);
    lamp("wall", x, z, turn, awake);
  }

  kit.build();
  group.add(kit.group);
  for (const l of lamps) {
    kit.setVisible(l.onKey, l.on, l.source.on);
    kit.setVisible(l.offKey, l.off, !l.source.on);
  }

  // --- Vérification ------------------------------------------------------------------------------------------------
  const checking = state === "check";
  // Leviers vérifiés : alternés, un sur deux abaissé (l'inverse de la graine là où elle les avait laissés).
  const verifiedLevers = desk.levers.map((_, i) => i % 2 === 0);
  const setLamp = (l, lit) => {
    if (l.source.on === lit) return;
    l.source.on = lit;
    kit.setVisible(l.onKey, l.on, lit);
    kit.setVisible(l.offKey, l.off, !lit);

    refresh();
  };
  if (checking && sequence.phase === "done") verifiedLevers.forEach((v, i) => desk.setLever(i, v));
  let time = 0;
  const near = (p, x, z, d) => Math.hypot(p.x - x, p.z - z) < d;

  const updateSequence = (target) => {
    const s = sequence;
    if (s.phase === "idle" && near(target, OPERATOR.x, OPERATOR.z, OPERATOR.radius)) {
      s.phase = "levers";
      s.start = time;
      s.lever = 0;
    }
    if (s.phase === "levers") {
      // Les leviers basculent un à un vers la position vérifiée, puis la lueur part du pupitre.
      while (s.lever < desk.levers.length && time - s.start >= (s.lever + 1) * LEVER_STEP) {
        desk.setLever(s.lever, verifiedLevers[s.lever]);
        s.lever += 1;
      }
      if (s.lever >= desk.levers.length && time - s.start >= (desk.levers.length + 2) * LEVER_STEP) {
        s.phase = "wave";
        s.start = time;
      }
    }
    if (s.phase === "wave") {
      s.radius = Math.min(WAVE_REACH, (time - s.start) * WAVE_SPEED);
      if (s.radius >= WAVE_REACH) s.phase = "done";
    }
    reveal.value.w = s.radius;
    for (const l of lamps) setLamp(l, l.rest || s.radius > l.distance);
  };

  return {
    ...base,
    hooks,
    update(target, dt, elapsed) {
      time = elapsed;
      updateSequence(target);
      kit.update();
    },
  };
}
const extensions = wings.map(wingPlan);
const studies = [
  { id: "key", z: -30, x0: 10.4, half: 4 },
  { id: "cassette", z: -42, x0: 11.4, half: 3 },
];
const rects = Object.entries({ ...ROOMS, corridor: CORRIDOR, gallery: GALLERY });
// Le plan reste disponible même quand aucun des décors voisins n'existe.
function locate(x, z, layout) {
  for (const [id, r] of layout?.rects ?? rects) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return id;
  for (const study of layout ? [] : studies)
    if (x >= study.x0 && x < 18.7 && Math.abs(z - study.z) < study.half && (x <= 18.4 || Math.abs(z - study.z) < 0.7))
      return study.id;
  if (Math.hypot(x - 21, z + 75) <= 7 || (z < -68 && z > -69 && Math.abs(x - 21) < 1.4)) return "rotunda";
  for (const e of extensions) if ((!layout || e.ray) && e.contains(x, z)) return e.ray && e.localZ(x, z) > e.d ? "link-" + e.id : e.id;
  return null;
}

// Seuils communs aux deux côtés. Les points des liaisons suivent les axes de la Rotonde.
const passages = [
  ["sas", "vestibule", { x: 0, z: 6 }],
  ["sas", "archives", { x: 0, z: 0 }],
  ["archives", "atelier", { x: 15, z: -7 }],
  ["atelier", "corridor", { x: 21, z: -12 }],
  ["corridor", "gallery", { x: 21, z: -20 }],
  ["gallery", "rotunda", { x: 21, z: -68 }],
  ...studies.map((s) => ["gallery", s.id, { x: 18.7, z: s.z }]),
  ...extensions.flatMap((e) =>
    e.ray
      ? [
          ["rotunda", "link-" + e.id, e.point(0, e.end)],
          ["link-" + e.id, e.id, e.point(0, e.d)],
        ]
      : [["gallery", e.id, e.point(0, e.end)]],
  ),
];
// Apparition tramée de la zone voisine pendant le retrait des verrous.
// Les portes elles-mêmes restent opaques pour masquer la jonction.
function prepareZone(root, id, edges) {
  const coverage = { value: 1 },
    doors = new Map();
  root.updateWorldMatrix(true, true);
  function register(obj) {
    if (obj.userData.door) {
      const pos = obj.getWorldPosition(new THREE.Vector3());
      const edge = edges.find(([a, b, p]) => (id === a || id === b) && Math.hypot(p.x - pos.x, p.z - pos.z) < 0.2);
      if (edge) doors.set(edge[0] === id ? edge[1] : edge[0], { object: obj, door: obj.userData.door, point: edge[2] });
      return;
    }
    const m = obj.material;
    if (m?.uniforms?.uRamp && !m.uniforms.uRoomCoverage) {
      m.uniforms.uRoomCoverage = coverage;
      m.fragmentShader = m.fragmentShader.replace(
        "void main() {",
        `uniform float uRoomCoverage;
 void main() {
 if(uRoomCoverage<1.0){
 vec2 a=mod(floor(gl_FragCoord.xy),4.0);
 vec2 b=mod(a,2.0);
 vec2 c=floor(a/2.0);
 float threshold=(4.0*mod(2.0*b.x+3.0*b.y,4.0)+mod(2.0*c.x+3.0*c.y,4.0)+0.5)/16.0;
 if(uRoomCoverage<=threshold) discard;
 }`,
      );
    }
    for (const child of obj.children) register(child);
  }
  register(root);
  return { coverage, doors };
}
function makeCeiling(seed, r, hookSet, key) {
  const ceilingKit = new InteriorKit();
  ceilingKit.model(
    "vault",
    cofferedVault,
    { seed: seed + 80 + key, display: "ceiling", hook: "none" },
    { castShadow: false },
  );
  ceilingKit.model(
    "vault-hook",
    cofferedVault,
    { seed: seed + 81 + key, display: "ceiling", hook: "hook" },
    { castShadow: false },
  );
  for (let x = r.x0 + 1; x < r.x1; x += 2) {
    for (let z = r.z0 + 1; z < r.z1; z += 2)
      ceilingKit.place(hookSet.has(`${x},${z}`) ? "vault-hook" : "vault", x, z, 0, r.h);
  }
  ceilingKit.build();
  ceilingKit.group.visible = false;
  return ceilingKit;
}

function buildZone(context) {
  const { id, seed, counts, colliders } = context;
  if (context.layout?.rooms[id]) {
    const part = context.layout.build(context);
    const roof = makeCeiling(seed, context.layout.rooms[id], new Set(), 30);
    return {
      ...part,
      ceiling: roof.group,
      dispose() {
        roof.dispose();
        part.dispose();
      },
    };
  }
  const r = ROOMS[id];
  const study = studies.find((s) => s.id === id);
  if (!r && !study) {
    const wing = extensions.find((e) => e.id === id || "link-" + e.id === id);
    if (wing) return buildWing(wing, { ...context, link: id !== wing.id });
    return { ...buildGallery(context), h: { corridor: CORRIDOR, gallery: GALLERY, rotunda: ROTUNDA }[id].h };
  }
  const entry = id === "sas" || id === "vestibule";
  const part = entry
    ? buildEntrance(context)
    : study
      ? buildStudy({ ...context, z: study.z, seed: seed + (id === "key" ? 0 : 41) })
      : id === "archives"
        ? buildArchives(context)
        : buildAtelier(context);
  const roof = r && makeCeiling(seed, r, part.hooks, id === "archives" ? 10 : id === "atelier" ? 20 : 0);

  let back;
  if (!entry) {
    const x = study ? 18.7 : id === "archives" ? 0 : 15,
      z = study ? study.z : id === "archives" ? 0 : -7;
    back = complexDoor.create({
      model: study ? "study" : "standard",
      number: id === "key" ? 1 : 2,
      seed,
      height: study ? 4 : id === "archives" ? 5 : 7,
      state: "closed",
    });
    back.position.set(x, 0, z);
    back.rotation.y = study ? HALF_PI : id === "archives" ? 0 : -HALF_PI;
    cutObject(back);
    part.group.add(back);
    counts.doors++;
    const door = back.userData.door;
    colliders.add(x, z, id === "archives" ? 1 : 0.3, id === "archives" ? 0.3 : 1, () => door.blocking);

    if (!study) {
      const opening = door.opening.width / 2;
      for (const sign of [-1, 1]) {
        const offset = (sign * (1 + opening)) / 2,
          half = (1 - opening) / 2;
        if (id === "archives") colliders.add(x + offset, z, half, 0.3);
        else colliders.add(x, z + offset, 0.3, half);
      }
    }
  }
  return {
    ...part,
    ceiling: roof ? roof.group : part.ceiling,
    h: r?.h ?? part.h,
    update(target, dt, time) {
      if (entry) part.update(target, dt, time);
      else part.update(time);
    },
    dispose() {
      if (back) disposeObject(back);
      roof?.dispose();
      part.dispose();
    },
  };
}

export function createAncientComplex({ seed = 1, state = "check", diorama = false, layout = null } = {}) {
  const zoneAt = (x, z) => locate(x, z, layout);
  const edges = layout ? [...layout.edges, ...passages.filter(([a]) => a === "rotunda" || a.startsWith("link-"))] : passages;
  seed = THREE.MathUtils.clamp(Math.round(seed) || 0, 0, 9999);
  if (!(state in SAS_STATES)) state = "check";
  const group = new THREE.Group();
  const bounds = { minX: -16, maxX: 55, minZ: -122, maxZ: 11 };

  const story = createStudySequence();
  const sequence = {
    phase: state === "check" ? "idle" : "done",
    start: 0,
    lever: 0,
    radius: state === "awake" ? WAVE_REACH : 0,
  };
  const first = layout ? layout.spawn.clone() : new THREE.Vector3(0, 0, 4.2);
  const last = first.clone();
  const focus = new THREE.Vector3();
  // Le plan, les étapes et la progression survivent au démontage de la pièce.
  let current,
    time = 0,
    thirdPerson = false,
    daylight = null;
  if (!diorama) {
    daylight = createDaylight({ azimuth: THREE.MathUtils.degToRad(160), elevation: THREE.MathUtils.degToRad(62) });
    daylight.setSun(THREE.MathUtils.degToRad(160), THREE.MathUtils.degToRad(62));
    group.add(daylight.light, daylight.light.target);
  }
  const unlocked = () => sequence.phase === "done";
  const route = layout?.route ?? [
    { x: 0, z: 2.0, pass: true },
    { x: -3.3, z: 2.6, pass: true },
    { x: -3.35, z: 2.6 }, // devant le pupitre : la vérification commence
    { x: -0.3, z: 1.8, pass: true, gate: () => unlocked(), wait: [-3.35, 2.6] },
    { x: 0, z: 1.7 }, // devant la porte nord, qui s'ouvre

    { x: 0, z: -1.6, pass: true },
  ];
  let routeIndex = 0,
    planned = !!layout;
  // Le tour des Archives : le catalogue, l'escalier à vis (on entre sous le palier, puis on monte marche à marche),
  // la mezzanine d'un bout à l'autre, la descente, les tables et les échelles, le retour à la porte du Sas.
  function archivesTour(archives) {
    const st = archives.stair;
    const at = archives.stairAt;
    const c = Math.cos(at.rotY),
      sn = Math.sin(at.rotY);
    // Point du repère de l'escalier (rayon, angle de montée depuis +z, sens « left ») vers le monde.
    const point = (radius, t, extra = {}) => {
      const lx = Math.sin(t) * radius,
        lz = Math.cos(t) * radius;
      return { x: at.x + c * lx + sn * lz, z: at.z - sn * lx + c * lz, pass: true, ...extra };
    };
    const step = st.treads[1].a0 - st.treads[0].a0;
    const enter = st.landing.a0 - 2 * step; // sous les dernières marches, assez haut pour passer dessous
    // Dans l'escalier, une étape par marche, atteinte à 0,25 m : la balade suit l'hélice sans couper vers le noyau.
    const tight = { reach: 0.25 };
    const below = [
      point(1.75, enter),
      point(0.66, enter, tight),
      point(0.66, st.landing.a0 + 0.2, tight),
      point(0.66, st.landing.a1 - 0.15, tight),
    ];
    const up = st.treads.map((tr) => point(0.66, (tr.a0 + tr.a1) / 2, tight));
    const landing = [point(0.66, 0, tight), point(1.6, 0, tight)];
    const m = archives.mezzanine;
    return [
      { x: 0, z: -1.6, pass: true, archives: true },
      { x: 0, z: -5.0, pass: true }, // l'allée entre les tables de l'ouest
      { x: 3.6, z: -5.0, pass: true },
      { x: 4.0, z: -7.5, pass: true },
      { x: 6, z: -7.5 }, // face au catalogue
      { x: 2.0, z: -7.7, pass: true },
      { x: 0, z: -7.7, pass: true },
      ...below,
      ...up,
      ...landing,
      { x: m.x - 2, z: m.z, pass: true },
      { x: m.x + 4, z: m.z }, // sur la mezzanine, devant les rangs hauts
      { x: at.x + 0.6, z: m.z, pass: true },
      ...landing.slice().reverse(),
      ...up.slice().reverse(),
      ...below.slice().reverse(),
      { x: 0, z: -7.7, pass: true },
      { x: 3.6, z: -7.7, pass: true },
      { x: 3.6, z: -3.2, pass: true },
      { x: 7.3, z: -3.3 }, // au pied d'une échelle roulante
      { x: 3.6, z: -3.2, pass: true },
      { x: 3.6, z: -5.0, pass: true },
      ...atelierTour(),
      { x: 0, z: -5.0, pass: true },
      { x: 0, z: -1.6, pass: true },
    ];
  }

  // L'aller-retour à l'Atelier : on longe le catalogue, on passe entre les tables de l'est, la porte s'ouvre ; dans
  // l'Atelier, le four et l'enclume, le portique (on attend la caisse), le tour, le mur est, l'établi, puis retour.
  function atelierTour() {
    const toDoor = [
      { x: 3.6, z: -7.6, pass: true },
      { x: 8.6, z: -7.6, pass: true },
      { x: 9.0, z: -5.0, pass: true },
      { x: 12.1, z: -5.2, pass: true },
      { x: 13.4, z: -6.9 }, // devant la porte de l'Atelier, qui s'ouvre
    ];
    return [
      ...toDoor,
      { x: 16.0, z: -7.0, pass: true, wait: [14.2, -7.0], atelier: true },
      { x: 19.4, z: -7.6 }, // face au four et à l'enclume
      { x: 20.2, z: -6.3, pass: true },
      { x: 22.6, z: -6.2 }, // devant le portique : la caisse monte et descend
      { x: 25.0, z: -6.6, pass: true }, // on le contourne par l'est
      { x: 25.0, z: -9.7, pass: true },
      { x: 23.6, z: -10.1 }, // devant le tour
      ...galleryTour(),
      { x: 25.0, z: -9.7, pass: true },
      { x: 25.0, z: -6.4, pass: true },
      { x: 24.6, z: -5.0 }, // devant la table à calques
      { x: 23.6, z: -3.5, pass: true },
      { x: 21.4, z: -3.5 }, // devant l'établi
      { x: 19.6, z: -3.6, pass: true },
      { x: 19.3, z: -5.8, pass: true },
      { x: 16.0, z: -7.0, pass: true },
      { x: 13.4, z: -6.9, pass: true, wait: [15.8, -7.0] },
      ...toDoor.slice(0, -1).reverse(),
      { x: 3.6, z: -5.0, pass: true },
    ];
  }

  // Par la baie nord de l'Atelier : le couloir, la Galerie, la Rotonde, puis retour devant le tour.
  function galleryTour() {
    const steps = hallTour();

    // Les détours sont insérés avant leur point d’ancrage, du dernier au premier.
    for (const e of extensions.slice().reverse()) {
      const start = e.ray ? { x: ROTUNDA.x, z: ROTUNDA.z } : { x: 21, z: e.z };
      const i = steps.findIndex((p) => p.z <= start.z);
      const stop = { x: e.spawn.x, z: e.spawn.z };
      steps.splice(i, 0, start, stop, start);
    }
    return steps;
  }

  let neighbor = null,
    transition = null,
    halos = null;
  function mount(id) {
    const colliders = new BoxColliders(),
      walk = new WalkSurfaces({ stepUp: STEP_UP }),
      sources = [];
    const counts = { rooms: 1, slabs: 0, walls: 0, doors: 0, furniture: 0, lamps: 0 };
    let dust;
    const part = buildZone({
      layout,
      id,
      seed,
      state,
      story,
      counts,
      colliders,
      walk,
      sources,
      sequence,
      cutObject,
      refresh() {
        halos?.refresh();
        dust?.refresh();
      },
    });
    const root = new THREE.Group();
    root.name = id;
    root.add(part.group, part.ceiling);
    group.add(root);
    part.ceiling.visible = thirdPerson;
    if (layout) {
      layout.illuminate(root);
      sources.length = 0;
    }
    if (!diorama && sources.length) {
      dust = createLampDust(sources, { perLamp: 10, lamps: 5 });
      root.add(dust.mesh);
    }

    return { id, root, part, counts, colliders, walk, dust, sources, ...prepareZone(root, id, edges) };
  }
  function syncView() {
    current.root.visible = true;
    current.part.ceiling.visible = thirdPerson;
    if (neighbor) {
      // En coupe, chaque salle garde sa propre porte au franchissement.
      neighbor.root.visible = thirdPerson;
      neighbor.part.ceiling.visible = thirdPerson;
      transition.reverse.object.visible = !thirdPerson;
    }
    halos?.dispose();
    halos = diorama || layout ? null : createHaloPool([...current.sources, ...(thirdPerson && neighbor ? neighbor.sources : [])]);
  }
  function release(zone) {
    if (!zone) return;
    group.remove(zone.root);
    zone.dust?.dispose();
    zone.part.dispose();
    if (zone.id === "oracle" || zone.id === "gate") story.detach();
  }
  function enter(id, player) {
    if (!id || current?.id === id) return;
    last.copy(player);
    if (neighbor?.id === id) {
      [current, neighbor] = [neighbor, current];
      current.coverage.value = 1;
      if (current.dust) current.dust.mesh.visible = true;
      if (!thirdPerson) syncView();
    } else {
      release(neighbor);
      release(current);
      neighbor = transition = null;
      current = mount(id);
      syncView();
    }
    if (id === "archives" && !planned) {
      route.push(...archivesTour(current.part), { x: 0, z: 2, pass: true }, { x: 0, z: 4.2, pass: true });
      planned = true;
    }
    story.visit(id);
  }
  function updatePassage(player, dt) {
    const distance = ({ point }) => Math.hypot(player.x - point.x, player.z - point.z);
    if (!transition) {
      let best = Infinity;
      for (const [id, gate] of current.doors) {
        if (current.id === "sas" && !unlocked() && (id === "archives" || player.z <= 4.6)) continue;
        const d = distance(gate);
        const limit = current.id === "gallery" && gate.door.opening.width < 2 ? 2.16 : 2.55;
        if (d < limit && d < best) {
          best = d;
          transition = { from: current.id, to: id, gate, progress: 0 };
        }
      }
    }
    if (!transition) return;
    const t = transition;
    const near = distance(t.gate) < 2.65;
    if ((near && t.progress === 1) || dt <= 0) return;
    const duration = t.gate.door.duration ?? 1.6;
    t.progress = THREE.MathUtils.clamp(t.progress + (near ? dt : -dt * 1.35) / duration, 0, 1);
    // Laisser le mécanisme démarrer à l'écran avant de construire la destination.
    if (!neighbor && t.progress >= 0.08) {
      neighbor = mount(t.to);
      // Restaurer le décor visible sans déclencher la collecte derrière la porte.
      story.restore(t.to);
      if (t.to === "sas") neighbor.part.update(player, 0, time);
      t.reverse = neighbor.doors.get(t.from);
      syncView();
    }
    t.gate.door.setOpen(t.progress);
    if (neighbor) {
      t.reverse.door.setOpen(t.progress);
      neighbor.coverage.value = THREE.MathUtils.smoothstep(t.progress, 0.08, 0.24);
      if (neighbor.dust) neighbor.dust.mesh.visible = t.progress > 0.22;
    }
    if (t.progress === 0) {
      if (neighbor) {
        if (current.id === t.to) t.reverse.object.visible = true;
        release(neighbor);
        neighbor = null;
        syncView();
      }
      transition = null;
    }
  }
  enter(layout?.start ?? "sas", first);
  return {
    group,
    seed,
    state,
    bounds,
    story,
    sequence,
    spawn: first,
    spawnHeading: Math.PI,
    interior: true,
    center: layout?.center.clone() ?? new THREE.Vector3(0, 0, 3),
    meters: layout ? layout.rooms[layout.start].x1 - layout.rooms[layout.start].x0 : 10,
    get room() {
      return current.id;
    },
    get counts() {
      return current.counts;
    },
    /** On ne recule pas jusqu'à voir le vide autour des pièces, ni ne se couche au ras du sol. */
    viewLimits: { minZoom: 0.8, minElevation: THREE.MathUtils.degToRad(22) },
    /** Brume : un voile sombre tramé au fond de la pièce (isométrique : compté depuis le point regardé). */
    fog: layout ? { third: { near: 0, far: 0, max: 0 } } : { iso: { near: 2, far: 14, max: 0.5 }, third: { near: 3, far: 16, max: 0.55 } },

    heightAt(x, z, y = 0) {
      let h = 0;
      for (const s of current.part.surfaces ?? []) if (x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ) h = s.top;
      return current.walk.heightAt(x, z, y, h);
    },
    ceilingAt(x, z) {
      return current.part.clearance?.(x, z) ?? current.part.h;
    },
    setThirdPerson(value) {
      if (thirdPerson === value) return;
      thirdPerson = value;
      syncView();
    },
    collide(p, radius, y, probe = false) {
      // La caméra sonde plusieurs points par image, sans changer de salle.
      if (probe) {
        current.walk.forget(p);
        current.colliders.collide(p, radius, 0);
        current.walk.collide(p, radius, 0, (x, z, h) => this.heightAt(x, z, h));
        const probeZone = zoneAt(p.x, p.z);
        if (probeZone !== current.id && probeZone !== neighbor?.id) {
          p.x = last.x;
          p.z = last.z;
        }
        return;
      }
      if (y === undefined) {
        enter(zoneAt(p.x, p.z), p);
        current.walk.forget(p);
        y = 0;
      }
      current.colliders.collide(p, radius, y);
      current.walk.collide(p, radius, y, (x, z, h) => this.heightAt(x, z, h));
      const next = zoneAt(p.x, p.z);
      if (!next || (next !== current.id && current.doors.get(next)?.door.blocking)) {
        p.x = last.x;
        p.z = last.z;
      } else {
        last.copy(p);
        enter(next, p);
      }
    },
    strollTarget() {
      if (routeIndex >= route.length) routeIndex = 0;
      const step = route[routeIndex];
      if (step.gate && !step.gate()) return { x: step.wait[0], z: step.wait[1] };
      routeIndex++;
      return step;
    },
    setMood() {},
    update({ camera, target, player = target, dt = 0, viewRadius = 15, shadows }) {
      time += dt;
      enter(zoneAt(player.x, player.z), player);
      current.part.update(player, dt, time);
      updatePassage(player, dt);
      story.update();
      if (thirdPerson && camera) {
        camera.getWorldDirection(focus);
        focus.y = 0;
        focus.normalize().multiplyScalar(4).add(target);
      } else focus.copy(target);
      halos?.update(focus, time, camera);
      current.dust?.update(focus, camera);
      if (thirdPerson) neighbor?.dust?.update(focus, camera);
      if (shadows && daylight) daylight.update(target, Math.min(viewRadius + 6, 30));
    },
    stats() {
      return { ...current.part.stats(), fraction: 1 };
    },
    dispose() {
      halos?.dispose();
      release(neighbor);
      release(current);
      daylight?.dispose();
      group.clear();
    },
  };
}

// Seuls les temps et les clefs sont conservés. Les références aux objets 3D sont retirées à chaque sortie.
function createStudySequence() {
  const openingDuration = 9.5;
  const keys = new Set(),
    inserted = new Set(),
    times = new Map();
  const now = () => sharedUniforms.uTime.value;
  let wake = Infinity,
    alignment = Infinity;
  return {
    keys,
    inserted,
    locks: [],
    steles: [],
    detach() {
      this.locks = [];
      this.steles = [];
      this.gate = this.circle = this.tower = null;
    },
    get opened() {
      return now() >= alignment + openingDuration;
    },
    collect(n) {
      if ([1, 2, 3].includes(n)) keys.add(n);
    },
    insert(n, t = now()) {
      if (!keys.has(n) || inserted.has(n)) return false;
      inserted.add(n);
      times.set(n, t);
      if (inserted.size === 3) {
        wake = t + 1.1;
        alignment = t + 7.1;
      }
      return true;
    },
    align(t = now()) {
      alignment = t;
      this.steles.forEach((s, i) => s.align(t + 0.5 * i));
      this.circle?.align(t + 3.5);
      this.gate?.open(t, openingDuration);
    },
    update() {
      for (const slot of this.locks) slot.key.visible = now() >= slot.at;
    },
    visit(id) {
      this.collect(["key", "cassette", "prism"].indexOf(id) + 1);
      if (id === "oracle") {
        for (let n = 1; n <= 3; n++) this.insert(n, now() + (n - 1) * 1.4);
      }
      this.restore(id);
    },
    restore(id) {
      if (id === "oracle") {
        for (const [n, t] of times) {
          const slot = this.locks[n - 1];
          slot.lock.insert(n, t);
          slot.at = t;
        }
        if (Number.isFinite(wake)) this.tower.awaken(wake);
      }
      if (id === "gate" && Number.isFinite(alignment)) this.align(alignment);
      this.update();
    },
  };
}
