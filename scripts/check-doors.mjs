import "./catalog-lib.mjs";
import assert from "node:assert/strict";
import { createAncientComplex } from "../src/worlds/ancient-complex.js";
import { GLOWS } from "../src/assets/kit/palettes.js";
import { rgb } from "../src/engine/toon-material.js";
import * as asset from "../src/assets/buildings/structure/complex-door.js";

// Les panneaux ne pivotent pas. Une fermeture complète retrouve les sommets initiaux.
for (const model of ["standard", "double", "link", "study", "emergency"]) {
  const object = asset.create({ model });
  const gate = object.userData.door;
  // La même rampe que les bandeaux du mur, sur les cinq modèles et dans chaque état.
  for (const [glyphs, level] of [["lit", 2], ["dim", 1], ["off", 0]]) {
    const sample = asset.create({ model, glyphs });
    const ramp = sample.getObjectByName("glow").material.uniforms.uRamp.value;
    assert(ramp.every((color) => color.equals(rgb(GLOWS.amber.ramp[level]))));
    asset.dispose(sample);
  }
  const pos = object.getObjectByName("leaves").geometry.attributes.position;
  const start = pos.array.slice();
  gate.setOpen(0.2);
  assert(gate.blocking);
  assert.notDeepEqual(pos.array, start);
  gate.setOpen(1);
  assert(!gate.blocking);
  for (let i = 0; i < pos.count; i++) {
    assert.equal(pos.getZ(i), start[i * 3 + 2]);
    if (pos.getY(i) > 0.05 && pos.getY(i) < gate.opening.height - 0.01)
      assert(Math.abs(pos.getX(i)) > gate.opening.width / 2 - 0.001);
  }
  gate.setOpen(0);
  assert.deepEqual(pos.array, start);
  asset.dispose(object);
}
for (const third of [false, true]) {
  const world = createAncientComplex({ state: "awake" });
  world.setThirdPerson(third);
  try {
    const rooms = () =>
      world.group.children
        .filter((o) => o.isGroup)
        .map((o) => o.name)
        .sort();
    function checkView(mode) {
      for (const room of world.group.children.filter((o) => o.isGroup))
        assert.equal(room.visible, mode || room.name === world.room, room.name);
    }
    function stand(x, z, frames) {
      const target = world.spawn.clone().set(x, 0, z);
      for (let i = 0; i < frames; i++) {
        world.update({ target, dt: 1 / 30 });
        checkView(third);
      }
    }
    const sas = world.group.getObjectByName("sas");
    const north = sas.getObjectByName("Porte du Complexe").userData.door;
    stand(0, 1.8, 5);
    assert(north.blocking && north.openness > 0);
    assert.deepEqual(rooms(), ["archives", "sas"]);
    const archives = world.group.getObjectByName("archives");
    stand(0, 1.8, 40);
    assert(!north.blocking);
    stand(0, -0.8, 10);
    assert.equal(world.room, "archives");
    world.setThirdPerson(!third);
    checkView(!third);
    world.setThirdPerson(third);
    checkView(third);
    stand(0, 0.8, 10);
    assert.equal(world.room, "sas");
    stand(0, -0.8, 10);
    assert.equal(archives, world.group.getObjectByName("archives"));
    stand(0, -3.3, 12);
    assert.deepEqual(rooms(), ["archives", "sas"]);
    stand(0, -3.3, 24);
    assert.equal(north.openness, 0);
    assert.equal(sas.parent, null);
    assert.deepEqual(rooms(), ["archives"]);
    // Précharger la Clef doit laisser l'inventaire intact jusqu'au franchissement.
    stand(19.8, -30, 45);
    assert.deepEqual(rooms(), ["gallery", "key"]);
    assert.equal(world.story.keys.size, 0);
    stand(21, -26, 45);
    assert.deepEqual(rooms(), ["gallery"]);
    assert.equal(world.story.keys.size, 0);
  } finally {
    world.dispose();
  }
}
console.log("Coulissement, fermeture, demi-tours et chargement anticipé vérifiés dans les deux vues.");
