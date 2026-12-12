// Contrôle les poses pilotées et les animations du kit d'étude sans navigateur.
import assert from "node:assert/strict";
import { getAsset } from "../src/assets/index.js";

function test(id, params, exercise) {
  const asset = getAsset("props/machines/" + id);
  asset.tick(0);
  const group = asset.create(params);
  const snapshot = (time = 0) => {
    asset.tick(time);
    group.updateMatrixWorld(true);
    return group.children.map(({ geometry }) => {
      const positions = geometry.attributes.position.array;
      assert(positions.every(Number.isFinite));
      return positions.slice();
    });
  };
  try {
    assert(group.children.length <= 3);
    exercise(group.userData, snapshot, group);
  } finally {
    asset.dispose(group);
  }
}

test("sensor-tripod", {}, ({ sensor }, snapshot) => {
  const start = snapshot();
  sensor.aim(1, 0);
  assert.notDeepEqual(snapshot(), start);
});
test("probe-gantry", {}, ({ gantry }, snapshot) => {
  gantry.setPosition(0);
  const left = snapshot();
  gantry.setPosition(1);
  assert.notDeepEqual(snapshot(), left);
  assert.deepEqual(snapshot(1), snapshot(2));
});
test("isolation-cage", { door: "cycle" }, ({ door }, snapshot) => {
  const start = snapshot();
  assert.notDeepEqual(start, snapshot(1));
  door.setOpen(0);
  assert.deepEqual(start, snapshot(2));
});
test("arc-projector", {}, ({ projector }, snapshot, group) => {
  const start = snapshot();
  projector.aim(0.5, 0.1);
  assert.notDeepEqual(snapshot(), start);
  projector.setBeam("off");
  assert.equal(group.children.filter((mesh) => mesh.visible).length, 2);
});
for (const model of ["record", "observation", "telemetry", "control"]) {
  test("recording-console", { model }, ({ console }, snapshot) => {
    const start = snapshot();
    const next = snapshot(0.25);
    assert.notDeepEqual(start, next);
    console.setRunning(false);
    assert.deepEqual(next, snapshot(1));
  });
}
console.log("Kit d’étude : poses, animation et arrêt vérifiés.");
