import "./catalog-lib.mjs";
import assert from "node:assert/strict";
import { Walker } from "../src/explorer/walker.js";
import { createComplexV2 } from "../src/worlds/ancient-complex-v2.js";
import { tick } from "../src/engine/toon-material.js";

for (const character of ["mannequin", "blob"]) {
  const world = createComplexV2();
  const walker = new Walker(character);
  const p = walker.position;
  try {
    await walker.body.userData.ready;
    walker.placeAt(world, world.spawn.x, world.spawn.z);
    assert.equal(world.room, "machines");
    const visited = new Set([world.room]);
    let time = 0, sill = false;
    for (let n = 0; n < 60; n++) {
      const q = world.strollTarget();
      for (let j = 0; j < 3000; j++) {
        const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
        if (d < q.reach) break;
        assert(j < 2999, character + " bloqué dans " + world.room + " en " + p.toArray() + " vers " + JSON.stringify(q));
        tick(time += 1 / 30);
        walker.update(1 / 30, 0.62 * dx / d, 0.62 * dz / d, false, world);
        world.update({ dt: 1 / 30, target: p });
        if (Math.abs(p.x - 27) < 0.3 && Math.abs(p.z + 46) < 0.5 && world.heightAt(p.x, p.z) === 0.2) sill = true;
        visited.add(world.room);
        assert(world.group.children.filter(o => o.isGroup).length <= 2);
        world.setThirdPerson(character === "blob");
      }
      if (visited.has("gate") && world.room === "machines") break;
    }
    assert(sill);
    assert.equal(world.room, "machines");
    for (const id of ["archives", "atelier", "gallery", "rotunda", "key", "cassette", "prism", "hammer", "wake", "tree", "heart", "oracle", "orrery", "gate"])
      assert(visited.has(id), id);
    assert.equal(world.story.keys.size, 3);
    assert(world.story.opened);
    console.log(character, visited.size, "zones, seuil de l’iris, Oracle et retour aux machines vérifiés.");
  } finally {
    walker.dispose();
    world.dispose();
  }
}
