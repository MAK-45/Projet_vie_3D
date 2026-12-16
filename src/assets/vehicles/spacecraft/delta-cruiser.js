// Croiseur en delta à ponts étagés. Construction de la poupe (-Z) vers la proue (+Z).
import * as THREE from "three";
import { createToonMaterial } from "../../../engine/toon-material.js";
import { buildBlock, buildHexahedron, buildLathe, buildPrism, buildQuads, mergeGeometries } from "../../kit/geometry.js";
import { resolveParams } from "../../kit/params.js";
import { createRng } from "../../kit/rng.js";
import { choiceParam, numberParam, seedParam, variantsOf } from "../../kit/variation.js";

export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

const paints = {
  pearl: { label: "Gris perle", ramp: ["#393b49", "#666974", "#97999f", "#c5c6c7"] },
  midnight: { label: "Acier de nuit", ramp: ["#171929", "#303649", "#505e74", "#899aab"] },
};

const params = {
  seed: seedParam("Modifie l'ouverture du delta, la hauteur du mât et le découpage des plaques."),
  model: choiceParam("Passerelle", { high: "Tour haute", low: "Tour basse" }, "Hauteur et largeur du poste de commandement."),
  paint: choiceParam("Blindage", paints, "Teinte des plaques de coque."),
  state: choiceParam("État", { flying: "En vol", idle: "En veille" }, "En veille, les moteurs et les baies s'éteignent."),
  size: numberParam("Longueur", 32, 8, 160, "Longueur de la coque en mètres.", { step: 1, unit: "m" }),
};

export const meta = {
  id: "vehicles/spacecraft/delta-cruiser",
  name: "Croiseur stellaire en delta",
  nameEn: "Delta star cruiser",
  category: "vehicles",
  subcategory: "spacecraft",
  description: "Une longue proue effilée, une ceinture de baies ambrées et trois ponts en gradins dominés par une passerelle à deux dômes.",
  tags: [
    "croiseur", "destroyer stellaire", "vaisseau spatial", "delta", "triangulaire", "passerelle", "espace", "extérieur",
    "star cruiser", "star destroyer", "spaceship", "wedge", "starship", "space", "sci-fi", "exterior",
  ],
  biomes: ["desert"],
  version: 1,
  added: "2026-12-16",
  units: "1 unité = 1 mètre, origine sous le centre de la coque, proue vers +X",
  footprint: { radius: 19.5, height: 10 },
  pedestal: false,
  animated: [],
  params,
  variants: variantsOf("paint", params.paint),
};

