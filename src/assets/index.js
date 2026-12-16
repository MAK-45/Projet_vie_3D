// Registre des assets : la liste de tout ce qui est dessiné. Ajouter ici chaque nouvel asset.
// Chaque module exporte `meta` (fiche : id, catégorie, tags, paramètres...) et `create(params)`.

import * as boulder from "./nature/rocks/boulder.js";
import * as buriedRock from "./nature/rocks/buried-rock.js";
import * as dirtMound from "./nature/terrain/dirt-mound.js";
import * as mossPatch from "./nature/terrain/moss-patch.js";
import * as snowPatch from "./nature/terrain/snow-patch.js";
import * as birch from "./nature/trees/birch.js";
import * as oak from "./nature/trees/oak.js";
import * as linden from "./nature/trees/linden.js";

import * as flowerClump from "./nature/plants/flower-clump.js";
import * as grassTuft from "./nature/plants/grass-tuft.js";
import * as lawn from "./nature/terrain/lawn.js";
import * as meadowGround from "./nature/terrain/meadow-ground.js";
import * as sun from "./nature/sky/sun.js";
import * as moon from "./nature/sky/moon.js";
import * as cloud from "./nature/sky/cloud.js";
import * as star from "./nature/sky/star.js";
import * as couveuseBlob from "./creatures/spirits/couveuse-blob.js";
import * as heroine from "./creatures/humanoid/superhero-female.js";
import * as hero from "./creatures/humanoid/superhero-male.js";
import * as mannequin from "./creatures/humanoid/mannequin.js";
import * as magicMannequin from "./creatures/humanoid/magic-mannequin.js";
import * as rustDroid from "./creatures/humanoid/rust-droid.js";
import * as animLocomotionWalk from "./animations/locomotion/walk.js";
import * as animLocomotionWalkFormal from "./animations/locomotion/walk-formal.js";
import * as animLocomotionJog from "./animations/locomotion/jog.js";
import * as animLocomotionSprint from "./animations/locomotion/sprint.js";
import * as animLocomotionCrouchWalk from "./animations/locomotion/crouch-walk.js";
import * as animLocomotionJump from "./animations/locomotion/jump.js";
import * as animLocomotionRoll from "./animations/locomotion/roll.js";
import * as animLocomotionPush from "./animations/locomotion/push.js";
import * as animLocomotionSwim from "./animations/locomotion/swim.js";
import * as animIdleIdle from "./animations/idle/idle.js";
import * as animIdleTalk from "./animations/idle/talk.js";
import * as animIdleTorch from "./animations/idle/torch.js";
import * as animIdleCrouch from "./animations/idle/crouch.js";
import * as animIdleSit from "./animations/idle/sit.js";
import * as animIdleDrive from "./animations/idle/drive.js";
import * as animIdleSwimIdle from "./animations/idle/swim-idle.js";
import * as animIdleDance from "./animations/idle/dance.js";
import * as animActionsInteract from "./animations/actions/interact.js";
import * as animActionsPickUp from "./animations/actions/pick-up.js";
import * as animActionsRepair from "./animations/actions/repair.js";
import * as animActionsHit from "./animations/actions/hit.js";
import * as animActionsDeath from "./animations/actions/death.js";
import * as animCombatPunch from "./animations/combat/punch.js";
import * as animCombatSword from "./animations/combat/sword.js";
import * as animCombatPistol from "./animations/combat/pistol.js";
import * as animMagicSpell from "./animations/magic/spell.js";
import * as pyramidShip from "./vehicles/spacecraft/pyramid-ship.js";
import * as deltaCruiser from "./vehicles/spacecraft/delta-cruiser.js";
import * as starPortal from "./props/magic/star-portal.js";
import * as starPortalDial from "./props/magic/star-portal-dial.js";
import * as summerMeadow from "./worlds/islands/summer-meadow.js";
import * as glyphFloorSlab from "./buildings/structure/glyph-floor-slab.js";
import * as glyphWall from "./buildings/structure/glyph-wall.js";
import * as glyphColumn from "./buildings/structure/glyph-column.js";
import * as cofferedVault from "./buildings/structure/coffered-vault.js";
import * as complexDoor from "./buildings/structure/complex-door.js";
import * as filamentLamp from "./furniture/lighting/filament-lamp.js";
import * as filamentChandelier from "./furniture/lighting/filament-chandelier.js";
import * as copperPipe from "./props/machines/copper-pipe.js";
import * as wheelValve from "./props/machines/wheel-valve.js";
import * as braidedCable from "./props/machines/braided-cable.js";
import * as stoneBench from "./furniture/seating/stone-bench.js";
import * as equipmentLocker from "./furniture/storage/equipment-locker.js";
import * as leverDesk from "./props/machines/lever-desk.js";
import * as ventGrate from "./buildings/structure/vent-grate.js";
import * as glyphPlaque from "./props/decor/glyph-plaque.js";
import * as irisDoor from "./buildings/structure/iris-door.js";
import * as travelTrunk from "./furniture/storage/travel-trunk.js";
import * as bronzeRailing from "./buildings/structure/bronze-railing.js";
import * as handLamp from "./props/tools/hand-lamp.js";
import * as drawerArchive from "./furniture/storage/drawer-archive.js";
import * as dataCassette from "./props/books/data-cassette.js";
import * as rollingLadder from "./buildings/structure/rolling-ladder.js";
import * as stoneTable from "./furniture/tables/stone-table.js";
import * as workbench from "./furniture/tables/workbench.js";
import * as articulatedLamp from "./furniture/lighting/articulated-lamp.js";
import * as bronzeStool from "./furniture/seating/bronze-stool.js";
import * as armMagnifier from "./props/tools/arm-magnifier.js";
import * as anvil from "./props/tools/anvil.js";
import * as complexCart from "./props/machines/complex-cart.js";
import * as crankRecorder from "./props/machines/crank-recorder.js";
import * as projectionScreen from "./props/machines/projection-screen.js";
import * as opticalBench from "./props/machines/optical-bench.js";
import * as heavyCurtain from "./props/decor/heavy-curtain.js";
import * as wallPanel from "./buildings/structure/wall-panel.js";
import * as phasePrism from "./props/artifacts/phase-prism.js";
import * as strikeArm from "./props/machines/strike-arm.js";
import * as sandTable from "./props/machines/sand-table.js";
import * as honorRack from "./props/decor/honor-rack.js";
import * as resonantHammer from "./props/artifacts/resonant-hammer.js";
import * as scaffold from "./buildings/structure/scaffold.js";
import * as wakeHarness from "./props/machines/wake-harness.js";
import * as artisanAutomaton from "./props/artifacts/artisan-automaton.js";
import * as trialDais from "./buildings/structure/trial-dais.js";
import * as observationPod from "./props/machines/observation-pod.js";
import * as memoryTree from "./props/artifacts/memory-tree.js";
import * as coolingTank from "./props/machines/cooling-tank.js";
import * as wallGauge from "./props/machines/wall-gauge.js";
import * as insulatorColumn from "./props/machines/insulator-column.js";
import * as extractorFan from "./props/machines/extractor-fan.js";
import * as operatorChair from "./furniture/seating/operator-chair.js";
import * as energyPit from "./buildings/structure/energy-pit.js";
import * as theHeart from "./props/artifacts/the-heart.js";
import * as processionalPath from "./buildings/structure/processional-path.js";
import * as brazier from "./furniture/lighting/brazier.js";
import * as circularTiers from "./buildings/structure/circular-tiers.js";
import * as resonanceBell from "./props/machines/resonance-bell.js";
import * as oracle from "./props/artifacts/oracle.js";
import * as lockTriptych from "./props/machines/lock-triptych.js";
import * as mirrorBasin from "./buildings/structure/mirror-basin.js";
import * as zenithTelescope from "./props/machines/zenith-telescope.js";
import * as winch from "./props/machines/winch.js";
import * as domeOrrery from "./props/artifacts/dome-orrery.js";
import * as measuringFrame from "./props/machines/measuring-frame.js";
import * as controlCabin from "./buildings/structure/control-cabin.js";
import * as coordinateStele from "./props/artifacts/coordinate-stele.js";
import * as alignmentCircle from "./props/artifacts/alignment-circle.js";
import * as masterCassette from "./props/artifacts/master-cassette.js";
import * as keyDisc from "./props/artifacts/key-disc.js";
import * as torsionBalance from "./props/machines/torsion-balance.js";
import * as glassBell from "./props/machines/glass-bell.js";
import * as sensorCrown from "./props/machines/sensor-crown.js";
import * as testAltar from "./props/machines/test-altar.js";
import * as brassFloorRing from "./buildings/structure/brass-floor-ring.js";
import * as chalkBoard from "./props/decor/chalk-board.js";
import * as recordingConsole from "./props/machines/recording-console.js";
import * as arcProjector from "./props/machines/arc-projector.js";
import * as isolationCage from "./props/machines/isolation-cage.js";
import * as probeGantry from "./props/machines/probe-gantry.js";
import * as sensorTripod from "./props/machines/sensor-tripod.js";
import * as metalLathe from "./props/machines/metal-lathe.js";
import * as coilFurnace from "./props/machines/coil-furnace.js";
import * as displayCase from "./furniture/storage/display-case.js";
import * as toolRack from "./furniture/storage/tool-rack.js";
import * as artisanTools from "./props/tools/artisan-tools.js";
import * as partsShelf from "./furniture/storage/parts-shelf.js";
import * as cableReel from "./props/machines/cable-reel.js";
import * as oilDrum from "./props/machines/oil-drum.js";
import * as lightTable from "./furniture/tables/light-table.js";
import * as spiralStair from "./buildings/structure/spiral-stair.js";
import * as straightStair from "./buildings/structure/straight-stair.js";
import * as gratingWalkway from "./buildings/structure/grating-walkway.js";
import * as cardCatalogue from "./furniture/tables/card-catalogue.js";
import * as rivetedBeam from "./buildings/structure/riveted-beam.js";
import * as hoistGantry from "./props/machines/hoist-gantry.js";
import * as cableTray from "./props/machines/cable-tray.js";
import * as galleryBay from "./buildings/structure/gallery-bay.js";
import * as observationWindow from "./buildings/structure/observation-window.js";
import * as rotundaFloor from "./buildings/structure/rotunda-floor.js";
import * as vaultShell from "./buildings/structure/vault-shell.js";
import * as ancientComplex from "./worlds/interiors/ancient-complex.js";
import * as ancientComplexV2 from "./worlds/interiors/ancient-complex-v2.js";

