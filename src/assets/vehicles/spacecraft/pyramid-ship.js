// Une pyramide à quatre pans traverse une couronne de ponts radiaux ajourés.
import * as THREE from "three";
import { createToonMaterial } from "../../../engine/toon-material.js";
import { buildBlock, buildHexahedron, buildLathe, buildQuads, mergeGeometries } from "../../kit/geometry.js";
import { resolveParams } from "../../kit/params.js";
import { createRng } from "../../kit/rng.js";
import { choiceParam, numberParam, seedParam, variantsOf } from "../../kit/variation.js";

export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

const paints = {
  gold: { label: "Or solaire", ramp: ["#633114", "#a35419", "#df8926", "#ffcb60"] },
  jade: { label: "Jade", ramp: ["#113946", "#156665", "#3aab93", "#abebbe"] },
};

const params = {
  seed: seedParam("Change la hauteur de la pyramide, la largeur des ponts et la disposition des hublots."),
  model: choiceParam("Couronne", { crown: "Huit arches", compact: "Six arches" }, "Nombre de sections de la coque."),
  paint: choiceParam("Parement", paints, "Métal de la pyramide et des incrustations."),
  state: choiceParam("État", { flying: "En vol", landed: "Posé" }, "En vol, les balises et les hublots sont allumés."),
  size: numberParam("Envergure", 20, 5, 100, "Diamètre extérieur de la couronne.", { step: 1, unit: "m" }),
};

export const meta = {
  id: "vehicles/spacecraft/pyramid-ship",
  name: "Vaisseau pyramidal",
  nameEn: "Pyramid starship",
  category: "vehicles",
  subcategory: "spacecraft",
  description: "Une pyramide nervurée coiffée d'une pointe d'or ou de jade, ceinturée de ponts blindés et de baies lumineuses.",
  tags: [
    "vaisseau spatial", "pyramide", "couronne", "or", "technologie ancienne", "complexe", "espace", "extérieur",
    "spaceship", "starship", "pyramid", "gold", "ancient technology", "space", "sci-fi", "exterior",
  ],
  biomes: ["desert"],
  version: 1,
  added: "2026-12-16",
  units: "1 unité = 1 mètre, origine au centre de la base",
  footprint: { radius: 10, height: 10.1 },
  pedestal: false,
  animated: [],
  params,
  variants: variantsOf("paint", params.paint),
};

