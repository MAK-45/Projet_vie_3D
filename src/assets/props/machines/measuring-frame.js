import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/measuring-frame",
  "Portique de mesure",
  "Measuring frame",
  4.1,
  7.0,
  "Poutres rivetées et vingt-quatre sondes orientées vers le passage.",
  { on: "Mesure", off: "Repos" },
  "state",
  [],
);
export function create(given = {}) {
  const { p, rng, box, complete, rod, gem, sides, brass } = workshop(meta, given);
  for (const s of sides) {
    box(brass, [0.25, 7, 0.25], [s * 3.8, 3.5, 0]);
    box("stone", [0.55, 0.29, 1], [s * 3.8, 0.15, 0]);
    for (let i = 0; i < 12; i++) {
      const y = 0.83 + i * 0.5,
        x = rng.range(3.21, 3.55) * s;
      rod(brass, [s * 3.8, y, 0], [x, y, 0], 0.082, 0.27);
      gem(p.state === "on" ? "cyan" : "stone", x, y, 0, 0.085);
    }
  }
  box(brass, [7.8, 0.25, 0.25], [0, 6.85, 0], 0.13);
  return complete();
}