export function create(given = {}) {
  const p = resolveParams(params, given);
  const shape = createRng(p.seed);
  const detail = createRng(31 + p.seed * 7919);
  const beam = shape.range(9.6, 11.6);
  const high = p.model === "high";
  const bridgeY = 6.75 + shape.range(0.9, 1.65) * (high ? 1 : 0.42);
  const armor = [], recess = [], windows = [];

  function panel(geometry, tone = 0) {
    const values = new Float32Array(geometry.attributes.position.count).fill(tone);
    geometry.setAttribute("aTone", new THREE.BufferAttribute(values, 1));
    armor.push(geometry);
  }

  // Les deux versants du toit et les plaques suivent le même plan incliné.
  const edge = z => 0.24 + (16 - z) * (beam - 0.24) / 32;
  const roof = (x, z) => 2.12 + (edge(z) - Math.abs(x)) * 0.155;
  const keel = (x, z) => 1.22 - (edge(z) - Math.abs(x)) * 0.1;
  function skin(sign, back, front, inner, outer, bottom, top, skip = []) {
    const layer = level => [[inner, front], [outer, front], [outer, back], [inner, back]].map(([u, z]) => {
      const x = sign * u * edge(z);
      return [x, level(x, z), z];
    });
    return buildHexahedron([...layer(bottom), ...layer(top)], { skip });
  }
  recess.push(buildPrism([[-beam + 0.2, -15.96], [beam - 0.2, -15.96], [0.09, 15.92], [-0.09, 15.92]], 1.29, () => 2.04));
  for (const sign of [-1, 1]) {
    panel(skin(sign, -16, 16, 0, 1, keel, () => 1.39), -0.15);
    panel(skin(sign, -16, 16, 0, 1, () => 1.95, roof), -0.18);
    // Bordés décalés et joints creux. Les faces cachées restent ouvertes contre le toit.
    for (let lane = 0; lane < 6; lane++) {
      const u = lane / 6;
      let back = -15.98;
      while (back < 15) {
        const end = back + detail.range(4.5, 6.8);
        const front = end > 13.8 ? 15.96 : end;
        const lift = lane === 0 ? 0.145 : detail.range(0.03, 0.095);
        panel(skin(sign, back, front, u + 0.004, u + 0.163,
          (x, z) => roof(x, z) - 0.015, (x, z) => roof(x, z) + lift, [0]), detail.range(-0.15, 0.08));
        back = front + 0.036;
      }
    }
    const slope = (beam - 0.24) / 32;
    const yaw = sign * Math.atan(slope);
    for (let i = 0; i < 32; i++) {
      const z = i - 15.5;
      const x = sign * (edge(z) - 0.14);
      panel(buildBlock([0.17, detail.range(0.18, 0.49), 0.8], [x, 1.63, z], [0, -yaw, 0]), -0.44);
      for (let j = -1; j <= 1; j++) {
        const at = z + j * 0.205;
        windows.push({ position: [sign * (edge(at) - 0.037), 1.64, at],
          normal: [sign, 0, slope], size: [0.14, i % 5 ? 0.08 : 0.19] });
      }
    }
    // Trappes et évents à l'aplomb des ailes.
    for (let i = 0; i < 9; i++) {
      const z = -14 + i * 0.85;
      panel(skin(sign, z, z + 0.59, 0.6, 0.78, roof, (x, at) => roof(x, at) + 0.18, [0]), -0.34);
    }
    for (const z of [-2, 3.2, 8.6]) {
      panel(skin(sign, z, z + 2.25, 0.18, 0.48, roof, (x, at) => roof(x, at) + 0.2, [0]), 0.09);
    }
  }
  panel(buildBlock([3.4, 0.86, 7.6], [0, 0.43, -9], [0, 0, 0], { taper: -0.3 }), -0.32);

  function ports(width, y, z, n) {
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * width;
      windows.push({ position: [x, y, z], size: [width / n * 0.62, 0.105] });
    }
  }

  // Les avancées centrales s'emboîtent dans les trois terrasses.
  for (let i = 0; i < 3; i++) {
    const w = 4.56 - 0.78 * i, back = -14 + i * 0.9, front = -2.35 - i * 1.62;
    const y = 4.55 + i * 1.1;
    const outline = [[-w, back], [w, back], [w * 0.87, front - 0.85], [w * 0.67, front],
      [-w * 0.67, front], [-w * 0.87, front - 0.85]];
    // Deux polygones convexes pour ne pas fermer les creux de part et d'autre du nez.
    const nose = [[-w * 0.4, front], [w * 0.4, front],
      [w * 0.32, front + 1.56], [-w * 0.32, front + 1.56]];
    for (const section of [outline, nose]) {
      recess.push(buildPrism(section, i ? y - 1.14 : 2.32, () => y - 0.17));
      panel(buildPrism(section.map(([x, at]) => [x * 1.04, at]), y - 0.29, () => y));
      panel(buildPrism(section.map(([x, at]) => [x * 1.02, at]), y - 0.88, () => y - 0.73), -0.26);
    }
    if (!i) panel(buildPrism(outline.map(([x, at]) => [x * 1.04, at]), 3.18, () => 3.36), -0.32);
    panel(buildPrism(nose, y, (x, at) => y + 0.32 - 0.19 * (at - front)), -0.12);
    ports(w * 0.6, y - 0.47, front + 1.57, 12);
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        windows.push({ position: [sign * w * (0.445 + j * 0.038), y - 0.49, front + 0.02], size: [0.09, 0.085] });
      }
      for (let j = 0; j < 8; j++) {
        const t = (j + 0.5) / 8;
        const x = sign * w * (1 - 0.13 * t);
        const z = back + t * (front - 0.85 - back);
        panel(buildBlock([0.18, 0.53, 0.27], [x, y - 0.55, z]), -0.29);
        if (j % 2 === 0) panel(buildBlock([0.43, 0.09, 0.8], [x * 0.91, y + 0.035, z]), detail.range(-0.32, 0.06));
      }
    }
  }

  const w = high ? 3.65 : 3.95;
  const z = -10;
  panel(buildBlock([2.35, bridgeY - 6.68, 1.85], [0, (bridgeY + 6.68) / 2, z],
    [0, 0, 0], { taper: 0.23 }), -0.26);
  const bridge = [[-w, z - 1], [w, z - 1], [w, z + 0.48], [1, z + 1.13], [-1, z + 1.13], [-w, z + 0.48]];
  recess.push(buildPrism(bridge, bridgeY, () => bridgeY + 0.92));
  for (const dy of [0, 0.81]) panel(buildPrism(bridge.map(([x, at]) => [x * 1.035, at]), bridgeY + dy, () => bridgeY + dy + 0.16));
  ports(1.86, bridgeY + 0.57, z + 1.14, 9);
  panel(buildBlock([1.98, 0.15, 0.14], [0, bridgeY + 0.32, z + 1.15]), -0.12);
  for (const sign of [-1, 1]) {
    panel(buildBlock([1.48, 0.16, 3.4], [sign * 1.05, 6.82, -7.91]), -0.19);
    panel(buildBlock([0.25, 0.19, 3.08], [sign * 0.76, 6.98, -7.9]), 0.06);
  }
  panel(buildBlock([2.16, 0.37, 1.35], [0, bridgeY + 1.12, z]));
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const t = (j + 0.5) / 7;
      panel(buildBlock([0.27, j % 2 ? 0.38 : 0.59, 0.21],
        [sign * (1 + t * (w - 1)), bridgeY + 0.45, z + 1.13 - 0.65 * t]), -0.14);
    }
    panel(buildLathe([[0, 0], [0.27, 0], [0.23, 0.3], [0.41, 0.55], [0.34, 0.87], [0.17, 1.03], [0, 1.03]],
      { segments: 8, facets: true }).translate(sign * (w - 0.72), bridgeY + 0.96, z), 0.12);
  }

  // Trois anneaux de propulsion en retrait sous le débord de la poupe.
  for (const x of [-2.4, 0, 2.4]) {
    panel(buildLathe([[0.55, -0.55], [0.85, -0.55], [0.73, 0.2], [0.51, 0.2]],
      { axis: "z", segments: 12, facets: true }).translate(x, 1.74, -16), -0.36);
    windows.push({ position: [x, 1.74, -16.38], normal: [0, 0, -1], size: [0.75, 0.75] });
  }

  const group = new THREE.Group();
  group.name = meta.name;
  group.scale.setScalar(p.size / 32);
  group.rotation.y = Math.PI / 2;
  function add(name, geometry, ramp, options = {}) {
    const mesh = new THREE.Mesh(geometry, createToonMaterial({
      ramp, ink: "#161925", id: 10 + group.children.length, ...options,
    }));
    mesh.name = name;
    mesh.castShadow = !options.unlit;
    mesh.receiveShadow = !options.unlit;
    group.add(mesh);
  }
  add("armor", mergeGeometries(armor), paints[p.paint].ramp, { tone: true, pattern: "speckle" });
  add("decks", mergeGeometries(recess), ["#0e111a", "#1a1e2a", "#323642", "#494d58"]);
  add("ports", buildQuads(windows), p.state === "flying"
    ? ["#f1ab56", "#ffd684", "#ffe4ad", "#fff1c1"]
    : ["#10121b", "#141924", "#242735", "#2c313c"], { unlit: true });
  group.userData.asset = { id: meta.id, params: p };
  return group;
}
