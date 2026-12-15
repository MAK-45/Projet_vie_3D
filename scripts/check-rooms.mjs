import "./catalog-lib.mjs";
import { Walker } from "../src/explorer/walker.js";
import assert from "node:assert/strict";
import { createAncientComplex } from "../src/worlds/ancient-complex.js";
import { wings } from "../src/worlds/ancient-complex-wings.js";
import { tick } from "../src/engine/toon-material.js";

// Aller-retour depuis le seuil intérieur jusqu'à l'axe du hall, sans téléportation intermédiaire.
const world = createAncientComplex({ state: "awake", diorama: true });
try {
  const p = world.spawn.clone();
  let time = 0;
  const walkers = ["mannequin", "blob"].map((kind) => new Walker(kind));
  await Promise.all(walkers.map((w) => w.body.userData.ready));
  for (const [id, x, z, a, len] of [
    ["key", 17, -30, Math.PI / 2, 4],
    ["cassette", 17, -42, Math.PI / 2, 4],
    ...wings.map(({ id, side, ray, z }) => {
      const a = ray ? Math.PI + (ray * Math.PI) / 3 : (side * Math.PI) / 2,
        len = ray ? 20.5 : 4.1;
      return [id, 21 - len * Math.sin(a), ray ? -75 - len * Math.cos(a) : z, a, len];
    }),
  ]) {
    for (const radius of [0.3, 0.45]) {
      world.setThirdPerson(radius === 0.45);
      p.set(x, 0, z);
      world.collide(p, radius);
      for (let f = 0; f < 45; f++) world.update({ target: p, dt: 1 / 30 });
      for (const dir of [1, -1])
        for (let i = 0; i < Math.round(len * 20); i++) {
          const X = p.x + 0.05 * dir * Math.sin(a),
            Z = p.z + 0.05 * dir * Math.cos(a);
          p.set(X, p.y, Z);
          tick((time += 1 / 30));
          world.update({ target: p, dt: 1 / 30 });
          world.collide(p, radius, p.y);
          if (Math.hypot(X - p.x, Z - p.z) > 0.001) {
            for (let f = 0; f < 45; f++) world.update({ target: p, dt: 1 / 30 });
            p.set(X, p.y, Z);
            world.collide(p, radius, p.y);
          }
          assert(Math.hypot(X - p.x, Z - p.z) < 0.001, id + " bloquée à " + [X, Z, radius]);
          p.y = world.heightAt(p.x, p.z, p.y);
        }
    }
    for (const walker of walkers) {
      walker.placeAt(world, x, z);
      for (const to of [len, 0]) {
        let distance = Infinity;
        for (let i = 0; i < 1000; i++) {
          const dx = x + to * Math.sin(a) - walker.position.x,
            dz = z + to * Math.cos(a) - walker.position.z;
          distance = Math.hypot(dx, dz);
          if (distance < 0.09) break;
          const amount = 1 / Math.max(0.7, distance);
          tick((time += 1 / 30));
          world.update({ target: walker.position, dt: 1 / 30 });
          walker.update(1 / 30, dx * amount, dz * amount, false, world);
        }
        assert(distance < 0.09, walker.kind + " bloqué dans " + id + " à " + distance + " m");
      }
    }
    console.log(id, "passage vérifié avec mannequin et blob");
  }
  for (const walker of walkers) walker.dispose();
  const story = world.story;
  assert.equal(story.keys.size, 3);
  assert.equal(story.inserted.size, 3);
  assert.equal(story.opened, true);
  assert.equal(story.insert(2), false);
  assert.equal(world.heightAt(21, -116, 0.85), 0.9);
  assert(Math.abs(world.heightAt(21, -112.8, 0.44) - 0.45) < 0.01);
  // L’anneau d’origine repose sur le socle de la nef et suit la même horloge que le passage.
  function vortexRadius() {
    world.group.updateMatrixWorld(true);
    const portal = world.group.getObjectByName("Porte des étoiles");
    assert.equal(portal.userData.asset.id, "props/magic/star-portal");
    assert.equal(portal.userData.walkway, 0.9);
    const pos = portal.getObjectByName("energy").geometry.attributes.position;
    return Math.hypot(pos.getX(pos.count - 1), pos.getY(pos.count - 1));
  }
  assert(Math.abs(vortexRadius() - 2.38) < 0.001);
  story.align(time + 1);
  assert.equal(vortexRadius(), 0);
  assert.equal(story.opened, false);
  tick(time += 11);
  assert.equal(story.opened, true);
  assert(Math.abs(vortexRadius() - 2.38) < 0.001);
  // Traversée de la rampe et du seuil une fois le vortex ouvert.
  for (const radius of [0.3, 0.45]) {
    p.set(21, 0, -109);
    world.collide(p, radius);
    for (let i = 1; i <= 180; i++) {
      const z = -109 - i * 0.05;
      p.z = z;
      world.collide(p, radius, p.y);
      p.y = world.heightAt(p.x, p.z, p.y);
      assert(Math.abs(p.z - z) < 0.001, "Rampe bloquée à " + z);
    }
    assert.equal(p.y, 0.9);
  }
  // Hauteurs et dégagements aux deux escaliers droits et aux paliers.
  function loadRoom(label) {
    const { id, ray, side, z, depth } = wings.find((w) => w.label === label);
    const angle = ray ? Math.PI + (ray * Math.PI) / 3 : (side * Math.PI) / 2;
    const r = (ray ? 19 : 2.6) + depth / 2;
    const pos = p.clone().set(21 - Math.sin(angle) * r, 0, ray ? -75 - Math.cos(angle) * r : z);
    world.update({ target: pos, dt: 0 });
    assert.equal(world.room, id);
    world.group.updateMatrixWorld(true);
    return world.group.getObjectByName(label);
  }
  for (const room of ["L’Éveil", "La Porte des Étoiles"]) {
    const root = loadRoom(room);
    const stair = root.children[0].children.find((o) => o.userData.stair && o.userData.stair.height > 2);
    const { height, foot, top } = stair.userData.stair;
    for (const radius of [0.3, 0.45]) {
      const pos = stair.localToWorld(foot.clone());
      world.collide(pos, radius);
      for (let v = foot.z; v >= top.z; v -= 0.04) {
        const expected = stair.localToWorld(foot.clone().setZ(v));
        pos.x = expected.x;
        pos.z = expected.z;
        world.collide(pos, radius, pos.y);
        assert(
          Math.hypot(pos.x - expected.x, pos.z - expected.z) < 0.001,
          room + " escalier bloqué " + [v, pos.y, radius],
        );
        pos.y = world.heightAt(pos.x, pos.z, pos.y);
      }
      assert.equal(pos.y, height);
    }
  }
  loadRoom("La Porte des Étoiles");
  assert(Math.abs(vortexRadius() - 2.38) < 0.001);
  const heart = loadRoom("Le Cœur");
  for (const radius of [0.3, 0.45]) {
    const pos = heart.localToWorld(p.clone().set(0, 0, -5.62));
    world.collide(pos, radius);
    for (let i = 0; i < 45; i++) world.update({ target: pos, dt: 1 / 30 });
    for (let i = 0; i < 140; i++) {
      const expected = heart.localToWorld(p.clone().set(0, 0, -5.62 - 0.04 * i));
      world.update({ target: pos, dt: 1 / 30 });
      pos.x = expected.x;
      pos.z = expected.z;
      world.collide(pos, radius, pos.y);
      assert(Math.hypot(pos.x - expected.x, pos.z - expected.z) < 0.001, "Escalier de service " + [i, radius, pos.y]);
      pos.y = world.heightAt(pos.x, pos.z, pos.y);
    }
    assert.equal(pos.y, 2);
  }
  for (const room of ["L’Arbre de Mémoire", "Le Cœur"]) {
    const root = loadRoom(room);
    const stair = root.children[0].children.find((o) => o.userData.stair && o.userData.stair.height > 2);
    const { treads, height } = stair.userData.stair;
    for (const radius of [0.3, 0.45]) {
      const pos = p.clone();
      function go(a, r) {
        const v = stair.localToWorld(p.clone().set(Math.sin(a) * r, 0, Math.cos(a) * r));
        pos.x = v.x;
        pos.z = v.z;
        world.collide(pos, radius, pos.y);
        assert(Math.hypot(pos.x - v.x, pos.z - v.z) < 0.001, room + " vis bloquée " + [a, r, pos.y, radius]);
        pos.y = world.heightAt(pos.x, pos.z, pos.y);
      }
      pos.y = 0;
      for (let a = treads[0].a0 - 0.28; a < 0; a += 0.035) go(a, 0.71);
      for (let r = 0.71; r <= 1.49; r += 0.04) go(0, r);
      assert.equal(pos.y, height);
    }
  }
} finally {
  world.dispose();
}
