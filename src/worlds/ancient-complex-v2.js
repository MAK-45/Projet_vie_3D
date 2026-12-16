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
import * as glyphPlaque from "../assets/props/decor/glyph-plaque.js";
import * as cableTray from "../assets/props/machines/cable-tray.js";
import * as insulatorColumn from "../assets/props/machines/insulator-column.js";
import * as filamentLamp from "../assets/furniture/lighting/filament-lamp.js";
import * as lightTable from "../assets/furniture/tables/light-table.js";
import * as complexCart from "../assets/props/machines/complex-cart.js";
import * as toolRack from "../assets/furniture/storage/tool-rack.js";
import * as anvil from "../assets/props/tools/anvil.js";
import * as cableReel from "../assets/props/machines/cable-reel.js";
import * as oilDrum from "../assets/props/machines/oil-drum.js";
import * as equipmentLocker from "../assets/furniture/storage/equipment-locker.js";
import * as travelTrunk from "../assets/furniture/storage/travel-trunk.js";
import * as crankRecorder from "../assets/props/machines/crank-recorder.js";
import * as armMagnifier from "../assets/props/tools/arm-magnifier.js";
import * as torsionBalance from "../assets/props/machines/torsion-balance.js";
import * as operatorChair from "../assets/furniture/seating/operator-chair.js";

