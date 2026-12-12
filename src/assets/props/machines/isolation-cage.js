import { animate, brass, dark, instrument } from "../../kit/study-instruments.js";
import { beam } from "../../kit/complex-parts.js";
import { choiceParam, seedParam, variantsOf } from "../../kit/variation.js";

const params = {
  seed: seedParam("Côté des passe-câbles et taille des renforts."),
  model: choiceParam(
    "Enceinte",
    { mesh: "Treillis de cuivre", bars: "Confinement" },
    "Cage de 2 m ou enceinte de 4 m pour l’Automate.",
  ),
  door: choiceParam("Porte", { closed: "Fermée", open: "Ouverte", cycle: "En boucle" }, "Ouverture vers l’extérieur."),
};

export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";

export const meta = {
  id: "props/machines/isolation-cage",
  name: "Cage d’isolation",
  nameEn: "Isolation cage",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Treillis ajouré à plaque de terre ou enceinte à barreaux et double verrou pour l’Automate. ETU-09, E5-01.",
  tags: [
    "cage",
    "treillis",
    "confinement",
    "barreaux",
    "automate",
    "copper mesh",
    "isolation",
    "cage door",
    "bars",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au sol au centre, face vers +z",
  footprint: { radius: 3, height: 3.5 },
  animated: ["door"],
  params,
  variants: variantsOf("model", params.model),
};

export function create(given = {}) {
  const { p, rng, box, add, finish, group } = instrument(meta, given);
  const large = p.model === "bars";
  const r = large ? 2 : 1,
    h = large ? 3.5 : 2.2;
  const half = large ? 0.6 : 0.4,
    top = large ? 2.2 : 2;
  const edge = r - 0.075,
    metal = large ? brass : "copper";
  const brace = rng.range(0.24, 0.56);
  box(dark, [2 * r, 0.07, 2 * r], [0, 0.035, 0], large ? 0.29 : -0.15);
  box("copper", [0.45, 0.02, 0.45], [0, 0.08, 0], 0.2);
  box(dark, [0.09, 0.015, r], [0, 0.08, -r / 2], -0.8);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      box(brass, [0.15, h, 0.15], [s * edge, h / 2, t * edge]);
      for (const y of [0.18, h - 0.18]) box(dark, [0.19, 0.15, 0.19], [s * edge, y, t * edge], 0.12);
      add(brass, beam([s * edge, h - brace, t * edge], [s * (edge - brace), h - 0.06, t * edge], 0.07), 0.18);
    }
    for (const y of [0.12, h - 0.06]) {
      box(brass, [2 * edge, 0.12, 0.1], [0, y, s * edge], 0.11);
      box(brass, [0.1, 0.12, 2 * edge], [s * edge, y, 0], 0.11);
    }
    box(brass, [0.09, top, 0.11], [s * (half + 0.045), top / 2, edge], 0.15);
  }
  box(brass, [2 * half + 0.15, 0.1, 0.11], [0, top + 0.05, edge]);
  // Les barreaux devant le battant s'arrêtent au linteau.
  const n = large ? 32 : 12;
  for (let i = 1; i < n; i++) {
    const x = edge * ((2 * i) / n - 1);
    const start = Math.abs(x) < half + 0.06 ? top : 0;
    box(metal, [0.04, h - start, 0.04], [x, (h + start) / 2, edge]);
    box(metal, [0.04, h, 0.04], [x, h / 2, -edge]);
    for (const s of [-1, 1]) box(metal, [0.04, h, 0.04], [s * edge, h / 2, x]);
    if (large && i % 2) continue;
    box(metal, [0.035, 0.035, 2 * edge], [x, h - 0.045, 0]);
    box(metal, [2 * edge, 0.035, 0.035], [0, h - 0.08, x]);
  }
  if (!large)
    for (let y = 0.26; y < h - 0.12; y += 0.18) {
      box(metal, [2 * edge, 0.032, 0.032], [0, y, -edge + 0.025]);
      for (const s of [-1, 1]) {
        box(metal, [0.032, 0.032, 2 * edge], [s * (edge - 0.025), y, 0]);
        box(metal, [edge - half, 0.032, 0.032], [(s * (edge + half)) / 2, y, edge - 0.025]);
      }
      box(metal, [2 * half, 0.032, 0.032], [half, y, -0.025], 0, 0);
    }
  const port = rng.pick([-1, 1]) * (half + 0.22);
  box(dark, [0.27, 0.22, 0.11], [port, 0.24, edge]);
  for (const x of [-0.06, 0.06]) box("copper", [0.075, 0.09, 0.04], [port + x, 0.24, edge + 0.06], 0.32);
  for (const y of [0.19, top - 0.06]) box(brass, [2 * half, 0.1, 0.09], [half, y, 0], 0.25, 0);
  for (let i = 0; i <= 10; i++)
    box(
      i === 0 || i === 10 ? brass : metal,
      [i % 10 ? 0.037 : 0.07, top - 0.15, 0.05],
      [0.035 + (i * (2 * half - 0.07)) / 10, (top + 0.13) / 2, 0],
      0,
      0,
    );
  for (const y of large ? [0.78, 1.44] : [1]) {
    box(dark, [0.29, 0.16, 0.1], [half * 2 - 0.12, y, 0.04], -0.15, 0);
    box(brass, [0.24, 0.065, 0.07], [half * 2 - 0.08, y, 0.12], 0.35, 0);
  }
  const apply = finish(1);
  function pose(t) {
    apply(([door]) => door.makeRotationY((-Math.PI / 2) * t).setPosition(-half, 0, edge + 0.045));
  }
  let cycle = p.door === "cycle";
  pose(p.door === "open" ? 1 : 0);
  animate(group, (time) => {
    if (cycle) pose(0.5 - 0.5 * Math.cos(time * 1.4));
  });
  group.userData.door = {
    setOpen(t) {
      cycle = false;
      pose(Math.min(1, Math.max(0, t)));
    },
  };
  return group;
}
