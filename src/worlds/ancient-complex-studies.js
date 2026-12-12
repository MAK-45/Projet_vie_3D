import * as THREE from "three";
import { InteriorKit } from "./kit/interior.js";
import { disposeObject, sharedUniforms } from "../engine/toon-material.js";
import { buildBlock } from "../assets/kit/geometry.js";
import { stoneMaterial, mergeToned, metalMaterial } from "../assets/kit/complex-parts.js";
import { STONES, FABRICS } from "../assets/kit/palettes.js";
import * as glyphFloorSlab from "../assets/buildings/structure/glyph-floor-slab.js";
import * as glyphWall from "../assets/buildings/structure/glyph-wall.js";
import * as filamentLamp from "../assets/furniture/lighting/filament-lamp.js";
import * as recordingConsole from "../assets/props/machines/recording-console.js";
import * as chalkBoard from "../assets/props/decor/chalk-board.js";
import * as brassFloorRing from "../assets/buildings/structure/brass-floor-ring.js";
import * as testAltar from "../assets/props/machines/test-altar.js";
import * as glassBell from "../assets/props/machines/glass-bell.js";
import * as sensorCrown from "../assets/props/machines/sensor-crown.js";
import * as keyDisc from "../assets/props/artifacts/key-disc.js";
import * as torsionBalance from "../assets/props/machines/torsion-balance.js";
import * as stoneTable from "../assets/furniture/tables/stone-table.js";
import * as sensorTripod from "../assets/props/machines/sensor-tripod.js";
import * as bronzeRailing from "../assets/buildings/structure/bronze-railing.js";
import * as isolationCage from "../assets/props/machines/isolation-cage.js";
import * as leverDesk from "../assets/props/machines/lever-desk.js";
import * as masterCassette from "../assets/props/artifacts/master-cassette.js";
import * as projectionScreen from "../assets/props/machines/projection-screen.js";
import * as arcProjector from "../assets/props/machines/arc-projector.js";
import * as partsShelf from "../assets/furniture/storage/parts-shelf.js";
import * as articulatedLamp from "../assets/furniture/lighting/articulated-lamp.js";
import * as cableTray from "../assets/props/machines/cable-tray.js";
import * as braidedCable from "../assets/props/machines/braided-cable.js";
import * as artisanTools from "../assets/props/tools/artisan-tools.js";

