import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/wall-gauge",
  "Jauge de pression",
  "Wall gauge",
  0.39,
  0.71,
  "Cadran cerclé de bronze à aiguille oscillante et secteur de surpression.",
  { normal: "Nominale", alarm: "Alerte" },
  "state",
  ["rotation"],
);
export function create(given = {}) {
  const { p, box, complete, rod, lathe, hoop, gem, wear, brass } = workshop(meta, given);
  lathe(
    "ivory",
    [
      [0, 0],
      [0.33, 0],
      [0.33, 0.11],
      [0, 0.11],
    ],
    [0, 0.35, -0.06],
    0.14,
    255,
    24,
    Math.PI / 2,
  );
  hoop(brass, 0.35, 0.048, 0.15, 0.35, 0.17, 255, 24, Math.PI / 2);
  for (let i = -10; i <= 10; i++) {
    const a = i * 0.225;
    box(
      i > 6 ? "alarm" : brass,
      [0.018, i % 5 ? 0.038 : 0.073, 0.02],
      [0.26 * Math.sin(a), 0.35 + 0.26 * Math.cos(a), 0.067],
      -0.35,
      255,
      [0, 0, -a],
    );
  }
  rod(brass, [0, 0.35, 0.088], [0, 0.585, 0.088], 0.027, -0.43, 0);
  gem(brass, 0, 0.35, 0.09, 0.047 * wear, 0.18);
  return complete(1, ([m], t) => {
    const a = (p.state === "alarm" ? -1.65 : 0.46) + 0.17 * Math.sin(3 * t);
    m.makeRotationZ(a).setPosition(0.35 * Math.sin(a), 0.35 * (1 - Math.cos(a)), 0);
  });
}