export { taxonomy, biomes } from "./taxonomy.js";

/** @type {Array<{meta: object, create: (params?: object) => import("three").Group}>} */
export const assets = [birch, oak, linden, boulder, buriedRock, snowPatch, mossPatch, dirtMound, grassTuft, lawn, meadowGround, flowerClump, sun, moon, cloud, star, couveuseBlob, heroine, hero, mannequin, magicMannequin, rustDroid,
  animLocomotionWalk, animLocomotionWalkFormal, animLocomotionJog, animLocomotionSprint, animLocomotionCrouchWalk, animLocomotionJump, animLocomotionRoll, animLocomotionPush, animLocomotionSwim, animIdleIdle, animIdleTalk, animIdleTorch, animIdleCrouch, animIdleSit, animIdleDrive, animIdleSwimIdle, animIdleDance, animActionsInteract, animActionsPickUp, animActionsRepair, animActionsHit, animActionsDeath, animCombatPunch, animCombatSword, animCombatPistol, animMagicSpell,
  starPortal, starPortalDial,
  pyramidShip, deltaCruiser,
  glyphFloorSlab, glyphWall, glyphColumn, cofferedVault, complexDoor,
  filamentLamp, filamentChandelier, copperPipe, wheelValve, braidedCable,
  stoneBench, equipmentLocker, leverDesk, ventGrate, glyphPlaque,
  irisDoor, travelTrunk, bronzeRailing, handLamp,
  drawerArchive, dataCassette, rollingLadder, stoneTable, articulatedLamp,
  armMagnifier, bronzeStool, complexCart, crankRecorder, displayCase,
  spiralStair, straightStair, gratingWalkway, cardCatalogue,
  workbench, metalLathe, coilFurnace, anvil, toolRack,
  artisanTools, partsShelf, cableReel, oilDrum, lightTable,
  rivetedBeam, hoistGantry, cableTray,
  galleryBay, observationWindow, rotundaFloor, vaultShell,
  sensorTripod,
  probeGantry,
  isolationCage,
  arcProjector,
  recordingConsole,
  chalkBoard,
  brassFloorRing,
  testAltar,
  sensorCrown,
  glassBell,
  torsionBalance,
  keyDisc,
  opticalBench,
  heavyCurtain,
  wallPanel,
  phasePrism,
  strikeArm,
  sandTable,
  honorRack,
  resonantHammer,
  scaffold,
  wakeHarness,
  artisanAutomaton,
  trialDais,
  observationPod,
  memoryTree,
  coolingTank,
  wallGauge,
  insulatorColumn,
  extractorFan,
  operatorChair,
  energyPit,
  theHeart,
  processionalPath,
  brazier,
  circularTiers,
  resonanceBell,
  oracle,
  lockTriptych,
  mirrorBasin,
  zenithTelescope,
  winch,
  domeOrrery,
  measuringFrame,
  controlCabin,
  coordinateStele,
  alignmentCircle,
  masterCassette,
  projectionScreen,
  summerMeadow, ancientComplex, ancientComplexV2,
];

/** Retrouve un asset par son identifiant (`nature/trees/birch`). */
export function getAsset(id) {
  return assets.find((asset) => asset.meta.id === id);
}

/**
 * Cherche des assets par catégorie, sous-catégorie, biome ou mots (nom, description, tags).
 * @param {{category?: string, subcategory?: string, biome?: string, text?: string}} [query]
 */
export function findAssets({ category, subcategory, biome, text } = {}) {
  const words = (text ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  return assets.filter(({ meta }) => {
    if (category && meta.category !== category) return false;
    if (subcategory && meta.subcategory !== subcategory) return false;
    if (biome && !meta.biomes?.includes(biome)) return false;
    const haystack = [meta.id, meta.name, meta.nameEn, meta.description, ...meta.tags].join(" ").toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}
