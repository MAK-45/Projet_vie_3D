import { choiceParam, seedParam, variantsOf } from "../../kit/variation.js";
import * as THREE from "three";
import { animate, brass, dark, instrument } from "../../kit/study-instruments.js";
import { createToonMaterial } from "../../../engine/toon-material.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
const params = {
  seed: seedParam("Taches au bas de la toile."),
  model: choiceParam(
    "Forme",
    { map: "Plan du site", blank: "Toile vierge", analysis: "Analyse sur rails" },
    "Toile tendue à douze œillets avec plan ambre progressif ou écran d’analyse mobile. E2-03 et E3-04.",
  ),
};
export const meta = {
  id: "props/machines/projection-screen",
  name: "Écran de projection",
  nameEn: "Projection screen",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Toile tendue à douze œillets avec plan ambre progressif ou écran d’analyse mobile. E2-03 et E3-04.",
  tags: [
    "écran",
    "projection",
    "toile",
    "plan",
    "prisme",
    "screen",
    "canvas",
    "spectrum",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au centre de la base, face vers +z",
  footprint: { radius: 1.57, height: 2.1 },
  animated: ["projection"],
  params,
  variants: variantsOf("model", params.model),
};
export function create(given = {}) {
  const { p, group, rng, box, finish } = instrument(meta, given);
  const mobile = p.model === "analysis",
    w = mobile ? 2 : 3,
    h = mobile ? 1.6 : 2,
    y = mobile ? 0.26 : 0;
  box(dark, [w - 0.08, h - 0.08, 0.045], [0, y + h / 2, 0], 0.09);
  for (const s of [-1, 1]) {
    box(brass, [w, 0.06, 0.085], [0, y + h / 2 + s * (h / 2 - 0.03), 0]);
    box(brass, [0.06, h, 0.085], [s * (w / 2 - 0.03), y + h / 2, 0]);
    for (let i = 0; i < 6; i++)
      box(brass, [0.05, 0.05, 0.028], [((i - 2.5) * w) / 6, y + h / 2 + s * (h / 2 - 0.087), 0.022], -0.27);
    if (mobile) {
      box(brass, [0.08, 0.06, 1.42], [s * 0.86, 0.03, 0]);
      box(brass, [0.12, 0.28, 0.18], [s * 0.86, 0.15, 0], -0.15);
    }
  }
  for (let i = 0; i < 8; i++)
    box(dark, [rng.range(0.045, 0.15), rng.range(0.044, 0.17), 0.007], [rng.range(-w * 0.4, w * 0.4), y + 0.14, 0.02], -0.24);
  if (mobile) {
    for (let i = 0; i < 6; i++) box("amber", [0.24, 0.15, 0.02], [(i - 2.5) * 0.27, 0.55, 0.033]);
  } else {
    // Plan schématique du Sas, des Archives et des branches de la Galerie.
    const line = (x, y, w, h) => box("amber", [w, h, 0.015], [x, y, 0.043]);
    const room = (x, y, w, h) => {
      for (const s of [-1, 1]) {
        line(x + (s * w) / 2, y, 0.045, h);
        line(x, y + (s * h) / 2, w, 0.045);
      }
    };
    room(-0.89, 0.44, 0.52, 0.33);
    line(-0.89, 0.71, 0.038, 0.2);
    room(-0.89, 1.12, 0.63, 0.64);
    line(-0.38, 1.12, 0.4, 0.04);
    room(0.04, 1.12, 0.45, 0.46);
    line(0.37, 1.12, 0.22, 0.04);
    line(0.48, 1, 0.04, 1.43);
    for (let i = 0; i < 5; i++) {
      const s = i % 2 ? 1 : -1,
        v = 0.36 + i * 0.31;
      line(0.48 + s * 0.18, v, 0.36, 0.04);
      room(0.48 + s * 0.56, v, 0.4, 0.265);
    }
  }
  finish();
  const surface = group.getObjectByName(dark);
  surface.material.dispose();
  surface.material = createToonMaterial({
    ramp: mobile ? ["#584937", "#9f9072", "#d7c8a9", "#f6ebce"] : ["#392c26", "#554139", "#735a49", "#88755f"],
    steps: [0.3, 0.52, 0.83],
    tone: true,
    outline: false,
    id: 31,
  });
  const image = group.getObjectByName("amber");
  if (mobile) {
    const colors = ["#dc5551", "#f19449", "#f5da56", "#68c878", "#60acdd", "#ab7acf"];
    const attr = new Float32Array(144);
    for (let i = 0; i < 6; i++) attr.fill((i + 0.5) / 6, 24 * i, 24 * (i + 1));
    image.geometry.setAttribute("aShade", new THREE.BufferAttribute(attr, 1));
    image.material.dispose();
    image.material = createToonMaterial({
      ramp: colors,
      steps: [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6],
      shade: true,
      unlit: true,
      outline: false,
      id: 32,
    });
  } else {
    let active = p.model === "map",
      start = -5;
    function project(t) {
      image.geometry.setDrawRange(0, active ? Math.min(image.geometry.index.count, 36 * Math.max(0, Math.floor(t * 10))) : 0);
    }
    project(6);
    animate(group, (t) => project((t - start) % 9));
    group.userData.screen = {
      setReading(on, time = 0) {
        active = on;
        start = time;
        project(0);
      },
    };
  }
  return group;
}
