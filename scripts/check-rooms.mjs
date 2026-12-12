import assert from "node:assert/strict";
import { createAncientComplex } from "../src/worlds/ancient-complex.js";

// Passage aller-retour sans correction de position, même avec le grand gabarit.
for (const room of ["key", "cassette"]) {
  const world = createAncientComplex({ room, diorama: true, state: "awake" });
  try {
    const p = world.spawn.clone();
    for (const r of [0.3, 0.45]) {
      for (const sign of [1, -1])
        for (let i = 0; i < 80; i++) {
          const x = p.x + sign * 0.05;
          p.x = x;
          world.update({ target: p, dt: 1 / 30 });
          world.collide(p, r, 0);
          assert(Math.abs(x - p.x) < 0.001 && p.z === world.spawn.z, room + " bloquée à " + x + " → " + p.x);
        }
    }
    world.setThirdPerson(true);
    world.update({ target: p, dt: 0.1 });
    console.log(room, "passage vérifié");
  } finally {
    world.dispose();
  }
}