// Coordonnées locales autour de l'instrument central, porte à l'est.
export function buildStudy({ id, z, seed, state, colliders, counts, sources, cutObject }) {
  const key = id === "key",
    w = key ? 8 : 7,
    d = key ? 8 : 6,
    h = key ? 4.5 : 4,
    x = 18.4 - w / 2;
  const group = new THREE.Group(),
    kit = new InteriorKit(),
    decor = new THREE.Group();
  group.add(kit.group, decor);
  const wall = { cut: { rule: "wall", height: -1 } };
  const half = Math.PI / 2;
  const east = new THREE.Group();
  group.add(east);
  for (const s of [-1, 1]) {
    const panel = glyphWall.create({ seed, width: d / 2 - 1, height: h, lining: key ? "stone" : "copper", glyphs: "dim" });
    panel.traverse((child) => {
      if (child.isMesh) child.castShadow = false;
    });
    panel.rotation.y = -half;
    panel.position.set(18.7, 0, z + s * (d / 4 + 0.5));
    cutObject(panel);
    east.add(panel);
  }
  const block = (u, v, a, b) => colliders.add(x + u, z + v, a, b);
  function place(asset, u, v, params = {}, yaw = 0, y = 0) {
    const obj = asset.create({ seed: seed + counts.furniture, ...params });
    // Les instruments fins ne projettent pas d’ombre supplémentaire sur la carte mobile.
    if (![testAltar, isolationCage, stoneTable, recordingConsole].includes(asset))
      obj.traverse((child) => {
        if (child.isMesh) child.castShadow = false;
      });
    obj.position.set(x + u, y, z + v);
    obj.rotation.y = yaw;
    decor.add(obj);
    counts.furniture++;
    return obj;
  }
  function light(u, v, y, color, radius, strength) {
    sources.push({ position: new THREE.Vector3(x + u, y, z + v), color, radius, strength, dust: 3, on: true });
  }
  kit.model("floor", glyphFloorSlab, { seed, groove: "dark" }, { castShadow: false });
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < d / 2; j++) {
      kit.place("floor", x - 3 + i * 2, z - d / 2 + 1 + j * 2, 0, -0.2);
      counts.slabs++;
    }
  for (const width of new Set([w / 2, d / 2])) {
    kit.model(
      "wall" + width,
      glyphWall,
      { seed, width, height: h, lining: key ? "stone" : "copper", glyphs: state === "asleep" ? "off" : "dim" },
      wall,
    );
  }
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) kit.place("wall" + w / 2, x + (t * w) / 4, z + s * (d / 2 + 0.3), s === 1 ? Math.PI : 0);
    kit.place("wall" + d / 2, x - w / 2 - 0.3, z + (s * d) / 4, half);
    block(0, s * (d / 2 + 0.3), w / 2, 0.3);
    block(w / 2 + 0.3, s * (d / 4 + 0.35), 0.3, d / 4 - 0.35);
  }
  block(-w / 2 - 0.3, 0, 0.3, d / 2);
  counts.walls += 6;
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, d), stoneMaterial(STONES.blackBasalt));
  ceiling.position.set(x, h + 0.075, z);
  kit.model("lamp", filamentLamp, { seed, height: h - 0.9, chain: 0.68, state: key ? "lit" : "dim" }, { castShadow: false });
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      kit.place("lamp", x + s * 2, z + t * 1.85);
      light(s * 2, t * 1.85, h - 1.1, "#ffb566", 4, key ? 0.65 : 0.28);
      counts.lamps++;
    }
  kit.model("tray", cableTray, { seed, mount: "floor" }, { castShadow: false });
  kit.model("wire", braidedCable, { seed, layout: "floor", gauge: "study", length: 2 }, { castShadow: false });
  for (const s of [-1, 1])
    for (let i = 0; i < (key ? 3 : 2); i++) {
      const v = z - d / 2 + 1 + 2 * i;
      kit.place("tray", x + s * 2.7, v, half);
      kit.place("wire", x + s * 2.7, v, half, 0.064);
    }
  kit.build();
  place(recordingConsole, 0, -d / 2 + 0.5);
  block(0, -d / 2 + 0.5, 0.74, 0.38);
  const board = place(chalkBoard, key ? -3.93 : 1.75, key ? 0 : -2.93, {}, key ? half : 0, 1.05);
  cutObject(board);
  let update = () => {};
  if (key) {
    place(brassFloorRing, 0, 0);
    place(brassFloorRing, 0, 0, { model: "boundary", radius: 1.6 });
    place(bronzeRailing, 0, 0, { layout: "circle", radius: 1.6, opening: "open" }, half);
    block(0, 0, 1.51, 1.51);
    const altar = place(testAltar, 0, 0);
    place(sensorCrown, 0, 0);
    place(keyDisc, 0, 0, { model: "study" }, 0, altar.userData.altar.discCenter.y - 0.02);
    const bell = place(glassBell, 0, 0, {}, 0, 1).userData.bell;
    light(0, 0, 1.3, "#60eaff", 2.1, 0.55);
    place(stoneTable, -3.25, 1.95, { kind: "observation" }, half);
    block(-3.25, 1.95, 0.43, 0.84);
    place(torsionBalance, -3.25, 1.95, {}, half, 0.91);
    for (const s of [-1, 1]) {
      place(sensorTripod, s * 2.24, -2.16, { pitch: -10 }, -s * 0.8);
      block(s * 2.24, -2.16, 0.33, 0.33);
    }
    place(artisanTools, -3.6, -2, { tool: "survey-staff", pose: "upright" });
    let last = -1;
    update = (t) => {
      const frame = Math.floor(12 * t);
      if (frame !== last) {
        bell.setLift(THREE.MathUtils.clamp(0.55 - 0.7 * Math.cos(frame / 16), 0, 1));
        last = frame;
      }
    };
  } else {
    place(isolationCage, 0, 0, { door: "open" }, half);
    block(0, 0, 1.03, 1.03);
    const reader = place(leverDesk, 0, 0.44, { model: "reader", cassette: "loaded" }, half, 0.07);
    const cassette = place(masterCassette, 0.057, 0.44, { model: "reader" }, half, 1.075);
    cassette.rotateX((25 * Math.PI) / 180);
    const screen = place(projectionScreen, -3.42, 0, {}, half, 0.9);
    cutObject(screen);
    const lamp = place(arcProjector, 0.58, -0.34, { model: "lantern", pitch: 10 }, -half, 0.07);
    lamp.userData.projector.aim(0.085, 0.15);
    // Le faisceau doit parcourir les quatre mètres jusqu’au mur ouest.
    lamp.children.at(-1).scale.z = 1.5;
    // Rideau de cuir tiré de chaque côté du passage.
    const folds = [];
    for (const side of [-1, 1])
      for (let i = 0; i < 5; i++) {
        folds.push(buildBlock([0.065, 2.7, 0.095], [18.26 + 0.04 * (i % 2), 1.4, z + side * (0.78 + 0.075 * i)]));
      }
    const curtain = new THREE.Mesh(mergeToned(folds), metalMaterial(FABRICS.tarredLeather));
    curtain.rotation.y = -half;
    curtain.geometry.translate(-18.26, 0, -z).rotateY(half);
    curtain.position.set(18.26, 0, z);
    cutObject(curtain);
    decor.add(curtain);
    light(-2.85, 0, 1.75, "#ffaf45", 3, 0.37);
    light(0, 0.44, 1.3, "#69e7ff", 1.9, 0.75);
    place(stoneTable, -1.91, -2.47, { kind: "transcription" });
    block(-1.91, -2.47, 0.72, 0.4);
    place(articulatedLamp, -2.39, -2.5, {}, 0, 0.86);
    place(partsShelf, 2.63, -2.56, { model: "prints" });
    block(2.63, -2.56, 0.5, 0.21);
    let reading;
    update = () => {
      const on = reader.userData.desk.cassette;
      if (on !== reading) {
        reading = on;
        cassette.visible = on;
        lamp.userData.projector.setBeam(on ? "on" : "off");
        screen.userData.screen.setReading(on, sharedUniforms.uTime.value);
      }
    };
  }
  return {
    id,
    x,
    z,
    h,
    group,
    east,
    ceiling,
    update,
    stats: () => kit.stats(),
    dispose() {
      kit.dispose();
      disposeObject(east);
      disposeObject(decor);
      disposeObject(ceiling);
    },
  };
}
