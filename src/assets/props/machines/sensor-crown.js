import { choiceParam, seedParam, variantsOf, numberParam } from "../../kit/variation.js";
import { instrument, brass, dark, barrel } from "../../kit/study-instruments.js";
import { ring, cable } from "../../kit/complex-parts.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
const params = {
  seed: seedParam("Courbure et profondeur des boucles de câble."),
  model: choiceParam(
    "Forme",
    { active: "Mesure", off: "En veille" },
    "Six sondes de laiton sur quatre pieds. Les optiques convergent vers la Clef au centre de l’autel. E1-03.",
  ),
  target: numberParam("Hauteur de visée", 1.05, 0.75, 1.5, "Hauteur de la cible au centre de la couronne.", {
    step: 0.05,
    unit: "m",
  }),
};
export const meta = {
  id: "props/machines/sensor-crown",
  name: "Couronne de capteurs",
  nameEn: "Sensor crown",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Six sondes de laiton sur quatre pieds. Les optiques convergent vers la Clef au centre de l’autel. E1-03.",
  tags: [
    "couronne",
    "sondes",
    "capteurs",
    "clef",
    "lentilles",
    "crown",
    "sensor",
    "probe",
    "complexe",
    "étude",
    "intérieur",
    "ancient complex",
    "indoor",
    "procedural",
  ],
  biomes: ["interior"],
  units: "1 unité = 1 mètre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.95, height: 0.85 },
  animated: [],
  params,
  variants: variantsOf("model", params.model),
};
export function create(given = {}) {
  const { p, group, rng, add, box, finish } = instrument(meta, given);
  add(brass, ring({ radius: 0.73, thickness: 0.07, height: 0.066, y: 0.47, segments: 36 }), 0.17);
  for (const x of [-0.54, 0.54])
    for (const z of [-0.54, 0.54]) {
      box(brass, [0.071, 0.5, 0.071], [x, 0.25, z], 0.05);
      box(dark, [0.145, 0.07, 0.145], [x, 0.035, z]);
      box(dark, [0.105, 0.1, 0.105], [x, 0.45, z]);
    }
  const angle = Math.atan2(p.target - 0.61, 0.765);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      x = 0.765 * Math.sin(a),
      z = 0.765 * Math.cos(a);
    const point = (g) =>
      g
        .rotateX(-angle)
        .rotateY(a + Math.PI)
        .translate(x, 0.61, z);
    box(dark, [0.105, 0.1, 0.105], [x, 0.565, z], 0, 255, [0, a, 0]);
    add(
      brass,
      point(
        barrel([
          [0, -0.12],
          [0.063, -0.12],
          [0.063, 0.055],
          [0.082, 0.055],
          [0.082, 0.115],
          [0, 0.115],
        ]),
      ),
      0.2,
    );
    add(
      dark,
      point(
        barrel([
          [0.06, -0.075],
          [0.072, -0.075],
          [0.072, -0.03],
          [0.06, -0.03],
        ]),
      ),
      -0.25,
    );
    add(
      p.model === "active" ? "cyan" : dark,
      point(
        barrel([
          [0, 0.115],
          [0.056, 0.115],
          [0.041, 0.14],
          [0, 0.14],
        ]),
      ),
    );
    const end = a + 0.72;
    add(
      dark,
      cable(
        [
          [x * 1.1, 0.56, z * 1.1],
          [0.85 * Math.sin(a + 0.3), rng.range(0.12, 0.34), 0.85 * Math.cos(a + 0.3)],
          [0.77 * Math.sin(end), 0.49, 0.77 * Math.cos(end)],
        ],
        { segments: 10, radius: 0.024 },
      ),
      -0.22,
    );
  }
  finish();
  group.userData.targetHeight = p.target;
  return group;
}
