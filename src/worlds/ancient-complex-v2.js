import * as THREE from "three";
import { createAncientComplex } from "./ancient-complex.js";
import { addImpact, addPrismBeams, wings, wingPlan } from "./ancient-complex-wings.js";
import { InteriorKit } from "./kit/interior.js";
import { disposeObject, rgb } from "../engine/toon-material.js";
import * as wallPanel from "../assets/buildings/structure/wall-panel.js";
import * as wallGauge from "../assets/props/machines/wall-gauge.js";
import * as chalkBoard from "../assets/props/decor/chalk-board.js";
import * as partsShelf from "../assets/furniture/storage/parts-shelf.js";
import * as dataCassette from "../assets/props/books/data-cassette.js";
import * as glyphWall from "../assets/buildings/structure/glyph-wall.js";
import * as glyphFloorSlab from "../assets/buildings/structure/glyph-floor-slab.js";
import * as complexDoor from "../assets/buildings/structure/complex-door.js";
import * as irisDoor from "../assets/buildings/structure/iris-door.js";
import * as drawerArchive from "../assets/furniture/storage/drawer-archive.js";
import * as cardCatalogue from "../assets/furniture/tables/card-catalogue.js";
import * as stoneTable from "../assets/furniture/tables/stone-table.js";
import * as bronzeStool from "../assets/furniture/seating/bronze-stool.js";
import * as articulatedLamp from "../assets/furniture/lighting/articulated-lamp.js";
import * as rollingLadder from "../assets/buildings/structure/rolling-ladder.js";
import * as artisanAutomaton from "../assets/props/artifacts/artisan-automaton.js";
import * as coolingTank from "../assets/props/machines/cooling-tank.js";
import * as coilFurnace from "../assets/props/machines/coil-furnace.js";
import * as workbench from "../assets/furniture/tables/workbench.js";
import * as metalLathe from "../assets/props/machines/metal-lathe.js";
import * as hoistGantry from "../assets/props/machines/hoist-gantry.js";
import * as leverDesk from "../assets/props/machines/lever-desk.js";
import * as recordingConsole from "../assets/props/machines/recording-console.js";
import * as copperPipe from "../assets/props/machines/copper-pipe.js";
import * as wheelValve from "../assets/props/machines/wheel-valve.js";
import * as brassFloorRing from "../assets/buildings/structure/brass-floor-ring.js";
import * as testAltar from "../assets/props/machines/test-altar.js";
import * as sensorCrown from "../assets/props/machines/sensor-crown.js";
import * as glassBell from "../assets/props/machines/glass-bell.js";
import * as keyDisc from "../assets/props/artifacts/key-disc.js";
import * as masterCassette from "../assets/props/artifacts/master-cassette.js";
import * as projectionScreen from "../assets/props/machines/projection-screen.js";
import * as opticalBench from "../assets/props/machines/optical-bench.js";
import * as phasePrism from "../assets/props/artifacts/phase-prism.js";
import * as arcProjector from "../assets/props/machines/arc-projector.js";
import * as strikeArm from "../assets/props/machines/strike-arm.js";
import * as resonantHammer from "../assets/props/artifacts/resonant-hammer.js";
import * as sandTable from "../assets/props/machines/sand-table.js";
import * as sensorTripod from "../assets/props/machines/sensor-tripod.js";
import * as wakeHarness from "../assets/props/machines/wake-harness.js";
import * as stoneBench from "../assets/furniture/seating/stone-bench.js";
import * as displayCase from "../assets/furniture/storage/display-case.js";
import * as filamentChandelier from "../assets/furniture/lighting/filament-chandelier.js";

