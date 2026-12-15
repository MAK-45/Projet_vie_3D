import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/insulator-column",
  "Colonne isolante",
  "Insulator column",
  0.23,
  1.4,
  "Douze jupes de porcelaine empilées et bornes de cuivre massif.",
  { jade: "Porcelaine verte", ivory: "Porcelaine claire" },
  "model",
  [],
);
export function create(given = {}) {
  const { p, rng, complete, lathe, drum, brass } = workshop(meta, given);
  drum(brass, 0.087, 1.4, 0, 0.15);
  for (let i = 0; i < 12; i++)
    lathe(
      p.model,
      [
        [0.064, 0],
        [rng.range(0.18, 0.206), 0.018],
        [0.16, 0.061],
        [0.081, 0.087],
      ],
      [0, 0.12 + i * 0.096, 0],
      i % 2 ? 0.1 : -0.09,
    );
  for (const y of [0, 1.29]) drum(brass, 0.165, 0.11, y, 0.25);
  return complete();
}