export function create(given = {}) {
  const p = resolveParams(params, given);
  const shape = createRng(p.seed);
  const detail = createRng(p.seed * 7919 + 17);
  const height = shape.range(8.25, 10.1);
  const width = shape.range(0.105, 0.17);
  const count = p.model === "crown" ? 8 : 6;
  const step = 2 * Math.PI / count;
  const steel = [], gold = [], lights = [];

  function plate(geometry, tone = 0) {
    const values = new Float32Array(geometry.attributes.position.count).fill(tone);
    geometry.setAttribute("aTone", new THREE.BufferAttribute(values, 1));
    steel.push(geometry);
  }

  // Les bandes suivent la pente exacte des quatre faces, même si la hauteur change.
  const half = y => 4.65 * (1 - y / height);
  const square = (y, lip) => Math.SQRT2 * (half(y) + lip);
  function belt(low, high, lip) {
    return buildLathe([[0, low], [square(low, lip), low], [square(high, lip), high], [0, high]],
      { segments: 4, start: Math.PI / 4, facets: true });
  }
  gold.push(belt(0.2, height, 0));
  plate(buildBlock([9.6, 0.24, 9.6], [0, 0.12, 0]), -0.35);
  plate(belt(3.35, 4.05, 0.09), -0.38);
  plate(belt(5.25, height * 0.79, 0.07), -0.16);
  const slope = 4.65 / height;
  for (let side = 0; side < 4; side++) {
    const angle = side * Math.PI / 2;
    const windows = [];
    for (const fraction of [-0.66, 0, 0.66]) {
      const row = y => {
        const x = fraction * half(y), z = half(y);
        return [[x - 0.31, y, z + 0.14], [x + 0.31, y, z + 0.14],
          [x + 0.31, y, z - 0.04], [x - 0.31, y, z - 0.04]];
      };
      plate(buildHexahedron([...row(0.21), ...row(5.4)]).rotateY(angle), -0.32);
    }
    // Filets gravés dans le métal entre les nervures.
    const grooves = [];
    for (let k = 0; k < 10; k++) {
      const y = 0.43 + k * 0.29;
      for (const sign of [-1, 1]) {
        const x = half(y) * 0.33;
        grooves.push({ position: [sign * x, y, half(y) + 0.012],
          size: [2 * x - (k % 3 ? 1.12 : 0.66), k % 3 ? 0.025 : 0.06], normal: [0, slope, 1] });
      }
    }
    plate(buildQuads(grooves).rotateY(angle), -0.28);
    for (const y of [3.58, 3.84, 5.85, 6.12, 6.39]) {
      for (let i = -7; i <= 7; i++) {
        if (detail.range(0, 1) < 0.34) continue;
        windows.push({ position: [i * half(y) / 8, y, half(y) + (y < 4 ? 0.103 : 0.085)],
          size: [detail.range(0.07, 0.15), 0.09], normal: [0, slope, 1] });
      }
    }
    lights.push(buildQuads(windows).rotateY(angle));
  }

  // Chaque secteur est décrit par deux sections transversales [rayon, bas, haut, demi-angle].
  function span(angle, inner, outer) {
    function edge([r, bottom, top, spread], upper) {
      return [-1, 1].map(sign => {
        const a = angle + sign * spread * step;
        return [r * Math.sin(a), upper ? top : bottom, r * Math.cos(a)];
      });
    }
    const layer = upper => [...edge(outer, upper), ...edge(inner, upper).reverse()];
    return buildHexahedron([...layer(false), ...layer(true)]);
  }

  plate(buildLathe([[1.7, 4.5], [3.6, 4.5], [4.1, 4.95], [3.65, 5.35], [2.4, 5.8], [1.4, 5.8]],
    { segments: 24, facets: true }));
  plate(buildLathe([[7.25, 2.59], [8.98, 2.59], [8.98, 3.12], [7.25, 3.28]],
    { segments: count * 4, facets: true }), -0.4);

  for (let i = 0; i < count; i++) {
    const a = i * step;
    plate(span(a, [2.2, 5.1, 5.83, 0.43], [4.18, 4.55, 5.26, 0.46]));
    plate(span(a, [3, 5.54, 5.76, 0.28], [4.15, 5.13, 5.4, 0.31]), 0.12);
    plate(span(a, [7.15, 2.24, 3.66, 0.47], [9.78, 2.55, 3.38, 0.34]), -0.14);
    plate(span(a, [7.16, 3.58, 3.79, 0.46], [10, 3.23, 3.48, 0.36]));
    plate(span(a, [7.6, 3.6, 3.84, 0.19], [9.63, 3.42, 3.62, 0.14]), 0.1);
    for (const sign of [-1, 1]) {
      const b = a + sign * step * 0.29;
      plate(span(b, [3.7, 4.52, 5.44, width], [7, 3.03, 4.25, width]));
      plate(span(b, [6.98, 3.05, 4.25, width], [9.86, 2.77, 3.57, 0.113]));
      plate(span(b, [4.1, 5.21, 5.46, 0.09], [6.84, 4.24, 4.46, 0.115]), 0.14);
      plate(span(b, [7, 4.13, 4.34, 0.082], [9.46, 3.59, 3.79, 0.058]), -0.2);
      gold.push(span(b, [8.44, 3.93, 4.04, 0.025], [9.22, 3.78, 3.86, 0.025]));
      const disk = (r, y, h) => buildLathe([[0, 0], [r, 0], [r, h], [0, h]],
        { segments: 6, facets: true }).translate(0, y, 6.38).rotateY(b);
      plate(disk(0.43, 4.34, 0.4), -0.27);
      lights.push(disk(0.27, 4.72, 0.06));
    }
    // Évents transversaux sur le capot entre deux ponts.
    for (let j = 0; j < 4; j++) {
      const r = 7.94 + j * 0.39;
      const y = 3.84 - (r - 7.6) * 0.108;
      plate(span(a, [r, y - 0.08, y + 0.06, 0.105], [r + 0.17, y - 0.1, y + 0.04, 0.105]), -0.38);
    }
    const ports = [];
    for (let j = -4; j <= 4; j++) {
      const t = j * step / 13;
      ports.push({ position: [9.81 * Math.tan(t) * Math.cos(0.34 * step), 2.9, 9.81 * Math.cos(0.34 * step)],
        size: [0.23, 0.12] });
    }
    lights.push(buildQuads(ports).rotateY(a));
  }

  const group = new THREE.Group();
  group.name = meta.name;
  group.scale.setScalar(p.size / 20);
  function add(name, parts, ramp, options) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), createToonMaterial({
      ramp, ink: "#12151f", id: 10 + group.children.length, ...options,
    }));
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  add("armor", steel, ["#141621", "#2c303c", "#454c58", "#68727b"], { tone: true, pattern: "speckle" });
  add("pyramid", gold, paints[p.paint].ramp, { pattern: "speckle" });
  add("ports", lights, p.state === "flying"
    ? ["#76a6b1", "#9bccd0", "#ceefe9", "#fff4d7"]
    : ["#101622", "#1c2832", "#2d3e48", "#405463"], { unlit: true });
  group.userData.asset = { id: meta.id, params: p };
  return group;
}
