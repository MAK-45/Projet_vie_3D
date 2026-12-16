import * as arcProjector from "../assets/props/machines/arc-projector.js";
import * as braidedCable from "../assets/props/machines/braided-cable.js";
import * as vaultShell from "../assets/buildings/structure/vault-shell.js";
import * as trialDais from "../assets/buildings/structure/trial-dais.js";
import * as complexDoor from "../assets/buildings/structure/complex-door.js";
import * as glyphWall from "../assets/buildings/structure/glyph-wall.js";
import * as rotundaFloor from "../assets/buildings/structure/rotunda-floor.js";
import * as circularTiers from "../assets/buildings/structure/circular-tiers.js";
import * as gratingWalkway from "../assets/buildings/structure/grating-walkway.js";
import * as wallPanel from "../assets/buildings/structure/wall-panel.js";
import * as mirrorBasin from "../assets/buildings/structure/mirror-basin.js";
import * as processionalPath from "../assets/buildings/structure/processional-path.js";
import * as controlCabin from "../assets/buildings/structure/control-cabin.js";
import * as brassFloorRing from "../assets/buildings/structure/brass-floor-ring.js";
import * as glyphColumn from "../assets/buildings/structure/glyph-column.js";
import * as energyPit from "../assets/buildings/structure/energy-pit.js";
import * as straightStair from "../assets/buildings/structure/straight-stair.js";
import * as glyphFloorSlab from "../assets/buildings/structure/glyph-floor-slab.js";
import * as scaffold from "../assets/buildings/structure/scaffold.js";
import * as spiralStair from "../assets/buildings/structure/spiral-stair.js";
import * as stoneBench from "../assets/furniture/seating/stone-bench.js";
import * as operatorChair from "../assets/furniture/seating/operator-chair.js";
import * as filamentLamp from "../assets/furniture/lighting/filament-lamp.js";
import * as brazier from "../assets/furniture/lighting/brazier.js";
import * as hoistGantry from "../assets/props/machines/hoist-gantry.js";
import * as projectionScreen from "../assets/props/machines/projection-screen.js";
import * as extractorFan from "../assets/props/machines/extractor-fan.js";
import * as sandTable from "../assets/props/machines/sand-table.js";
import * as wallGauge from "../assets/props/machines/wall-gauge.js";
import * as opticalBench from "../assets/props/machines/optical-bench.js";
import * as insulatorColumn from "../assets/props/machines/insulator-column.js";
import * as measuringFrame from "../assets/props/machines/measuring-frame.js";
import * as wakeHarness from "../assets/props/machines/wake-harness.js";
import * as zenithTelescope from "../assets/props/machines/zenith-telescope.js";
import * as sensorTripod from "../assets/props/machines/sensor-tripod.js";
import * as strikeArm from "../assets/props/machines/strike-arm.js";
import * as coolingTank from "../assets/props/machines/cooling-tank.js";
import * as winch from "../assets/props/machines/winch.js";
import * as isolationCage from "../assets/props/machines/isolation-cage.js";
import * as observationPod from "../assets/props/machines/observation-pod.js";
import * as resonanceBell from "../assets/props/machines/resonance-bell.js";
import * as recordingConsole from "../assets/props/machines/recording-console.js";
import * as lockTriptych from "../assets/props/machines/lock-triptych.js";
import * as keyDisc from "../assets/props/artifacts/key-disc.js";
import * as theHeart from "../assets/props/artifacts/the-heart.js";
import * as artisanAutomaton from "../assets/props/artifacts/artisan-automaton.js";
import * as memoryTree from "../assets/props/artifacts/memory-tree.js";
import * as oracle from "../assets/props/artifacts/oracle.js";
import * as domeOrrery from "../assets/props/artifacts/dome-orrery.js";
import * as masterCassette from "../assets/props/artifacts/master-cassette.js";
import * as phasePrism from "../assets/props/artifacts/phase-prism.js";
import * as starPortal from "../assets/props/magic/star-portal.js";
import * as alignmentCircle from "../assets/props/artifacts/alignment-circle.js";
import * as resonantHammer from "../assets/props/artifacts/resonant-hammer.js";
import * as coordinateStele from "../assets/props/artifacts/coordinate-stele.js";
import * as heavyCurtain from "../assets/props/decor/heavy-curtain.js";
import * as chalkBoard from "../assets/props/decor/chalk-board.js";
import * as honorRack from "../assets/props/decor/honor-rack.js";
import * as THREE from "three";
import { InteriorKit } from "./kit/interior.js";
import { disposeObject, sharedUniforms, createToonMaterial } from "../engine/toon-material.js";
import { stoneMaterial, beam, ring } from "../assets/kit/complex-parts.js";
import { STONES } from "../assets/kit/palettes.js";
import { buildBlock, mergeGeometries } from "../assets/kit/geometry.js";
import { ROTUNDA } from "./ancient-complex-gallery.js";

