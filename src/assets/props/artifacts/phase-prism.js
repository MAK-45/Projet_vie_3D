import { animate } from "../../kit/study-instruments.js";
import { sharedUniforms } from "../../../engine/toon-material.js";
import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/artifacts/phase-prism",
  "Prisme de Phase",
  "Phase prism",
  0.08,
  0.39,
  "Quartz hexagonal à nervures d’argent, faille oblique et anneau de suspension.",
  { lit: "Éclairé", cold: "Rémanent" },
  "state",
  ["glow"],
);
export function create(given = {}) {
  const { p, rng, box, complete, radial, rod, drum, hoop, gem } = workshop(meta, given);
  drum("silver", 0.06, 0.35, 0, 0.37, 255, 6);
  for (const y of [0, 0.322]) drum("silver", 0.066, 0.028, y, -0.19, 255, 6);
  radial(6, (a, x, z) => box("silver", [0.006, 0.3, 0.006], [x * 0.06, 0.175, z * 0.06], -0.24));
  hoop("silver", 0.024, 0.006, 0.009, 0.367, 0.2, 255, 10, Math.PI / 2);
  rod(p.state === "lit" ? "cyan" : "silver", [-0.043, 0.15, 0.043], [0.045, 0.19, 0.044], 0.007);
  for (let i = 0; i < 3; i++) gem("cyan", rng.range(-0.02, 0.02), rng.range(0.07, 0.29), 0.056, 0.005);
  const prism = complete(),
    glint = prism.getObjectByName("cyan");
  const start = sharedUniforms.uTime.value;
  if (p.state === "cold")
    animate(prism, (t) => {
      const k = Math.max(0.08, 1 - (t - start) / 60);
      for (const color of glint.material.uniforms.uRamp.value) color.set(0.38 * k, 0.91 * k, k);
    });
  return prism;
}
