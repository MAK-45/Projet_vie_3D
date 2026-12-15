import * as THREE from "three";
import { instrument, animate, brass, dark } from "./study-instruments.js";
import { ring, beam } from "./complex-parts.js";
import { buildLathe, buildGem } from "./geometry.js";
import { createToonMaterial } from "../../engine/toon-material.js";
import { seedParam, choiceParam, variantsOf } from "./variation.js";

export function studyMeta(
  id,
  name,
  nameEn,
  radius,
  height,
  description,
  options,
  axis = "model",
  animated = [],
  extra = {},
) {
  const [category, subcategory] = id.split("/");
  const params = {
    seed: seedParam("Patine, irrégularités et détails de fabrication."),
    [axis]: choiceParam({ state: "État", lock: "Verrou" }[axis] || "Modèle", options, description),
    ...extra,
  };
  return {
    id,
    name,
    nameEn,
    category,
    subcategory,
    version: 1,
    added: "2026-12-15",
    description,
    tags: [
      name.toLowerCase(),
      nameEn.toLowerCase(),
      subcategory,
      "complexe",
      "étude",
      "intérieur",
      "ancient complex",
      "indoor",
      "procedural",
    ],
    biomes: ["interior"],
    units: "1 unité = 1 mètre, origine à la base, face vers +z",
    footprint: { radius, height },
    animated,
    params,
    variants: variantsOf(axis, params[axis]),
  };
}
export const palettes = {
  stone: ["#121424", "#242735", "#424556", "#686b75", "#9b938a"],
  ivory: ["#55463e", "#897466", "#c2b9a2", "#e4dfcd", "#fff9e5"],
  jade: ["#14262a", "#235354", "#568c79", "#95cbb0", "#daf4cf"],
  jasper: ["#200f21", "#51202b", "#953c36", "#cf6541", "#efae65"],
  wood: ["#231322", "#492631", "#743e2b", "#b27348", "#efca90"],
  silver: ["#121627", "#2a3146", "#53617b", "#9eb5bf", "#e9f6fc"],
};
// Teintes propres aux mondes d’origine, y compris les joints des artefacts.
// Les bâtis d'étude conservent le bronze du Complexe.
const relics = {
  "phase-prism": [41, "silver", ["#273453", "#6b89a5", "#a5d6e5", "#e6eef2", "#ffffff"]],
  "resonant-hammer": [42, "silver", ["#101320", "#303747", "#80736a", "#d7bb84", "#fff2c8"]],
  "artisan-automaton": [43, "jade", ["#123436", "#376659", "#62947f", "#8fb5a0", "#d3ede4"]],
  "memory-tree": [44, "wood", ["#221429", "#46222c", "#6b3f2e", "#b37450", "#e7ba95"]],
  "the-heart": [45, "stone", ["#070812", "#0e1014", "#1d2334", "#3b4464", "#8799ad"]],
  oracle: [46, "jasper", ["#2c121c", "#5a1d28", "#962e28", "#df643d", "#ffac67"]],
  "dome-orrery": [47, "silver", ["#111024", "#2a2d33", "#424964", "#8e9dbd", "#e1e9fa"]],
  "coordinate-stele": [48, "ivory", ["#524342", "#948474", "#c7b69a", "#ebe3c6", "#fffbea"]],
  "alignment-circle": [49, "ivory", ["#5d4031", "#9d784c", "#cebc99", "#efe6cf", "#fffbec"]],
  "hex-star-gate": [50, "ivory", ["#473c42", "#8f8070", "#b9ac95", "#d8d3c8", "#fff8e4"]],
};
const gold = ["#583323", "#945224", "#cb8d3d", "#ebc570", "#fff1b1"];
const rose = ["#562322", "#933a30", "#c06745", "#e4a178", "#ffe1b3"];
export function workshop(meta, given) {
  const kit = instrument(meta, given);
  const { add, box, rng, p, group, finish } = kit;
  const sides = [-1, 1],
    tau = 2 * Math.PI;
  const wear = rng.range(0.94, 1.06);
  function radial(n, fn, start = 0) {
    for (let i = 0; i < n; i++) {
      const a = start + (tau * i) / n;
      fn(a, Math.sin(a), Math.cos(a), i);
    }
  }
  function rod(m, a, b, w, t = 0, k) {
    add(m, beam(a, b, w), t, k);
  }
  function lathe(m, profile, at = [0, 0, 0], tone = 0, k, n = 12, tilt = 0) {
    add(
      m,
      buildLathe(profile, { segments: n, facets: true })
        .rotateX(tilt)
        .translate(...at),
      tone,
      k,
    );
  }
  function drum(m, r, h, y, t = 0, k, n = 12, x = 0, z = 0) {
    lathe(
      m,
      [
        [0, 0],
        [r, 0],
        [r, h],
        [0, h],
      ],
      [x, y, z],
      t,
      k,
      n,
    );
  }
  function hoop(m, r, w, h, y, t = 0, k, n = 24, tilt = 0, x = 0, z = 0) {
    add(
      m,
      ring({ radius: r - w, thickness: w, height: h, y: -h / 2, segments: n })
        .rotateX(tilt)
        .translate(x, y, z),
      t,
      k,
    );
  }
  function gem(m, x, y, z, r, t = 0, k, h = r * 2) {
    add(m, buildGem({ radius: r, length: h, position: new THREE.Vector3(x, y, z) }), t, k);
  }
  function complete(count = 0, pose) {
    const apply = finish(count);
    for (const mesh of group.children) {
      const relic = relics[meta.id.split("/").pop()];
      const ramp =
        relic && mesh.name === relic[1]
          ? relic[2]
          : relic && mesh.name === brass
            ? relic[0] === 43
              ? rose
              : gold
            : palettes[mesh.name];
      if (ramp) {
        mesh.material.dispose();
        mesh.material = createToonMaterial({
          ramp,
          steps: [0.23, 0.43, 0.65, 0.85],
          tone: true,
          id: relic?.[0] ?? 31,
          outline: !!relic,
        });
        mesh.castShadow = mesh.receiveShadow = true;
      }
    }
    if (pose) animate(group, (time) => apply((matrices) => pose(matrices, time)));
    return group;
  }
  return { ...kit, complete, radial, rod, lathe, drum, hoop, gem, sides, tau, wear, brass, dark };
}
