import "./catalog-lib.mjs";
import { Walker } from "../src/explorer/walker.js";
import { createAncientComplex } from "../src/worlds/ancient-complex.js";
import { tick } from "../src/engine/toon-material.js";
import assert from "node:assert/strict";
import { wings } from "../src/worlds/ancient-complex-wings.js";

// Rejouer la balade complète avec les mêmes distances et pauses que l'explorateur.
const w = createAncientComplex({ room: "gate", size: "oracle" });
const visited = new Set([w.room]);
assert.equal(w.room, "sas");
assert.equal(w.story.keys.size, 0);
const first = w.group.getObjectByName("sas");
let disposed = false;
first.getObjectByProperty("isMesh", true).geometry.addEventListener("dispose", () => {
  disposed = true;
});
for (const third of [false, true]) {
  w.setThirdPerson(third);
  w.collide(w.spawn.clone().set(0, 0, -1), 0.35, undefined, true);
  assert.equal(w.room, "sas");
  assert.equal(disposed, false);
}
try {
  const walker = new Walker("mannequin");
  await walker.body.userData.ready;
  const p = walker.position;
  walker.placeAt(w, w.spawn.x, w.spawn.z);
  let t = 0;
  for (let n = 0; n < 350; n++) {
    const q = w.strollTarget();
    let pause = 0,
      stuck = 0;
    for (let j = 0; j < 1200; j++) {
      const dx = q.x - p.x,
        dz = q.z - p.z,
        dist = Math.hypot(dx, dz);
      if (pause > 0) {
        if (--pause === 0) break;
      } else if (dist < (q.reach ?? (q.pass ? 0.6 : 1.5)) || stuck > 45) {
        assert(stuck <= 45, "Blocage dans " + w.room);
        if (q.pass) break;
        pause = 75;
      }
      const scale = pause ? 0 : 0.62 / dist;
      const before = w.room;
      tick((t += 1 / 30));
      walker.update(1 / 30, dx * scale, dz * scale, false, w);
      w.update({ dt: 1 / 30, target: p });
      if (before !== w.room) {
        if (w.room === "archives" && before === "sas") assert(!disposed);
        if (w.room === "atelier") assert(disposed);
        assert.equal(w.group.children.filter((o) => o.isGroup).length, 2);
        assert(w.group.getObjectByName(w.room));
        visited.add(w.room);
        w.setThirdPerson(visited.size % 2 === 0);
      }
      if (!pause) stuck = walker.speed < 0.3 ? stuck + 1 : 0;
    }
    if (n > 5 && w.room === "sas" && q.z === 4.2) break;
  }
  assert.equal(w.room, "sas");
  assert.equal(w.sequence.phase, "done");
  assert(w.story.opened);
  for (const id of [
    "archives",
    "atelier",
    "corridor",
    "gallery",
    "rotunda",
    "key",
    "cassette",
    ...wings.map((e) => e.id),
    ...wings.filter((e) => e.ray).map((e) => "link-" + e.id),
  ])
    assert(visited.has(id), id);
  for (const z of [8, 4]) {
    walker.placeAt(w, 0, z);
    assert.equal(w.room, z === 8 ? "vestibule" : "sas");
    assert.equal(w.story.keys.size, 3);
  }
  walker.dispose();
  console.log("Visite complète, retour au Sas, vestibule et libération des décors vérifiés.");
} finally {
  w.dispose();
}
