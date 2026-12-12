import { instrument, brass } from "./study-instruments.js";
import { beam, cable } from "./complex-parts.js";
import { createToonMaterial } from "../../engine/toon-material.js";

// Marques d'inventaire et fils de mesure, sur le bord opposé au lecteur.
export function relic(meta, given, number) {
  const kit = instrument(meta, given);
  const { add, box, p, group, finish } = kit;
  const disc = number === 1;
  if (p.model === "study") {
    const edge = disc ? 0.13 : 0.07;
    for (let i = 0; i < 2 * number; i++) {
      const x = (i - number + 0.5) * 0.045;
      box(brass, [0.014, 0.042, 0.022], [x, 0.022, edge], 0.1);
      add(
        brass,
        cable(
          [
            [x, 0.03, edge],
            [x, 0.044, edge + 0.025],
            [x * 1.4, 0.009, edge + 0.055],
            [x * 1.6, 0.005, edge + 0.08],
          ],
          { radius: 0.003, segments: 4 },
        ),
        -0.55,
      );
    }
    const x = disc ? -0.086 : -0.12;
    add(brass, beam([x, 0.02, edge - 0.025], [x, 0.007, edge + 0.04], 0.004), -0.25);
    box(brass, [0.047, 0.008, 0.038], [x, 0.006, edge + 0.05], 0.18);
    for (let i = 0; i < number; i++) box(brass, [0.005, 0.003, 0.022], [x + i * 0.012 - 0.006, 0.011, edge + 0.05], -0.6);
  }
  function assemble() {
    const apply = finish(1);
    const body = group.getObjectByName(brass);
    body.material.dispose();
    body.material = createToonMaterial({
      ramp: disc
        ? ["#543620", "#af7134", "#edb94e", "#efe1b4", "#fff7db"]
        : ["#11121f", "#252840", "#526078", "#b6c3ce", "#f3f5ff"],
      steps: [0.24, 0.47, 0.68, 0.88],
      tone: true,
      outline: false,
      id: 34,
    });
    return apply;
  }
  return { ...kit, assemble };
}
