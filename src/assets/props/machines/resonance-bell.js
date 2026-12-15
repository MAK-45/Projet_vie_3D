import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/resonance-bell",
  "Cloche de résonance",
  "Resonance bell",
  0.5,
  1.25,
  "Cloche de bronze à lèvre évasée et battant de cristal sur portique.",
  { ring: "Résonance", still: "Silence" },
  "state",
  ["rotation"],
);
export function create(given = {}) {
  const { p, box, complete, rod, lathe, gem, sides, wear, brass } = workshop(meta, given);
  for (const s of sides) {
    box("wood", [0.09, 1.2, 0.13], [s * 0.4, 0.6, 0]);
    box(brass, [0.17, 0.08, 0.36], [s * 0.4, 0.04, 0]);
  }
  box(brass, [0.9, 0.09, 0.11], [0, 1.18, 0]);
  lathe(
    brass,
    [
      [0.26, 0.37],
      [0.31, 0.39],
      [0.29, 0.46],
      [0.21, 0.56],
      [0.17, 0.94],
      [0.09, 1.05],
      [0.04, 1.16],
    ],
    undefined,
    0.18,
    255,
    18,
  );
  rod(brass, [0, 1, 0], [0, 0.29, 0], 0.03, 0, 0);
  gem("cyan", 0, 0.28, 0, 0.091 * wear, 0, 0);
  return complete(1, ([m], t) => {
    const a = p.state === "ring" ? 0.26 * Math.sin(t * 4) : 0;
    m.makeRotationZ(a).setPosition(Math.sin(a), 1 - Math.cos(a), 0);
  });
}