// Les seuils ont une seule définition pour le décor, les collisions et la transition.
const rooms = {
  machines: { x0: 13, x1: 29, z0: -24, z1: -12, h: 6 },
  archives: { x0: -5, x1: 13, z0: -25, z1: -11, h: 6 },
  atelier: { x0: 29, x1: 43, z0: -24, z1: -12, h: 6 },
  gallery: { x0: 17, x1: 25, z0: -68, z1: -24, h: 6 },
};
const edges = [
  ["machines", "archives", { x: 13, z: -18 }],
  ["machines", "atelier", { x: 29, z: -18 }],
  ["machines", "gallery", { x: 21, z: -24 }],
  ["gallery", "rotunda", { x: 21, z: -68 }],
];
const labs = [
  ["key", -32, -1],
  ["cassette", -44, -1],
  ["prism", -56, -1],
  ["hammer", -38, 1],
  ["wake", -50, 1],
];
for (const [i, [id, z, sign]] of labs.entries()) {
  const x = sign < 0 ? rooms.gallery.x0 : rooms.gallery.x1;
  rooms[id] = { x0: sign < 0 ? x - 10 : x, x1: sign < 0 ? x : x + 12, z0: z - 5, z1: z + 5, h: 6 };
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
    const clipping = asset === filamentChandelier ? { rule: "view", height: -1 } : cut;
    const prototype = kit.model(key, asset, { seed: seed + counts.furniture, ...params }, hide ? { cut: clipping } : {});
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
    put(filamentChandelier, u, v, null, { height: 4, chain: h - 4, state: "lit" }, 0, 0, true);
    counts.lamps++;
  };
  const signs = [-1, 1];
  const exhibit = new THREE.Group();
  exhibit.position.set(cx, 0, cz);
  objects.push(exhibit);
  let animate = () => {};
  function sconce(u, v, yaw = 0) {
    put(filamentLamp, u, v, null, { mount: "wall", height: 2.8, state: "lit" }, yaw, 0, true);
    counts.lamps++;
  }
  function bench(u, v, kind) {
    const table = put(workbench, u, v, [2.7, 1], { kind, clutter: "used" }, pi);
    put(articulatedLamp, u - 1, v + 0.4, null,
      { kind: "workshop", mount: "clamp", state: "lit" }, 0, table.userData.surface?.y ?? 0.92);
  }
  if (id === "machines") {
    ring(2.5);
    // Deux lignes de production au nord, deux postes de réparation au sud.
    for (const s of signs) {
      put(coolingTank, s * 6.4, -4.55, [1.5, 1.5]);
      put(coilFurnace, s * 4.1, -4.55, [1.6, 1.6], { state: "full" });
      for (const u of [3, 5, 7])
        put(copperPipe, s * u, -5.7, null, { piece: u === 5 ? "tee" : "straight", height: 3.2 }, 0, 0, true);
      put(wallGauge, s * 3.3, -5.58, null, {}, 0, 2.1, true);
      put(wheelValve, s * 3.3, -5.7, null, { height: 1.35 }, 0, 0, true);
      put(recordingConsole, s * 4.15, -2.35, [1.6, 0.9]);
      robot(s * 2.35, -1.85, -s * 0.65);
      bench(s * 3.65, 4.2, s < 0 ? "central" : "watchmaker");
      put(toolRack, s * 3.65, 5.7, [2, 0.35, 0.17], { fill: "some" }, pi, 0, true);
      robot(s * 3.6, 2.8, 0, "chisel");
      put(equipmentLocker, s * 7.7, 3.7, [1.8, 0.4, 0.2], { model: "locker" }, -s * pi / 2, 0, true);
      sconce(s * 7.7, -2.6, -s * pi / 2);
      lamp(s * 4.5, 0);
    }
    put(oilDrum, -6.35, -2.4, [1.3, 1.3], { pose: "pallet" });
    put(cableReel, 6.4, -2.35, [0.8, 1.3], { fill: "half" }, 0.25);
    put(complexCart, -6.1, 3.6, [2, 0.95], { model: "heavy", load: "half" }, pi / 2);
    put(coolingTank, 6.1, 4.3, [1.5, 1.5], { state: "low" });
    put(travelTrunk, 6.05, 2.6, [0.95, 0.6], { size: "large" }, -0.2);
    put(lightTable, 0, 4.8, [1.5, 1], { state: "on", tilt: 12 }, pi);
    put(chalkBoard, 0, 5.6, null, { model: "diagram" }, pi, 1.6, true);
  } else if (id === "archives") {
    for (const s of signs) {
      for (const u of [-7, -4.2, -1.4, 1.4, 4.2, 7])
        put(drawerArchive, u, s * 6.7, [2.75, 0.8, 0.4], { width: 2.75, drawers: "few" }, s > 0 ? pi : 0, 0, true);
      put(rollingLadder, 0, s * 5.9, [0.8, 1, 0.5], { height: 5 }, s > 0 ? pi : 0, 0, true);
      for (const u of [-2, 3.6]) {
        const v = s * 2.75;
        put(stoneTable, u, v, [2.4, 1], { kind: "reading" }, s > 0 ? 0 : pi);
        put(dataCassette, u - 0.45, v, null, { pose: "stack", color: "green" }, s * 0.3, 0.85);
        put(articulatedLamp, u + 0.85, v, null, { kind: "reading", mount: "desk", state: "lit" }, -0.6, 0.85);
        if (u < 0) put(armMagnifier, u - 0.95, v, null, {}, s * 0.5, 0.85);
        else put(crankRecorder, u + 0.2, v, null, { kind: "viewer" }, s > 0 ? 0 : pi, 0.85);
        for (const dx of [-0.65, 0.65]) put(bronzeStool, u + dx, v + s, [0.45, 0.45]);
        lamp(u, v);
      }
      put(displayCase, -5.85, s * 3.65, [1.2, 0.8], { content: s > 0 ? "rolls" : "tablet" }, pi / 2);
      put(drawerArchive, 8.7, s * 4, [3, 0.8, 0.4], { height: 2.4, width: 3, drawers: "many" }, -pi / 2, 0, true);
      put(complexCart, 6.35, s * 2.6, [1.1, 0.7], { model: "cassettes", load: "full" }, s * 1.25);
      sconce(8.7, s * 4, -pi / 2);
    }
    for (const z of [-4, -2, 0, 2, 4])
      put(drawerArchive, -8.7, z, [2, 0.8, 0.4], { width: 2, drawers: "few" }, pi / 2, 0, true);
    put(cardCatalogue, -5, 0, [3.4, 3.4], { lamp: "lit", stem: h - 2.8 });
  } else if (id === "atelier") {
    for (const z of [-4, -1.5, 1.5, 4])
      put(partsShelf, 6.7, z, [2, 0.5, 0.25], { model: "parts" }, -pi / 2, 0, true);
    put(chalkBoard, -4, -5.6, null, { model: "diagram" }, 0, 1.8, true);
    for (const x of [-4, 0, 4]) put(cableTray, x, -5.7, null, { height: 3.8, length: 4 }, 0, 0, true);
    put(wallGauge, -1.5, -5.6, null, {}, 0, 2.3, true);
    put(toolRack, -6.7, 3.65, [2, 0.35, 0.17], {}, pi / 2, 0, true);
    put(hoistGantry, 2.65, -3.4, [3.6, 1.8], { state: "loop", load: "gear" });
    put(metalLathe, -4, -4.8, [1.8, 1], { state: "running" });
    put(coilFurnace, -1.5, -4.6, [1.6, 1.6], { state: "full" });
    put(anvil, -1.5, -2.3, [0.9, 0.7], { kind: "stump" }, 0.3);
    put(cableReel, -5.9, -3.6, [0.8, 1.3], { fill: "half" });
    put(complexCart, -4, -2.25, [2, 0.95], { model: "heavy", load: "half" });
    put(oilDrum, -5.6, 3.7, [1.3, 1.3], { pose: "pallet" });
    put(lightTable, 0, 4.35, [1.5, 1], { state: "on" }, pi);
    for (const s of signs) {
      bench(s * 2.85, 3.65, s > 0 ? "central" : "watchmaker");
      put(toolRack, s * 2.85, 5.7, [2, 0.35, 0.17], {}, pi, 0, true);
      robot(s * 2.85, 2.2, 0);
      lamp(s * 3, 0);
      sconce(s * 3, -5.7);
    }
  } else if (id === "gallery") {
    // Une escale face à chaque laboratoire, avec des vitrines entre les portes.
    for (const [lab, z, side] of labs) {
      const v = z - cz, yaw = side * pi / 2;
      if (lab === "wake") {
        put(recordingConsole, -side * 3, v, [1.6, 0.9], { model: "telemetry" }, yaw);
        put(glyphPlaque, -side * 3.7, v, null, { model: "inscription", height: 2 }, yaw, 0, true);
      } else {
        put(wallPanel, -side * 3.6, v, null, { model: lab === "hammer" ? "wood" : "relief" }, yaw, 1.55, true);
        put(stoneBench, -side * 3.05, v, [2.5, 0.9], { model: "gallery" }, yaw);
      }
      for (const s of signs) {
        const z = v + s * 2.15;
        sconce(side * 3.7, v + s * (lab === "wake" ? 3.5 : 2.5), -yaw);
        if (lab === "wake") put(insulatorColumn, -side * 3, z, [0.5, 0.5]);
        else if (lab === "hammer") put(travelTrunk, -side * 3, z, [0.95, 0.6], { state: s < 0 ? "ajar" : "closed" }, yaw);
        else if (lab === "cassette") put(complexCart, -side * 3, z, [1.1, 0.7], { model: "cassettes", load: "full" }, yaw);
        else put(displayCase, -side * 3, z, [1.2, 0.8],
          lab === "prism" ? { model: "specimen", count: 1 } : { content: s < 0 ? "tablet" : "rolls" }, yaw);
      }
      lamp(0, v);
    }
    for (const s of signs) {
      put(coolingTank, s * 2.9, -19, [1.5, 1.5]);
      put(wallPanel, s * 3.6, 18, null, { model: "wood" }, -s * pi / 2, 1.55, true);
      put(displayCase, s * 3, 18, [1.2, 0.8], { model: "specimen", count: 1 }, -s * pi / 2);
    }
    ring(2.25, -16);
  } else {
    const west = guides[0].x === x1;
    const back = west ? x0 - cx + 0.3 : x1 - cx - 0.3;
    for (const s of signs) {
      put(wallPanel, s * 3.1, -4.6, null, { model: id === "hammer" ? "wood" : "felt" }, 0, 1.55, true);
      put(chalkBoard, s * 2.6, 4.6, null, { model: s < 0 ? "formula" : "diagram" }, pi, 1.7, true);
      sconce(-back, s * (id === "wake" ? 3.65 : 3), west ? -pi / 2 : pi / 2);
    }
    const yaw = west ? pi / 2 : -pi / 2;
    const storage = { key: "standards", cassette: "prints", prism: "standards", hammer: "parts", wake: "parts" };
    for (const z of [-2.7, 2.7])
      put(partsShelf, back, z, [2, 0.5, 0.25], { model: storage[id] }, yaw, 0, true);
    if (id === "cassette") {
      put(drawerArchive, back, 0, [2, 0.8, 0.4], { width: 2, height: 2.4, drawers: "many" }, yaw, 0, true);
    } else if (id === "hammer" || id === "wake") {
      put(toolRack, back, 0, [2, 0.35, 0.17], {}, yaw, 0, true);
    } else {
      put(lightTable, back - 0.65 * Math.sign(back), 0, [1.5, 1], { state: "on" }, yaw);
      put(chalkBoard, back - 0.1 * Math.sign(back), 0, null, { model: "formula" }, yaw, 1.65, true);
    }
    if (id === "hammer") put(brassFloorRing, 0, 0, null, { model: "sound" });
    else ring(2);
    lamp(0, 0);
    put(recordingConsole, -2.55, 3.75, [1.6, 0.9], { model: id === "wake" ? "telemetry" : "record" }, pi);
    put(operatorChair, -2.55, 2.65, [0.75, 0.75]);
    if (id === "wake") bench(2.8, 3.75, "watchmaker");
    else if (id === "prism") put(lightTable, 2.6, 3.65, [1.5, 1], { state: "on", tilt: 12 }, pi);
    else put(stoneBench, 2.5, 3.8, [2.5, 0.9], { model: "gallery" }, pi);
    if (id === "key") {
      put(stoneTable, 0, -3.85, [1.7, 0.9], { kind: "observation" });
      put(torsionBalance, 0, -3.85, null, {}, 0, 0.91);
      const altar = put(testAltar, 0, 0, [2, 2]);
      put(sensorCrown, 0, 0);
      put(keyDisc, 0, 0, null, { model: "study" }, 0, altar.userData.altar.discCenter.y - 0.02);
      const bell = glassBell.create({ seed });
      bell.position.set(cx, 1, cz);
      objects.push(bell);
      animate = t => bell.userData.bell.setLift(0.5 - 0.5 * Math.cos(t * 0.75));
      for (const s of signs) put(sensorTripod, s * 3, -3, [0.7, 0.7], { pitch: -10 }, -s * 0.8);
    } else if (id === "cassette") {
      put(complexCart, 2.7, -2.75, [1.1, 0.7], { model: "cassettes", load: "full" }, 0.3);
      put(lightTable, -2.65, -3, [1.5, 1], { state: "on" });
      put(leverDesk, 0, 0, [1.6, 1], { model: "reader", cassette: "loaded" });
      const tape = masterCassette.create({ seed, model: "reader" });
      tape.position.set(cx, 1.005, cz + 0.057);
      tape.rotation.x = 25 * pi / 180;
      objects.push(tape);
      const screen = put(projectionScreen, 0, -4.45, [3.4, 0.5], {}, 0, 0.9, true);
      screen.userData.screen.setReading(true, 0);
      put(arcProjector, 0, -1.45, [0.9, 0.9], { model: "lantern", pitch: 10 }, pi);
    } else if (id === "prism") {
      for (const s of signs) put(displayCase, s * 2.95, -3.1, [1.2, 0.8], { model: "specimen", count: 1 });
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
      put(glyphPlaque, 0, -4.7, null, { model: "inscription", height: 2.2 }, 0, 0, true);
      put(anvil, -3.6, -2.45, [0.9, 0.7], { kind: "stump" }, 0.3);
      put(strikeArm, 0, -0.78, [2, 2.7]);
      const hammer = resonantHammer.create({ seed, state: "impact" });
      exhibit.add(hammer);
      animate = addImpact(exhibit, hammer);
      put(sandTable, 3.55, -1.8, [2.2, 1.6]);
      for (const s of signs) put(sensorTripod, 2.1 * s, -3.45, [0.7, 0.7], { model: "mic" }, pi);
    } else {
      put(stoneBench, 0, 0, [2.5, 1], { model: "maintenance" });
      put(artisanAutomaton, 0, 0, null, { state: "wake" });
      put(recordingConsole, 0, -4, [1.6, 0.9], { model: "control" });
      put(wallGauge, 0, -4.6, null, {}, 0, 1.85, true);
      put(cableTray, 0, -4.7, null, { length: 4, height: 3.2 }, 0, 0, true);
      put(wakeHarness, 0, 0, null, {}, 0, 0.84);
      for (const s of signs) {
        put(coolingTank, 3 * s, -3.65, [1.5, 1.5]);
        robot(2.7 * s, -1.75, -s * 0.9);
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

const stops = [[21, -18], [4, -18], [21, -18], [36, -18], [21, -18]];
for (const [, z, sign] of [...labs].sort((a, b) => b[1] - a[1]))
  stops.push([21, z], [21 + sign * 6.5, z], [21, z]);
stops.push([21, -75]);
for (const wing of wings.map(wingPlan).filter(w => w.ray)) {
  const { x, z } = wing.point(0, wing.d - 2);
  stops.push([x, z], [21, -75]);
}
stops.push([21, -18]);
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
  start: "machines", center: new THREE.Vector3(21, 0, -18), spawn: new THREE.Vector3(21, 0, -16.5),
  route: stops.map(([x, z]) => ({ x, z, reach: 0.18 })),
};

export function createComplexV2(options = {}) {
  return createAncientComplex({ ...options, state: "awake", layout });
}