const pi = Math.PI,
  half = pi / 2;
// Le repère de chaque salle regarde sa porte (+z). Les cinq azimuts
// correspondent aux portes de la Rotonde, numérotées depuis le sud.
export const wings = [
  { id: "prism", label: "Le Prisme", width: 9, depth: 9, h: 6, side: 1, z: -54 },
  { id: "hammer", label: "Le Marteau", width: 8, depth: 10, h: 5, side: -1, z: -34 },
  { id: "wake", label: "L’Éveil", width: 10, depth: 12, h: 6, side: -1, z: -54 },
  { id: "tree", label: "L’Arbre de Mémoire", width: 12, depth: 12, h: 10, ray: 5 },
  { id: "heart", label: "Le Cœur", width: 14, depth: 14, h: 12, ray: 1, rise: 5 },
  { id: "oracle", label: "L’Oracle", width: 20, depth: 20, h: 14, ray: 4, rise: 6 },
  { id: "orrery", label: "L’Orrery", width: 16, depth: 16, h: 14, ray: 2, rise: 7 },
  { id: "gate", label: "La Porte des Étoiles", width: 18, depth: 26, h: 14, ray: 3, rise: 6 },
];

export function wingPlan(spec, index) {
  const { id, width, depth, ray, side, h, rise = 0 } = spec;
  const w = width / 2,
    d = depth / 2,
    round = ray && id !== "gate",
    wallH = h - rise;
  const yaw = ray ? pi + (ray * pi) / 3 : side * half,
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  const x = ray ? ROTUNDA.x - s * (19 + d) : 21 - side * (2.6 + d),
    z = ray ? ROTUNDA.z - c * (19 + d) : spec.z;
  const point = (u, v, y = 0) => new THREE.Vector3(x + c * u + s * v, y, z - s * u + c * v);
  const localX = (X, Z) => c * (X - x) - s * (Z - z),
    localZ = (X, Z) => s * (X - x) + c * (Z - z);

  const end = d + (ray ? 12 : 0.3);
  const inside = (u, v, r = 0) =>
    (id === "heart" && Math.abs(u) < 0.69 - r && v < -6 && v > -11.8 + r) ||
    (round ? Math.hypot(u, v) <= w - r : Math.abs(u) <= w - r && Math.abs(v) <= d - r) ||
    (Math.abs(u) < (ray ? 1.48 : 0.7) - r && v > d - 1 && v <= end + (ray ? 0.35 : 0.001));
  const contains = (X, Z) => inside(localX(X, Z), localZ(X, Z));

  return {
    ...spec,
    index,
    w,
    d,
    round,
    wallH,
    yaw,
    x,
    z,
    point,
    localX,
    localZ,
    end,
    inside,
    contains,
    spawn: point(0, d - 1.5),
  };
}
export function buildWing(spec, { seed, counts, walk, cutObject, sources, story, link, layout }) {
  const wallLight = layout ? "lit" : "dim";
  const {
    id,
    index,
    width,
    depth,
    ray,
    h,
    rise = 0,
    w,
    d,
    round,
    wallH,
    yaw,
    x,
    z,
    point,
    localX,
    localZ,
    end,
    inside,
    contains,
  } = spec;
  const origin = point(0, 0),
    group = new THREE.Group(),
    decor = new THREE.Group(),
    kit = new InteriorKit();
  group.name = spec.label;
  group.position.copy(origin);
  group.rotation.y = yaw;
  group.add(decor, kit.group);
  // Ne pas recalculer les articulations des artefacts hors champ.
  const updateWorld = group.updateMatrixWorld.bind(group);
  group.updateMatrixWorld = (force) => {
    if (group.visible) updateWorld(force);
  };
  const obstacles = [],
    gates = [],
    cuts = { cut: { rule: "wall", height: -1 } },
    updates = [];
  const block = (u, v, a, b, top = 2) => obstacles.push({ u, v, a, b, top });
  function put(asset, u = 0, v = 0, params = {}, angle = 0, y = 0) {
    const obj = asset.create({ seed: seed + counts.furniture++, ...params });
    obj.position.set(u, y, v);
    obj.rotation.y = angle;
    obj.traverse((m) => {
      if (m.isMesh) m.castShadow = asset.meta.subcategory === "artifacts" && m.castShadow;
    });
    decor.add(obj);
    if (obj.userData.walk) {
      const at = point(u, v);
      walk.add(obj.userData.walk, at.x, at.z, yaw + angle, y);
    }
    return obj;
  }
  function light(u, v, y, color, radius, strength) {
    sources.push({ position: point(u, v, y), color, radius, strength, dust: 3, on: true });
  }
  function mesh(geo, material) {
    const m = new THREE.Mesh(geo, material);
    decor.add(m);
    return m;
  }
  function stone(geo) {
    return mesh(geo, stoneMaterial(STONES.blackBasalt));
  }
  const each = (n, fn, offset = 0) => {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * pi) / n + offset;
      fn(Math.sin(a), Math.cos(a), a, i);
    }
  };
  const sides = [-1, 1];
  // Mur continu de part et d’autre de l’ouverture, coupé par le moteur.
  function wall(u, v, a, length, height = wallH) {
    const n = Math.ceil(length / 4),
      span = length / n,
      key = "wall" + span + "-" + height;
    kit.model(key, glyphWall, { seed, width: span, height, glyphs: wallLight }, cuts);
    for (let i = 0; i < n; i++) {
      const shift = (i + 0.5 - n / 2) * span;
      kit.place(key, u + Math.cos(a) * shift, v - Math.sin(a) * shift, a);
      counts.walls++;
    }
  }
  const gap = ray ? 2 : 1;

  let floor = () => 0;
  const ceiling = new THREE.Group();
  ceiling.position.copy(point(0, 0, wallH));
  ceiling.rotation.y = yaw;
  function doorAt(v, model, height, angle) {
    const door = put(complexDoor, 0, v, { model, height, number: index + 3, state: "closed" }, angle);
    cutObject(door);
    gates.push({ v, door: door.userData.door });
    counts.doors++;
  }
  if (ray) doorAt(d, "double", wallH, pi);
  else doorAt(end, "study", 4, 0);
  if (link) {
    group.name = "Liaison · " + spec.label;
    doorAt(end, "link", 7, 0);
    for (const sign of sides) wall(sign * 1.8, d + 6, -sign * half, 12, 5.5);
    stone(buildBlock([3.06, 0.22, 12.5], [0, -0.11, d + 6]));
    const roof = new THREE.Mesh(
      buildBlock([3.6, 0.15, 12], [0, 5.5 - wallH, d + 6]),
      stoneMaterial(STONES.blackBasalt),
    );
    ceiling.add(roof);
    kit.model("linkLamp", filamentLamp, { seed, height: 4.7, chain: 0.54 }, { castShadow: false });
    for (const v of [d + 3, d + 9]) {
      kit.place("linkLamp", 0, v);
      light(0, v, 4.4, "#ffa04a", 5, 0.54);
    }
  } else {
    if (round) {
      put(
        rotundaFloor,
        0,
        0,
        { model: id === "heart" || id === "oracle" ? "annular" : "rosette", radius: w },
        0,
        -0.25,
      );
      const radius = w + 0.27,
        start = Math.asin(2 / radius),
        // En face de la liaison, réserver une corde de 2 m pour l’issue du Cœur.
        serviceGap = id === "heart" ? Math.asin(1 / radius) : 0,
        span = 2 * (pi - start - serviceGap),
        n = 2 * Math.ceil((radius * span) / 7.2);
      kit.model(
        "curve",
        glyphWall,
        { seed, width: (span * radius) / n + 0.05, height: wallH, curve: radius, glyphs: wallLight },
        cuts,
      );
      for (let j = 0; j < n; j++) {
        const a = start + (span * (j + 0.5)) / n + (j >= n / 2 ? 2 * serviceGap : 0);
        kit.place("curve", radius * Math.sin(a), radius * Math.cos(a), a + pi);
        counts.walls++;
      }
    } else {
      kit.model("floor", glyphFloorSlab, { seed, groove: layout ? "amber" : "dark" }, { castShadow: false });
      const nx = Math.ceil(w),
        nz = Math.ceil(d),
        plain = [];
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const u = 2 * i + 1 - nx,
            v = 2 * j + 1 - nz;
          // La nef réserve les glyphes aux bordures et à l'axe du passage.
          if (id === "gate" && i !== 0 && i !== nx - 1 && i !== 4)
            plain.push(buildBlock([1.98, 0.2, 1.98], [u, -0.102, v]));
          else kit.place("floor", u, v, 0, -0.2);
          counts.slabs++;
        }
      if (plain.length) stone(mergeGeometries(plain));
      wall(0, -d - 0.3, 0, width);
      for (const sign of sides) {
        wall(sign * (w + 0.3), 0, -sign * half, depth);
        wall((sign * (w + gap)) / 2, d + 0.3, pi, w - gap);
      }
    }
    const roof = rise
      ? vaultShell.create({ shape: round ? "dome" : "barrel", radius: w, length: depth, rise, view: "full", seed })
      : new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, depth), stoneMaterial(STONES.blackBasalt));
    // Le berceau plein cintre de 9 m est surbaissé à 6 m dans la nef.
    if (id === "gate") for (const part of roof.children) part.scale.y = rise / w;

    ceiling.add(roof);
    kit.model(
      "lamp",
      filamentLamp,
      { seed, height: wallH - 0.85, chain: 0.62, state: id === "prism" ? "dim" : "lit" },
      { castShadow: false },
    );
    each(
      round ? 8 : 4,
      (a, b, angle) => {
        const u = (w - 1.6) * a,
          v = (d - 1.6) * b;
        kit.place("lamp", u, v, angle);
        counts.lamps++;
        light(u, v, wallH - 1.2, "#ffb465", 5, id === "prism" ? 0.18 : 0.65);
      },
      pi / 4,
    );
    if (ray) {
      kit.model(
        "pillar",
        glyphColumn,
        { seed, shape: "fluted", height: wallH, diameter: 0.6, flutes: 12, glyphs: wallLight },
        { cut: { rule: "view", height: -1 } },
      );
      if (round)
        each(
          id === "tree" ? 8 : 12,
          (a, b, angle) => kit.place("pillar", a * (w - 0.2), b * (w - 0.2), angle),
          pi / (id === "tree" ? 8 : 12),
        );
      else
        for (const sign of sides) for (let i = 0; i < 6; i++) kit.place("pillar", sign * 8.78, i * 4.5 - 11.25, half);
    } else if (id !== "wake") {
      kit.model("panel", wallPanel, { seed, model: id === "prism" ? "felt" : "wood" }, cuts);
      for (const sign of sides)
        for (let i = -1; i <= 1; i++) kit.place("panel", sign * (w - 0.08), 2 * i, -sign * half, 0.3);
    }
    const consoleAt = (u, v, model = "record", angle = 0) => {
      put(recordingConsole, u, v, { model }, angle);
      block(u, v, 0.91, 0.44);
    };
    const ringAt = (model) => put(brassFloorRing, 0, 0, { model });
    if (id === "prism") {
      cutObject(put(heavyCurtain, 0, d - 0.1, {}, pi));
      const projector = put(arcProjector, 0, 2.07, { model: "arc", beam: "lens", pitch: -5 }, pi);
      projector.scale.setScalar(0.85);
      block(0, 2.07, 0.41, 0.34);
      put(opticalBench, 0, -0.8);
      block(0, -0.8, 0.25, 2.52);
      put(phasePrism, 0, -0.8, {}, 0, 1.1);
      put(projectionScreen, 0, -3.96, { model: "analysis" });
      block(0, -3.96, 1.16, 0.22);
      put(chalkBoard, -3, -d + 0.15, {}, 0, 1);
      consoleAt(2.6, -3.75);
      addPrismBeams(decor);
      light(0, 0, 1.32, "#6beeff", 3, 0.94);
    } else if (id === "hammer") {
      ringAt("sound");
      put(strikeArm, 0, -0.78);
      block(0, -0.4, 0.91, 0.98);
      const hammer = put(resonantHammer, 0, 0, { state: "impact" });
      updates.push(addImpact(decor, hammer));
      put(sandTable, 2.55, -0.56);
      block(2.55, -0.56, 1, 1);
      put(honorRack, -3.82, 0, {}, half, 1.3);
      consoleAt(0, -4.41);
      for (const sign of sides) {
        put(sensorTripod, sign * 1.88, 1.96, { model: "mic" }, pi);
        block(sign * 1.88, 1.96, 0.32, 0.32);
      }
    } else if (id === "wake") {
      put(isolationCage, 0, 0, { model: "bars", door: "open" }, pi);
      block(0, 0, 2, 2, 3.55);
      put(stoneBench, 0, 0, { model: "maintenance" }, pi);
      put(artisanAutomaton, 0, 0, {}, pi);
      put(wakeHarness, 0, 0, {}, pi, 0.84);
      put(hoistGantry, 0, 0, { model: "beam-hoist", railHeight: 5.7, load: "none" });
      put(scaffold, 2.93, 2.56, {}, half);
      block(2.93, 2.56, 0.6, 1.2, 2.6);
      consoleAt(-3, -0.4, "telemetry", half);
      put(gratingWalkway, 0, -5.08, { height: 3, width: 1.8, length: 9.8, opening: "end" });
      put(straightStair, 4.2, -1.94, { height: 3, width: 1.15, landing: 0 });
      light(0, 1, 1.35, "#83ffff", 3, 0.65);
    } else if (id === "tree" || id === "heart") {
      // Le passage du grand gabarit entre la vis et la fosse impose de décaler cet anneau.
      const tree = id === "tree",
        r = tree ? 4.8 : 5.82;
      for (const sign of sides)
        put(
          gratingWalkway,
          0,
          0,
          {
            shape: "arc",
            model: "ring",
            radius: r,
            width: tree ? 1 : 1.05,
            height: 4,
            angle: 150,
            ends: "open",
            opening: sign === 1 ? "middle" : "none",
          },
          pi + (sign * 75 * pi) / 180,
        );
      const a = pi + (75 * pi) / 180;
      put(spiralStair, (r - 1.08) * Math.sin(a), (r - 1.08) * Math.cos(a), { height: 4, model: "grating" }, a);
      if (tree) {
        put(trialDais);
        put(memoryTree, 0, 0, {}, 0, 0.5);
        ringAt("rail");
        kit.model("pole", arcProjector, { seed, model: "pole", beam: "lens" }, { castShadow: false });
        each(
          3,
          (a, b, angle) => {
            kit.place("pole", 4.1 * a, 4.1 * b, angle + pi);
            block(4.1 * a, 4.1 * b, 0.24, 0.24);
          },
          pi / 3,
        );
        put(observationPod, 3.5, 0, {}, -half);
        block(3.5, 0, 0.55, 0.55);
        consoleAt(1.63, -3.93);
        floor = (u, v) => {
          const r = Math.hypot(u, v);
          return r < 1.46 ? 0.5 : r < 1.7 ? 0.25 : 0;
        };
        light(0, 0, 3.8, "#62eeff", 5, 0.8);
      } else {
        const emergency = put(complexDoor, 0, -7.2, { model: "emergency", height: wallH, state: "closed" });
        gates.push({ v: -7.2, door: emergency.userData.door, internal: true });
        counts.doors++;
        cutObject(emergency);
        // Escalier en caillebotis de 2 m avec palier contre le fond de la gaine.
        for (const sign of sides) wall(sign * 1.1, -9.6, -sign * half, 4.8, 5.5);
        wall(0, -12.1, 0, 2.8, 5.5);
        stone(buildBlock([1.66, 0.15, 4.9], [0, -0.075, -9.4]));
        ceiling.add(
          new THREE.Mesh(buildBlock([2.6, 0.16, 4.9], [0, 5.5 - wallH, -9.4]), stoneMaterial(STONES.blackBasalt)),
        );
        put(straightStair, 0, -9.83, { height: 2, width: 1.15, model: "grating", rails: "none", landing: 1.04 });
        light(0, -10, 4.65, "#ff9730", 4, 0.58);
        put(energyPit, 0, 0, {}, 0, -3);
        put(theHeart, 0, 0, {}, 0, 2.4);
        kit.model("probe", sensorTripod, { seed, model: "probe", pitch: 0 }, { castShadow: false });
        each(
          6,
          (a, b, angle) => {
            kit.place("probe", 6.33 * a, 6.33 * b, angle + pi, 4);
            mesh(beam([a * 1.1, 5.63, b * 1.1], [a * 5.87, 8.35, b * 5.87], 0.075), stoneMaterial(STONES.blackBasalt));
          },
          pi / 6,
        );
        light(0, 0, 5, "#57d6ff", 7, 1.3);
        consoleAt(0, -4.43, "control");
        put(operatorChair, 0, -3.82, {}, pi);
        block(0, -3.82, 0.29, 0.29);
        for (const sign of sides) {
          put(coolingTank, sign * 3.48, -4.39);
          block(sign * 3.48, -4.39, 0.7, 0.7, 3);
          put(insulatorColumn, sign * 3.6, 2.84);
          block(sign * 3.6, 2.84, 0.23, 0.23);
          put(wallGauge, sign * 1.44, -6.65, {}, -sign * 0.21, 1.28);
        }
        cutObject(put(extractorFan, 6.6, 0, {}, -half, 1.7));
      }
    } else if (id === "oracle") {
      kit.model("horn", sensorTripod, { seed, model: "horn" }, { castShadow: false });
      each(
        4,
        (a, b, angle) => {
          kit.place("horn", 4.57 * a, 4.57 * b, angle + pi);
          block(4.57 * a, 4.57 * b, 0.32, 0.32);
        },
        pi / 4,
      );
      put(circularTiers);
      put(trialDais, 0, 0, { model: "oracle" });
      put(processionalPath, 0, 6.5);
      const tower = put(oracle, 0, 0, { state: "sleep" }, 0, 0.6);
      story.tower = tower.userData;
      each(3, (a, b, angle, i) => {
        const u = 2.2 * a,
          v = 2.2 * b;
        const lock = put(lockTriptych, u, v, { lock: String(i + 1), wait: true }, angle + pi, 0.6);
        const key = put([keyDisc, masterCassette, phasePrism][i], u, v, {}, angle, 1.65);
        key.visible = false;
        story.locks.push({ lock: lock.userData, key, at: Infinity });
        block(u, v, 0.36, 0.33);
      });
      for (const sign of sides) {
        for (let i = 0; i < 4; i++) {
          put(brazier, sign * 1.52, 3.45 + i * 1.32);
          block(sign * 1.52, 3.45 + i * 1.32, 0.23, 0.23);
        }
        put(resonanceBell, sign * 4.6, -2);
        block(sign * 4.6, -2, 0.44, 0.2);
        cutObject(put(wallPanel, sign * 9.67, 0, { model: "relief" }, -sign * half, 2));
      }
      floor = (u, v) => {
        const r = Math.hypot(u, v);
        return r < 2.54 ? 0.6 : r < 2.77 ? 0.4 : r < 3 ? 0.2 : Math.abs(u) < 1.2 && v > 3 ? 0.06 : 0;
      };
      light(0, 0, 5.8, "#6ce7ff", 5, 0.87);
    } else if (id === "orrery") {
      each(4, (a, b) => stone(beam([a * 0.32, 9.5, b * 0.32], [a * 0.85, 14, b * 0.85], 0.062)), pi / 4);
      put(mirrorBasin);
      put(domeOrrery, 0, 0, {}, 0, 7.56);
      ringAt("meridian");
      put(zenithTelescope, -5.65, 0);
      block(-5.65, 0, 0.58, 0.42);
      put(zenithTelescope, 4, 3, { model: "theodolite" });
      block(4, 3, 0.43, 0.43);
      consoleAt(5.8, 0, "observation", -half);
      put(winch, 7.31, 0, {}, -half, 0.8);
      put(observationPod, 6.7, 0, { model: "hanging" }, -half, 2);
      light(0, 0, 9.5, "#ffc56c", 7, 1.45);
    } else {
      put(trialDais, 0, -10, { model: "gate" });
      put(processionalPath, 0, -5.8, { model: "gate" });
      // Le socle et la rampe de la nef remplacent la plateforme extérieure de l’anneau.
      const portal = starPortal.create({ seed, state: "dormant", probe: "off" }, { walkway: 0.9 });
      portal.position.z = -10;
      decor.add(portal);
      counts.furniture++;
      story.gate = portal.userData;
      let previousZ;
      updates.push((time, target) => {
        const z = localZ(target.x, target.z) + 10;
        const u = localX(target.x, target.z);
        if (story.opened && previousZ !== undefined && (previousZ < 0) !== (z < 0) && Math.abs(u) < 1.08) {
          portal.userData.touch(u, portal.userData.walkway + 0.95, z - previousZ);
        }
        previousZ = z;
      });
      put(measuringFrame, 0, -9.22);
      for (const sign of sides) block(sign * 3.8, -9.22, 0.28, 0.5, 7);
      story.circle = put(alignmentCircle, 0, 1, { state: "sleep" }, 0, -0.145).userData;
      each(
        6,
        (a, b, angle, i) => {
          const u = a * 2.6,
            v = 1 + b * 2.6;
          story.steles.push(put(coordinateStele, u, v, { seed: seed + i, state: "sleep" }, angle + pi).userData);
          block(u, v, 0.25, 0.25);
        },
        pi / 6,
      );
      put(controlCabin, 6.86, 0, {}, -half);
      put(straightStair, 7.95, 5.52, { height: 3.5, width: 1.1, landing: 0 });
      put(recordingConsole, 5.76, 0, { model: "observation" }, half, 3.5);
      kit.model("wire", braidedCable, { seed, layout: "floor", gauge: "study", length: 4 }, { castShadow: false });
      for (let i = 0; i < 3; i++) {
        kit.place("wire", 4.28 + i * 0.27, -7.41, half);
        kit.place("wire", 4.28 + i * 0.27, -3.45, half);
      }
      put(hoistGantry, 0, -3, { model: "crane", span: 16.4, railHeight: 9.55, load: "none" });
      floor = (u, v, y) =>
        u > 4.9 && u < 8.86 && Math.abs(v) < 3.05 && y > 3
          ? 3.5
          : Math.abs(u) <= 3.5 && Math.abs(v + 10) <= 1.2
            ? 0.9
            : Math.abs(u) < 1.5 && v >= -8.8 && v <= -2.8
              ? (-2.8 - v) * 0.15
              : 0;
      light(0, -9, 3, "#63d6ff", 7, 1.1);
    }
  }
  kit.build();
  // Le groupe doit avoir sa transformation absolue avant de recevoir une porte commune.
  group.updateMatrixWorld(true);
  const innerRadius = { heart: 3.23, tree: 0.62, oracle: 1.5, orrery: 3 }[id] || -1;
  walk.add(
    {
      heightAt(u, v, y, up) {
        if (!inside(u, v)) return 0;
        const top = floor(u, v, y);
        return top <= y + up ? top : 0;
      },
      occupied(u, v, r, y0) {
        if (!inside(u, v, -0.8)) return false;
        if (v < end - (ray ? 0.3 : 0.06) && !inside(u, v, r)) return true;
        if (gates.some((g) => g.door.blocking && Math.abs(v - g.v) < r + 0.15 && Math.abs(u) < gap)) return true;
        if (obstacles.some((o) => y0 < o.top && Math.abs(u - o.u) < o.a + r && Math.abs(v - o.v) < o.b + r))
          return true;
        const dist = Math.hypot(u, v);
        if (id === "oracle" && dist > 7.3 - r && (v < 0 || Math.abs(u) > v * 0.19 - r)) return true;
        if (id === "gate" && y0 > 3.5 && u > 4.5 && u < 9 && Math.abs(v) < 3.5) {
          if (Math.abs(v) > 3 - r && !(v > 0 && u > 7.23 && u < 8.72)) return true;
          if (u < 5 + r || u > 8.75 - r || (u < 6.25 + r && Math.abs(v) < 0.88 + r)) return true;
        }
        if (
          id === "gate" &&
          ((Math.abs(v + 10) < 0.61 + r && Math.abs(u) < 3.35 + r && (!story.opened || Math.abs(u) > 1.08 - r)) ||
            floor(u, v, y0) > y0)
        )
          return true;
        return dist < innerRadius + r && y0 < 3.6;
      },
    },
    x,
    z,
    yaw,
  );
  return {
    id,
    x,
    z,
    h,
    group,
    ceiling,
    contains,
    clearance(X, Z) {
      const v = localZ(X, Z);
      return (ray && v > d) || (id === "heart" && v < -7) ? 5.5 : h;
    },
    update(target, dt) {
      const u = localX(target.x, target.z),
        v = localZ(target.x, target.z);
      for (const { door, v: at, internal } of gates) {
        if (!internal) continue; // Seule l’issue de service reste interne à la salle.
        const near = Math.abs(u) < 2 && Math.abs(v - at) < 2.45;
        if (door.openness !== Number(near))
          door.setOpen(THREE.MathUtils.clamp(door.openness + ((near ? 1 : -1) * dt) / door.duration, 0, 1));
      }
      if (group.visible) {
        kit.update();
        for (const update of updates) update(sharedUniforms.uTime.value, target);
      }
    },
    stats: () => kit.stats(),
    dispose() {
      kit.dispose();
      disposeObject(decor);
      disposeObject(ceiling);
    },
  };
}