// Les seuils ont une seule définition pour le décor, les collisions et la transition.
const rooms = {
  machines: { x0: 11, x1: 31, z0: -12, z1: 4, h: 7 },
  archives: { x0: -13, x1: 11, z0: -12, z1: 6, h: 7 },
  atelier: { x0: 31, x1: 49, z0: -12, z1: 4, h: 7 },
  gallery: { x0: 15, x1: 27, z0: -68, z1: -12, h: 7 },
};
const edges = [
  ["machines", "archives", { x: 11, z: -4 }],
  ["machines", "atelier", { x: 31, z: -4 }],
  ["machines", "gallery", { x: 21, z: -12 }],
  ["gallery", "rotunda", { x: 21, z: -68 }],
];
const labs = [
  ["key", -20, -1],
  ["cassette", -34, -1],
  ["prism", -48, -1],
  ["hammer", -26, 1],
  ["wake", -46, 1],
];
for (const [i, [id, z, sign]] of labs.entries()) {
  const x = 21 + sign * 6;
  rooms[id] = { x0: sign < 0 ? 3 : x, x1: sign < 0 ? x : 41, z0: z - 7, z1: z + 7, h: 7 };
  edges.push(["gallery", id, { x, z, number: i + 1 }]);
}

const pi = Math.PI;
const cut = { rule: "wall", height: -1 };

