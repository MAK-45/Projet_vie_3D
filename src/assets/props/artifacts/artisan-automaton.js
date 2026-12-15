import { choiceParam } from "../../kit/variation.js";
import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/artifacts/artisan-automaton",
  "Automate de l’Artisan",
  "Artisan automaton",
  1.08,
  2.1,
  "Céladon restauré à l’or, œil de cristal, deux bras porteurs et deux bras à outils.",
  { active: "Activité", wake: "Éveil", off: "Éteint", standing: "Debout" },
  "state",
  ["rotation"],
  {
    tools: choiceParam(
      "Outils",
      { claw: "Pince et loupe", chisel: "Burin et pinceau" },
      "Embouts des bras auxiliaires.",
    ),
  },
);
export function create(given = {}) {
  const { p, rng, box, complete, rod, lathe, drum, hoop, gem, sides, brass } = workshop(meta, given);
  const hip = p.state === "standing" ? 1.1 : 0.55,
    awake = p.state !== "off",
    claw = p.tools === "claw";
  lathe(
    "jade",
    [
      [0.21, 0],
      [0.26, 0.12],
      [0.2, 0.27],
      [0.35, 0.57],
      [0.28, 0.65],
      [0, 0.65],
    ],
    [0, hip, 0],
    0.18,
  );
  for (const y of [0.12, 0.26, 0.56]) hoop(brass, y === 0.56 ? 0.35 : 0.258, 0.033, 0.036, hip + y, 0.27);
  box(brass, [0.18, 0.14, 0.04], [0, hip + 0.45, 0.29], 0.35);
  box("wood", [0.25, 0.34, 0.06], [0, hip + 0.35, -0.28], -0.35);
  drum("wood", 0.102, 0.1, hip + 0.65);
  box("jade", [0.32, 0.26, 0.3], [0, hip + 0.85, 0], 0.24, 0);
  box("wood", [0.31, 0.071, 0.04], [0, hip + 0.86, 0.14], -0.55, 0);
  if (awake) box("cyan", [0.17, 0.036, 0.03], [0, hip + 0.86, 0.16], 0, 0);
  for (const s of sides) {
    const knee = hip < 1 ? 0.49 : 0;
    rod("jade", [s * 0.15, hip, 0], [s * 0.17, 0.56, knee], 0.2, 0.12);
    rod("jade", [s * 0.17, 0.56, knee], [s * 0.17, 0.1, knee], 0.16, 0.22);
    gem(brass, s * 0.17, 0.56, knee, 0.125, 0.32);
    box("jade", [0.2, 0.14, 0.3], [s * 0.17, 0.07, knee + 0.07], 0.05);
    const k = s < 0 ? 1 : 2,
      x = s * 0.43;
    for (const y of [0.55, 0.07]) gem(brass, x, hip + y, 0, 0.13, 0.3, k);
    rod("jade", [x, hip + 0.54, 0], [x, hip + 0.07, 0], 0.185, 0.1, k);
    rod("jade", [x, hip + 0.07, 0], [x, hip + 0.03, 0.48], 0.158, 0.23, k);
    for (let i = -1; i <= 1; i++) box("jade", [0.044, 0.074, 0.18], [x + i * 0.052, hip, 0.555], 0.34, k);
    rod(brass, [s * 0.22, hip + 0.31, 0.11], [s * 0.26, hip + 0.35, 0.49], 0.076, 0.22, k + 2);
    if (claw && s > 0) hoop("cyan", 0.092, 0.024, 0.044, hip + 0.35, 0, k + 2, 12, Math.PI / 2, 0.26, 0.54);
    else
      for (const j of sides)
        rod(
          claw ? "jade" : "wood",
          [s * 0.26, hip + 0.35, 0.49],
          [s * 0.26 + j * (claw ? 0.08 : 0.022), hip + 0.36, 0.66],
          0.045,
          0.32,
          k + 2,
        );
    for (let i = 0; i < 7; i++) gem(brass, x + 0.1 * s, hip + 0.1 + i * 0.068, rng.range(-0.05, 0.05), 0.022, 0.32, k);
  }
  if (p.state === "wake")
    for (let i = 0; i < 12; i++)
      gem(
        brass,
        rng.range(-0.12, 0.12),
        hip + 0.51 + rng.range(-0.07, 0.15),
        -0.33,
        rng.range(0.012, 0.029),
        0.58,
        5 + (i % 3),
      );
  return complete(8, (ms, t) => {
    if (p.state === "wake")
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.92 + i / 3) % 1;
        ms[5 + i].makeTranslation(0.08 * Math.sin(t + i), u * 0.55, -u * 0.35);
      }
    const a = awake ? (p.state === "wake" ? 0.055 * Math.sin(15 * t) : 0.21 * Math.sin(t * 1.6)) : 0;
    ms[0].makeRotationY(a * 2);
    for (let i = 1; i < 5; i++) {
      const b = i % 2 ? a : -a,
        y = hip + (i < 3 ? 0.55 : 0.31);
      ms[i].makeRotationX(b).setPosition(0, y * (1 - Math.cos(b)), -y * Math.sin(b));
    }
  });
}
