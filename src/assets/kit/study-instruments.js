// Pièces communes aux instruments des salles d'étude. Chaque lot de métal garde
// un seul maillage, même si certaines pièces se déplacent indépendamment.
import * as THREE from "three";
import { sharedUniforms } from "../../engine/toon-material.js";
import { buildBlock, buildLathe } from "./geometry.js";
import { beam, cable, createRigidParts, glowMaterial, mergeParts, metalMaterial, withTone } from "./complex-parts.js";
import { METALS } from "./palettes.js";
import { resolveParams } from "./params.js";
import { createRng } from "./rng.js";

export function instrument(meta, given) {
  const p = resolveParams(meta.params, given);
  const rng = createRng(p.seed * 7919 + 137);
  const group = new THREE.Group();
  group.userData.asset = { id: meta.id, params: p };
  const batches = new Map();
  function add(material, geometry, tone = 0, part = 255) {
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push([withTone(geometry, tone), part]);
  }
  function box(material, size, at, tone, part, rotation) {
    add(material, buildBlock(size, at, rotation), tone, part);
  }
  function finish(count = 0) {
    const rigs = [];
    let id = 26;
    for (const [key, entries] of batches) {
      entries.sort((a, b) => b[1] - a[1]);
      const { geometry, partOf } = mergeParts(entries);
      const luminous = !METALS[key];
      const material = luminous ? glowMaterial(key, { id }) : metalMaterial(METALS[key], { id, tone: true });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = key;
      mesh.castShadow = mesh.receiveShadow = !luminous;
      group.add(mesh);
      if (entries.at(-1)[1] !== 255) rigs.push(createRigidParts(geometry, partOf, count));
      id++;
    }
    return (pose) => {
      for (const rig of rigs) {
        pose(rig.matrices);
        rig.apply();
      }
    };
  }
  return { p, rng, group, add, box, finish };
}

export function animate(group, update) {
  const base = group.updateMatrixWorld.bind(group);
  let frame = -1;
  group.updateMatrixWorld = (force) => {
    const next = Math.floor(sharedUniforms.uTime.value * 12);
    if (frame !== next) update(next / 12);
    frame = next;
    base(force);
  };
}

export function barrel(profile, at = [0, 0, 0]) {
  return buildLathe(profile, { axis: "z", facets: true, segments: 10 }).translate(...at);
}

export const brass = "patinatedBronze",
  dark = "blackenedBrass";
export function tripod({ rng, box, add }, height, heavy = false) {
  const phase = rng.range(-0.85, 0.85);
  const joint = Math.min(height * 0.76, 1.28);
  box(brass, [0.075, height - joint + 0.2, 0.075], [0, (height + joint) / 2 - 0.1, 0], 0.22);
  for (const y of [joint, height - 0.09]) box(dark, [0.17, 0.1, 0.17], [0, y, 0]);
  for (let i = 0; i < 3; i++) {
    const a = phase + (2 * Math.PI * i) / 3;
    const r = heavy ? 0.69 : rng.range(0.39, 0.5);
    const x = r * Math.sin(a),
      z = r * Math.cos(a);
    const w = heavy ? 0.24 : 0.13;
    box(dark, [w, w / 2, w], [x, w / 4, z], -0.28);
    add(brass, beam([x, 0.04, z], [0, joint, 0], 0.065), 0.12);
    add(dark, beam([x * 0.74, joint * 0.26 + 0.03, z * 0.74], [0, joint - 0.18, 0], 0.035));
    box(brass, [0.093, 0.11, 0.093], [x * 0.74, joint * 0.26 + 0.03, z * 0.74], 0.28);
  }
}

// Le pivot est au pied du bras, la lentille regarde vers +z.
export function probe({ add, rng }, part) {
  add(brass, beam([0, 0, 0], [0, 0.12, 0.32], 0.06), 0.18, part);
  add(brass, beam([0, 0.12, 0.32], [0, 0, 0.56], 0.06), 0, part);
  add(
    dark,
    barrel([
      [0, -0.05],
      [0.065, -0.05],
      [0.065, 0.05],
      [0, 0.05],
    ])
      .rotateY(Math.PI / 2)
      .translate(0, 0.12, 0.32),
    0,
    part,
  );
  add(
    brass,
    barrel([
      [0, 0.43],
      [0.085, 0.43],
      [0.085, 0.49],
      [0.067, 0.49],
      [0.067, 0.62],
      [0.09, 0.62],
      [0.09, 0.68],
      [0, 0.68],
    ]),
    0.15,
    part,
  );
  add(
    "cyan",
    barrel([
      [0, 0.68],
      [0.075, 0.68],
      [0.06, 0.72],
      [0, 0.71],
    ]),
    0,
    part,
  );
  add(
    dark,
    cable(
      [
        [0, 0, 0.44],
        [0, -rng.range(0.16, 0.36), 0.22],
        [0, 0, 0],
      ],
      { radius: 0.023, segments: 9 },
    ),
    -0.2,
    part,
  );
}