function build({ id, seed, colliders, counts, cutObject }) {
  const { x0, x1, z0, z1, h } = rooms[id];
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const kit = new InteriorKit();
  const group = new THREE.Group();
  const surfaces = [];
  const objects = [];
  const exits = edges.filter(([a, b]) => a === id || b === id);
  const wallGlow = labs.some(([lab]) => lab === id) ? "cyan" : "amber";
  const guides = exits.map(([, , p]) => p);
  const tones = { amber: "#ffcb79", cyan: "#83e6eb" };
  for (const [key, color] of Object.entries({ basalt: null, ...tones })) {
    const slab = kit.model(key, glyphFloorSlab, { seed, groove: color ? "amber" : "dark" }, { castShadow: false });
    if (color) slab.getObjectByName("groove").material.uniforms.uRamp.value.fill(rgb(color));
  }
  // Deux files de chevrons le long des axes. Les branches cyan annoncent les expériences.
  for (let x = x0 + 1; x < x1; x += 2) {
    for (let z = z0 + 1; z < z1; z += 2) {
      const along = id === "gallery" && Math.abs(x - cx) === 1;
      const branch = guides.some(p => {
        if (p.x === x0 || p.x === x1)
          return Math.abs(z - p.z) <= 1 && (x - cx) * (p.x - cx) > 0;
        return Math.abs(x - p.x) === 1 && (z - cz) * (p.z - cz) > 0;
      });
      const key = along ? "amber" : branch ? (id === "machines" ? "amber" : "cyan") : "basalt";
      kit.place(key, x, z, (x < cx) === (z < cz) ? 0 : pi / 2, -0.2);
      counts.slabs++;
    }
  }

  // Abscisse le long du mur, puis projection sur x ou z selon la façade.
  function wall(vertical, axis, from, to, angle) {
    const point = t => vertical ? [axis, t] : [t, axis];
    const block = (lo, hi, active = null) => {
      const half = (hi - lo) / 2;
      if (half > 0) colliders.add(...point((lo + hi) / 2), vertical ? 0.3 : half, vertical ? half : 0.3, active);
    };
    function span(lo, hi) {
      block(lo, hi);
      for (let t = lo; t < hi; ) {
        const width = Math.min(2, hi - t);
        kit.model("wall" + width, glyphWall, { seed, width, height: h, glyphs: "lit", glow: wallGlow }, { cut });
        kit.place("wall" + width, ...point(t + width / 2), angle);
        counts.walls++;
        t += width;
      }
    }
    const row = exits.filter(([, , p]) => (vertical ? p.x : p.z) === axis);
    const at = ([, , p]) => vertical ? p.z : p.x;
    let cursor = from;
    for (const edge of row.sort((a, b) => at(a) - at(b))) {
      const [, dest, { x, z, number }] = edge;
      const iris = dest === "wake";
      const t = at(edge), half = iris ? 3 : 2;
      span(cursor, t - half);
      cursor = t + half;
      const door = iris
        ? irisDoor.create({ seed, height: h, state: "closed", glow: "cyan" })
        : complexDoor.create({ seed, height: h, model: number ? "link" : "double", number: number ?? 1, state: "closed", glyphs: "lit" });
      door.position.set(x, 0, z);
      door.rotation.y = angle;
      cutObject(door);
      objects.push(door);
      counts.doors++;
      const mechanism = door.userData.door;
      const gap = mechanism.opening.width / 2;
      block(t - half, t - gap);
      block(t + gap, t + half);
      block(t - gap, t + gap, () => mechanism.blocking);
      if (iris) surfaces.push({ minX: x - 0.34, maxX: x + 0.34, minZ: z - gap, maxZ: z + gap, top: mechanism.opening.sill });
    }
    span(cursor, to);
  }
  wall(false, z0, x0, x1, 0);
  wall(false, z1, x0, x1, pi);
  wall(true, x0, z0, z1, pi / 2);
  wall(true, x1, z0, z1, -pi / 2);

  // Emprises des meubles exprimées dans leur repère, avec l'origine des étagères au mur.
  function put(asset, u, v, box, params = {}, yaw = 0, y = 0, hide = false) {
    const x = cx + u, z = cz + v;
    const key = asset.meta.id + JSON.stringify(params) + hide;
    const prototype = kit.model(key, asset, { seed: seed + counts.furniture, ...params }, hide ? { cut } : {});
    kit.place(key, x, z, yaw, y);
    counts.furniture++;
    if (box) {
      const [w, d, offset = 0] = box;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      colliders.add(x + offset * s, z + offset * c,
        (Math.abs(c * w) + Math.abs(s * d)) / 2, (Math.abs(s * w) + Math.abs(c * d)) / 2);
    }
    return prototype;
  }
  const robot = (u, v, yaw, tools = "claw") =>
    put(artisanAutomaton, u, v, [1.22, 0.85], { state: "standing", tools }, yaw);
  const ring = (radius, v = 0) => put(brassFloorRing, 0, v, null, { model: "boundary", radius });
  const lamp = (u, v) => {
    put(filamentChandelier, u, v, null, { height: 5, chain: 2, state: "lit" }, 0, 0, true);
    counts.lamps++;
  };
  const signs = [-1, 1];
  const exhibit = new THREE.Group();
  exhibit.position.set(cx, 0, cz);
  objects.push(exhibit);
  let animate = () => {};
  if (id === "machines") {
    ring(3.5);
    for (const s of signs) {
      put(coolingTank, s * 7.9, -6.3, [1.5, 1.5]);
      put(coilFurnace, s * 5, -6.3, [1.6, 1.6], { state: "full" });
      for (const u of [3.2, 5.2, 7.2]) put(copperPipe, s * u, -7.7, null, { piece: "straight", height: 3.4 }, 0, 0, true);
      put(wallGauge, s * 4, -7.58, null, {}, 0, 2.15, true);
      put(wallPanel, s * 6.4, 7.6, null, { model: "wood" }, pi, 1.65, true);
      put(wheelValve, s * 4, -7.7, null, { height: 1.3 }, 0, 0, true);
      put(recordingConsole, s * 5, -3.6, [1.6, 0.9]);
      robot(s * 2.8, -2.2, -s * 0.6);
      robot(s * 4.4, 3.2, -s * 1.2, "chisel");
      put(workbench, s * 6, 5.4, [2.7, 1], { clutter: "used" }, pi);
      put(coolingTank, s * 8.1, 5.5, [1.5, 1.5], { state: "low" });
      lamp(s * 5, 0);
    }
  } else if (id === "archives") {
    for (const s of signs) {
      for (let u = -10; u <= 10; u += 2.5)
        put(drawerArchive, u, s * 8.7, [2.45, 0.8, 0.4], { width: 2.45, drawers: "few" }, s > 0 ? pi : 0, 0, true);
      put(rollingLadder, 0, s * 7.9, [0.8, 1, 0.5], { height: 5 }, s > 0 ? pi : 0, 0, true);
      for (const u of [-4, 5]) {
        put(stoneTable, u, s * 4, [2.4, 1], { kind: "reading" }, s > 0 ? 0 : pi);
        put(dataCassette, u - 0.55, s * 4, null, { pose: "stack", color: "green" }, s * 0.3, 0.85);
        put(articulatedLamp, u + 0.8, s * 4, null, { kind: "reading", mount: "desk", state: "lit" }, -0.6, 0.85);
        for (const dx of [-0.65, 0.65]) put(bronzeStool, u + dx, s * 5, [0.45, 0.45]);
        lamp(u, s * 4);
      }
    }
    for (const z of [-5, -2.5, 0, 2.5, 5])
      put(drawerArchive, -11.7, z, [2.45, 0.8, 0.4], { width: 2.45, drawers: "few" }, pi / 2, 0, true);
    put(cardCatalogue, -8, 0, [3.3, 3.3], { lamp: "lit", stem: 4.2 });
  } else if (id === "atelier") {
    for (const z of [-5, -2.5, 0, 2.5, 5])
      put(partsShelf, 8.7, z, [2, 0.5, 0.25], { model: "parts" }, -pi / 2, 0, true);
    put(chalkBoard, -4, -7.6, null, { model: "diagram" }, 0, 1.8, true);
    put(hoistGantry, 3, -4.5, [3.6, 1.8], { state: "loop", load: "gear" });
    put(metalLathe, -4, -6, [1.8, 1], { state: "running" });
    put(coilFurnace, -1, -6, [1.6, 1.6], { state: "full" });
    for (const s of signs) {
      put(workbench, s * 4, 4, [2.7, 1], { kind: s > 0 ? "central" : "watchmaker", clutter: "used" }, pi);
      robot(s * 4, 2.6, 0);
      lamp(s * 4, 0);
    }
  } else if (id === "gallery") {
    for (const v of [-20, -8, 6, 20]) lamp(0, v);
    for (const s of signs) {
      for (const v of [-19, -5, 9]) {
        const z = s < 0 ? v : v + 3;
        put(wallPanel, s * 5.6, z, null, { model: "relief" }, -s * pi / 2, 1.55, true);
        put(stoneBench, s * 4.9, z, [2.5, 0.9], { model: "gallery" }, -s * pi / 2);
      }
      put(displayCase, s * 4.9, -24, [2.2, 1], { model: "conservation", content: "tablet" }, -s * pi / 2);
    }
    ring(3, -20);
  } else {
    // Les instruments secondaires restent en périphérie, hors du chemin de la porte.
    for (const s of signs) {
      put(wallPanel, s * 3.5, -6.6, null, { model: id === "hammer" ? "wood" : "felt" }, 0, 1.55, true);
      put(chalkBoard, s * 2.6, 6.6, null, { model: s < 0 ? "formula" : "diagram" }, pi, 1.7, true);
    }
    const west = guides[0].x === x1;
    const back = west ? x0 - cx + 0.3 : x1 - cx - 0.3;
    for (const z of [-3, 0, 3])
      put(partsShelf, back, z, [2, 0.5, 0.25], { model: id === "cassette" ? "prints" : "parts" }, west ? pi / 2 : -pi / 2, 0, true);
    if (id === "hammer") put(brassFloorRing, 0, 0, null, { model: "sound" });
    else ring(2.5);
    lamp(0, 0);
    put(recordingConsole, -3.6, 5.4, [1.6, 0.9], {}, pi);
    put(stoneBench, 2.8, 5.4, [2.5, 0.9], { model: "gallery" }, pi);
    if (id === "key") {
      const altar = put(testAltar, 0, 0, [2, 2]);
      put(sensorCrown, 0, 0);
      put(keyDisc, 0, 0, null, { model: "study" }, 0, altar.userData.altar.discCenter.y - 0.02);
      const bell = glassBell.create({ seed });
      bell.position.set(cx, 1, cz);
      objects.push(bell);
      animate = t => bell.userData.bell.setLift(0.5 - 0.5 * Math.cos(t * 0.75));
      for (const s of signs) put(sensorTripod, s * 3, -3, [0.7, 0.7], { pitch: -10 }, -s * 0.8);
    } else if (id === "cassette") {
      put(leverDesk, 0, 0, [1.6, 1], { model: "reader", cassette: "loaded" });
      const tape = masterCassette.create({ seed, model: "reader" });
      tape.position.set(cx, 1.005, cz + 0.057);
      tape.rotation.x = 25 * pi / 180;
      objects.push(tape);
      const screen = put(projectionScreen, 0, -6.4, [3.4, 0.5], {}, 0, 0.9, true);
      screen.userData.screen.setReading(true, 0);
      put(arcProjector, 0, -2, [0.9, 0.9], { model: "lantern", pitch: 10 }, pi);
    } else if (id === "prism") {
      put(opticalBench, 0, -0.8, [0.55, 5]);
      put(phasePrism, 0, -0.8, null, {}, 0, 1.1);
      const projector = arcProjector.create({ seed, model: "arc", beam: "lens", pitch: -5 });
      projector.position.z = 2.07;
      projector.rotation.y = pi;
      projector.scale.setScalar(0.85);
      exhibit.add(projector);
      colliders.add(cx, cz + 2.07, 0.41, 0.34);
      addPrismBeams(exhibit);
      put(projectionScreen, 0, -4, [3.5, 0.6], { model: "analysis" });
    } else if (id === "hammer") {
      put(strikeArm, 0, -0.78, [2, 2.7]);
      const hammer = resonantHammer.create({ seed, state: "impact" });
      exhibit.add(hammer);
      animate = addImpact(exhibit, hammer);
      put(sandTable, 4, -1, [2.2, 1.6]);
      for (const s of signs) put(sensorTripod, 3 * s, 2.5, [0.7, 0.7], { model: "mic" }, pi);
    } else {
      put(stoneBench, 0, 0, [2.5, 1], { model: "maintenance" });
      put(artisanAutomaton, 0, 0, null, { state: "wake" });
      put(wakeHarness, 0, 0, null, {}, 0, 0.84);
      for (const s of signs) {
        put(coolingTank, 3 * s, -5, [1.5, 1.5]);
        robot(3 * s, -2, -s * 0.9);
      }
    }
  }
  kit.build();
  group.add(kit.group, ...objects);
  return {
    group, h, surfaces,
    stats: () => kit.stats(),
    update(player, dt, time) {
      kit.update();
      animate(time);
    },
    dispose() {
      kit.dispose();
      objects.forEach(disposeObject);
      group.clear();
    },
  };
}