function glow(color) {
  return createToonMaterial({ ramp: [color, color], unlit: true, outline: false, id: 36 });
}

export function addPrismBeams(decor) {
  function mesh(geometry, material) {
    decor.add(new THREE.Mesh(geometry, material));
  }
  mesh(beam([0, 1.25, 1.77], [0, 1.22, -0.8], 0.035), glow("#ffb050"));
  for (let i = 0; i < 6; i++)
    mesh(
      beam([0, 1.22, -0.8], [(i - 2.5) * 0.29, 1.22, -3.88], 0.04),
      glow(["#8ff5ee", "#52dbef", "#49b1fb", "#6181e0", "#8c69ef", "#c494fc"][i]),
    );
}

export function addImpact(decor, hammer) {
  const stone = geometry => decor.add(new THREE.Mesh(geometry, stoneMaterial(STONES.blackBasalt)));
  stone(buildBlock([1.2, 0.4, 1.2], [0, 0.2, 0]));
  stone(buildBlock([0.6, 0.5, 0.6], [0, 0.65, 0]));
  const wave = new THREE.Mesh(ring({ radius: 1, height: 0.024, thickness: 0.025, segments: 36 }), glow("#6eefff"));
  decor.add(wave);
  return (t) => {
    const a = 0.34 * Math.cos(pi * t),
      r = 0.3 + (t % 2) * 2;
    hammer.rotation.x = pi + a;
    hammer.position.set(
      0,
      1.65 - 0.78 * Math.sin(a) + 0.067 * Math.cos(a),
      -0.78 + 0.78 * Math.cos(a) + 0.11 * Math.sin(a),
    );
    wave.position.y = 0.025;
    wave.scale.set(r, 1, r);
    wave.visible = r < 3.15;
  };
}
