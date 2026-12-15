import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/machines/lock-triptych",
  "Triptyque des Verrous",
  "Lock triptych",
  0.7,
  1.14,
  "Pupitre à douze voyants en cascade et empreinte de la clef correspondante.",
  { 1: "Clef", 2: "Cassette", 3: "Prisme" },
  "lock",
  ["glow"],
);
export function create(given = {}) {
  const { p, group, box, complete, rod, drum, wear, brass } = workshop(meta, given);
  box("stone", [0.42, 0.89, 0.41], [0, 0.445, 0]);
  box(brass, [0.7, 0.16, 0.59], [0, 0.94, 0], 0.14);
  if (p.lock === "2") box("stone", [0.31, 0.03, 0.15], [0, 1.024, 0], -0.5);
  else drum("stone", p.lock === "1" ? 0.145 : 0.074, 0.03, 1.01, -0.55, 255, p.lock === "1" ? 20 : 6);
  for (let i = 0; i < 12; i++) box("cyan", [0.034, 0.022, 0.045], [(i - 5.5) * 0.05, 1.028, 0.229], 0, i);
  rod(brass, [0, 0.76, -0.18], [0, 0.07, -0.63 * wear], 0.088 * wear);
  for (let i = 0; i < 8; i++) box("cyan", [0.05, 0.05, 0.05], [0, 0.76 - i * 0.09, -0.19 - i * 0.062], 0, 12 + i);
  let start = given.wait ? Infinity : 0;
  group.userData.insert = (n, t = 0) => {
    if (String(n) === p.lock) start = t;
  };
  return complete(20, (ms, t) => {
    for (let i = 0; i < 12; i++) ms[i].makeTranslation(0, t - start > i * 0.09 ? 0 : -0.06, 0);
    for (let i = 0; i < 8; i++)
      ms[i + 12].makeTranslation(0, 0, Math.abs(t - start - 1 - i * 0.05) < 0.12 ? -0.044 : 0);
  });
}