const stops = [[21, -4], [2, -4], [21, -4], [40, -4], [21, -4]];
for (const [, z, sign] of [...labs].sort((a, b) => b[1] - a[1]))
  stops.push([21, z], [21 + sign * 9, z], [21, z]);
stops.push([21, -75]);
for (const wing of wings.map(wingPlan).filter(w => w.ray)) {
  const { x, z } = wing.point(0, wing.d - 2);
  stops.push([x, z], [21, -75]);
}
stops.push([21, -4]);
// Décaler les seuils des rampes revient à appliquer un éclairage diffus
// 0,43 + 0,54 × lumière directionnelle, même dans les coins éloignés.
// Chaque matériau instancié ne doit être ajusté qu’une fois.
function illuminate(root) {
  const seen = new Set();
  root.traverse(({ material }) => {
    if (!material?.uniforms?.uSteps || "UNLIT" in material.defines || seen.has(material)) return;
    seen.add(material);
    const { uSteps, uShadowLit } = material.uniforms;
    uSteps.value = uSteps.value.map(step => (step - 0.43) / 0.54);
    uShadowLit.value = 1;
  });
}

const layout = {
  rooms, rects: Object.entries(rooms), edges, build, illuminate,
  start: "machines", center: new THREE.Vector3(21, 0, -4), spawn: new THREE.Vector3(21, 0, -2),
  route: stops.map(([x, z]) => ({ x, z, reach: 0.18 })),
};

export function createComplexV2(options = {}) {
  return createAncientComplex({ ...options, state: "awake", layout });
}
