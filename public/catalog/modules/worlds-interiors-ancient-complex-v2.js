// Projet Vie 3D — Le Complexe V2 · Les Machines (worlds/interiors/ancient-complex-v2), version 2
// Module autonome : seule dépendance, three@0.186.0 (import "three" et, pour les assets importés, "three/addons/...").
// Exports : meta, create(params) → THREE.Group, tick(secondes), setWind(force), dispose(objet).
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/worlds/ancient-complex-v2.js
import * as THREE75 from "three";

// src/assets/props/machines/arc-projector.js
var arc_projector_exports = {};
__export(arc_projector_exports, {
  create: () => create,
  dispose: () => disposeObject,
  meta: () => meta,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE5 from "three";

// src/engine/toon-material.js
import * as THREE from "three";
var GLOW_LIGHT_COUNT = 12;
var sharedUniforms = {
  uTime: { value: 0 },
  uWindDir: { value: new THREE.Vector2(0.92, 0.38) },
  uWindStrength: { value: 1 },
  // Lumières de halo (créatures qui brillent, lanternes...) : xyz position dans le monde, w portée (m) ; couleur
  // rgb + force. Elles ne comptent que dans le noir (`uDarkness`).
  uGlowLights: { value: Array.from({ length: GLOW_LIGHT_COUNT }, () => new THREE.Vector4(0, 0, 0, 0)) },
  // w = 0 : place libre
  uGlowColors: { value: Array.from({ length: GLOW_LIGHT_COUNT }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uDarkness: { value: 0 },
  // Monde courbé : xy centre (x, z du monde, la caméra), z courbure (1 / 2R), w distance où la courbure commence (m).
  uCurve: { value: new THREE.Vector4(0, 0, 0, 0) },
  // 1 : le décor est vu de côté (caméra à la 3e personne), voir setSideView.
  uSideView: { value: 0 },
  // Vue en coupe (intérieurs, voir setCutaway) : xy position du promeneur (x, z), zw direction horizontale vers la
  // caméra ; options : x 1 = active, y marge (m).
  uCutAway: { value: new THREE.Vector4(0, 0, 0, 1) },
  uCutOptions: { value: new THREE.Vector2(0, 0.3) }
};
function enableCutaway(material, rule, height) {
  material.defines.CUTAWAY = "";
  material.uniforms.uCut = { value: new THREE.Vector2({ wall: 1, view: 2, corner: 3 }[rule] ?? 1, height) };
  material.needsUpdate = true;
  const depth = material.userData.depthMaterial;
  if (depth) {
    depth.defines.CUTAWAY = "";
    depth.uniforms.uCut = material.uniforms.uCut;
    depth.needsUpdate = true;
  } else {
    material.userData.depthMaterial = new THREE.ShaderMaterial({
      name: "ToonCutDepth",
      defines: { CUTAWAY: "", DEPTH_ONLY: "" },
      side: material.side,
      uniforms: { ...sharedUniforms, uSway: material.uniforms.uSway, uTwinkle: material.uniforms.uTwinkle, uCut: material.uniforms.uCut },
      vertexShader: VERTEX,
      fragmentShader: DEPTH_FRAGMENT
    });
  }
  return material;
}
function enableReveal(material, uniform, off) {
  material.defines.REVEAL = "";
  material.uniforms.uReveal = uniform;
  material.uniforms.uRevealOff = { value: rgb(off) };
  material.needsUpdate = true;
  return material;
}
var glowSlots = Array.from({ length: GLOW_LIGHT_COUNT }, () => false);
function createGlowLight() {
  const slot = glowSlots.indexOf(false);
  if (slot < 0) return { set() {
  }, release() {
  } };
  glowSlots[slot] = true;
  const light = sharedUniforms.uGlowLights.value[slot];
  const color = sharedUniforms.uGlowColors.value[slot];
  return {
    set(position, rgbColor, radius, strength = 1) {
      light.set(position.x, position.y, position.z, radius);
      color.set(rgbColor.x, rgbColor.y, rgbColor.z, strength);
    },
    release() {
      light.set(0, 0, 0, 0);
      color.set(0, 0, 0, 0);
      glowSlots[slot] = false;
    }
  };
}
function tick(seconds, fps = 12) {
  sharedUniforms.uTime.value = fps > 0 ? Math.floor(seconds * fps) / fps : seconds;
}
function setWind(strength) {
  sharedUniforms.uWindStrength.value = strength;
}
function rgb(hex) {
  const c = typeof hex === "string" ? parseInt(hex.replace("#", ""), 16) : hex;
  return new THREE.Vector3((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255);
}
var VERTEX = (
  /* glsl */
  `
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>

uniform float uTime;
uniform vec2 uWindDir;
uniform float uWindStrength;
uniform vec4 uCurve;
uniform float uSideView;
uniform vec2 uFade; // apparition en douceur : de x \xE0 y m\xE8tres de la cam\xE9ra, la copie rentre dans le sol (0, 0 : rien)
uniform vec3 uLod;  // FOLIAGE, passage \xE0 la version lointaine : de x \xE0 y m\xE8tres, les feuilles absentes de cette
                    // version (aFar 0) rapetissent jusqu'\xE0 rien, les autres grandissent de z (y \xE0 0 : rien)
#ifdef CUTAWAY
  uniform vec4 uCutAway;
  uniform vec2 uCutOptions;
  uniform vec2 uCut; // x : r\xE8gle (1 le long d'un mur, 2 isol\xE9, 3 pilier d'angle), y : hauteur de coupe (< 0 : cach\xE9)
#endif
uniform vec2 uSway; // x : amplitude du balancement \xE0 la hauteur y (unit\xE9s), y : hauteur de r\xE9f\xE9rence
uniform float uTwinkle; // UNLIT + FOLIAGE : amplitude de la pulsation des formes (\xD7 souplesse de chaque sommet)

#ifdef WOBBLE
  uniform vec3 uWobble; // x : amplitude (unit\xE9s), y : fr\xE9quence des vagues (1/unit\xE9), z : vitesse
  float wobbleHash(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }
  float wobbleNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = mix(wobbleHash(i), wobbleHash(i + vec3(1.0, 0.0, 0.0)), f.x);
    float b = mix(wobbleHash(i + vec3(0.0, 1.0, 0.0)), wobbleHash(i + vec3(1.0, 1.0, 0.0)), f.x);
    float c = mix(wobbleHash(i + vec3(0.0, 0.0, 1.0)), wobbleHash(i + vec3(1.0, 0.0, 1.0)), f.x);
    float d = mix(wobbleHash(i + vec3(0.0, 1.0, 1.0)), wobbleHash(i + vec3(1.0, 1.0, 1.0)), f.x);
    return mix(mix(a, b, f.y), mix(c, d, f.y), f.z) * 2.0 - 1.0;
  }
#endif

#ifdef FOLIAGE
  attribute vec3 aCorner; // xy : coin de la feuille dans le plan de l'\xE9cran ; z : avanc\xE9e vers la cam\xE9ra (unit\xE9s monde, 0 si absent)
  attribute vec4 aLeaf;   // x : phase, y : occlusion (0 c\u0153ur, 1 ext\xE9rieur), z : variation, w : souplesse au vent
  attribute float aFar;   // 1 : feuille gard\xE9e dans la version lointaine (kit/far-tree.js), 0 sinon ou absent
  varying vec3 vLeaf;
#endif

#if defined(PATTERN_BARK) || defined(PATTERN_FURROW)
  attribute float aRadius;
  attribute float aFar; // 1 : sommet gard\xE9 dans la version lointaine (kit/far-tree.js), 0 sinon ou absent
  varying float vRadius;
  varying float vDrop;
  varying vec2 vUv;
#endif

#ifdef PATTERN_GROUND
  attribute vec2 aGround; // coordonn\xE9es du point dans le monde (m\xE8tres), communes \xE0 tous les morceaux de terrain
  varying vec2 vGround;
#endif

#ifdef TONE
  attribute float aTone; // d\xE9calage de lumi\xE8re par sommet (suie, tons d'un bloc de pierre), en crans de la rampe
  varying float vTone;
#endif
#ifdef SHADE
  attribute float aShade; // UNLIT : ton de chaque sommet (0 sombre .. 1 clair), interpol\xE9 puis d\xE9coup\xE9 en paliers
#endif
#ifdef DITHER
  attribute float aCover; // part des pixels dessin\xE9s (0..1), tram\xE9e : faisceau, voile
  varying float vCover;
#endif
varying vec3 vNormal;
varying vec3 vObjPos;
varying vec3 vWorldPos;
#ifdef SHADE
  varying float vShade;
#endif

#ifdef TOON_MAP
  varying vec2 vMapUv;
#endif

void main() {
  #ifdef PATTERN_GROUND
    vGround = aGround;
  #endif
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  vNormal = transformedNormal;

  #include <begin_vertex>
  #include <skinning_vertex>
  #ifdef WOBBLE
    // Ondulation (mati\xE8res vivantes : le mannequin magique) : chaque sommet glisse le long de sa normale, pouss\xE9 par
    // deux bruits lus sur la pose de repos (les vagues restent attach\xE9es \xE0 leur partie du corps quand elle bouge) et
    // qui d\xE9rivent dans le temps, comme le corps du blob. Apr\xE8s le squelette : toutes les animations restent justes.
    vec3 wq = position * uWobble.y;
    float wt = uTime * uWobble.z;
    float wave = wobbleNoise(wq + vec3(cos(wt), sin(wt), wt * 0.5) * 1.3) * 0.75
      + wobbleNoise(wq * 2.3 + vec3(40.0 + sin(wt * 2.0), cos(wt * 2.0), 11.0) * 1.3) * 0.35;
    // Surtout vers l'ext\xE9rieur : les parties gonflent et d\xE9gonflent sans jamais se creuser (une cheville ou un poignet
    // fin se pincerait jusqu'\xE0 dispara\xEEtre).
    transformed += normalize(objectNormal) * (wave * 0.6 + 0.4) * uWobble.x;
  #endif
  #ifdef CUTAWAY
    // Vue en coupe : l'objet entier est coup\xE9 ou non selon la place de son origine (voir enableCutaway).
    if (uCutOptions.x > 0.5) {
      mat4 cutWorld = modelMatrix;
      #ifdef USE_INSTANCING
        cutWorld = modelMatrix * instanceMatrix;
      #endif
      vec2 toObject = cutWorld[3].xz - uCutAway.xy;
      bool cut;
      if (uCut.x < 1.5) {
        vec2 n = cutWorld[2].xz;
        n /= max(length(n), 1e-5);
        float facing = dot(n, uCutAway.zw);
        cut = abs(facing) > 0.3 && dot(toObject, n) * sign(facing) > uCutOptions.y;
      } else if (uCut.x < 2.5) {
        cut = dot(toObject, uCutAway.zw) > uCutOptions.y;
      } else {
        vec2 side = toObject * sign(uCutAway.zw);
        cut = (abs(uCutAway.z) > 0.3 && side.x > uCutOptions.y) || (abs(uCutAway.w) > 0.3 && side.y > uCutOptions.y);
      }
      // Cach\xE9 : tous les sommets au m\xEAme point, plus aucun triangle n'a de surface.
      if (cut) transformed = uCut.y < 0.0 ? vec3(0.0) : vec3(transformed.x, min(transformed.y, uCut.y), transformed.z);
    }
  #endif
  vObjPos = transformed;
  #ifdef TONE
    vTone = aTone;
  #endif
  #ifdef SHADE
    vShade = aShade;
  #endif
  #ifdef DITHER
    vCover = aCover;
  #endif
  #ifdef TOON_MAP
    vMapUv = uv;
  #endif

  mat4 toWorld = modelMatrix;
  #ifdef USE_INSTANCING
    toWorld = modelMatrix * instanceMatrix;
  #endif
  vec3 origin = toWorld[3].xyz;

  // Semis \xE0 port\xE9e limit\xE9e (vue \xE0 la 3e personne) : pr\xE8s de la limite, la copie rentre dans le sol au lieu de
  // dispara\xEEtre d'un coup ; \xE0 l'approche, elle en sort.
  float fade = 1.0;
  if (uFade.y > 0.0) {
    fade = 1.0 - smoothstep(uFade.x, uFade.y, distance(origin.xz, cameraPosition.xz));
    transformed *= fade;
  }

  // Balancement de l'ensemble (tronc, branches, feuilles) : nul au sol, maximal en haut.
  float phase = origin.x * 0.37 + origin.z * 0.23;
  float gust = sin(uTime * 1.1 + phase) * 0.6 + sin(uTime * 2.3 + phase * 1.7) * 0.4;
  float h = clamp(transformed.y / max(uSway.y, 0.001), 0.0, 1.2);
  transformed.xz += uWindDir * ((0.3 + 0.7 * gust) * uSway.x * uWindStrength * h * h);

  #if defined(FOLIAGE) && defined(UNLIT)
    vLeaf = aLeaf.xyz;
  #elif defined(FOLIAGE)
    vLeaf = aLeaf.xyz;
    // Fr\xE9missement propre \xE0 chaque feuille, port\xE9 par une vague qui traverse le feuillage.
    float wave = sin(uTime * 2.4 - dot(transformed.xz + origin.xz, uWindDir) * 1.6 + aLeaf.x * 2.0);
    float flutter = sin(uTime * 5.0 + aLeaf.x * 6.2831);
    float bendLeaf = aLeaf.w * uWindStrength;
    transformed.xz += uWindDir * (wave * 0.05 + flutter * 0.03) * bendLeaf;
    transformed.y += flutter * 0.025 * bendLeaf;
  #endif

  vWorldPos = (toWorld * vec4(transformed, 1.0)).xyz;

  #ifdef DEPTH_ONLY
    #include <project_vertex>
  #else
    // Monde courb\xE9 (setCurvature) : seul l'affichage descend ; la passe d'ombre reste sur le monde plat.
    vec4 bentWorld = vec4(vWorldPos, 1.0);
    float bendDistance = max(distance(bentWorld.xz, uCurve.xy) - uCurve.w, 0.0);
    bentWorld.y -= uCurve.z * bendDistance * bendDistance;
    vec4 mvPosition = viewMatrix * bentWorld;
    gl_Position = projectionMatrix * mvPosition;
  #endif

  #ifdef FOLIAGE
    float cornerScale = length(toWorld[0].xyz) * fade;
    #ifndef UNLIT
      // Vue de c\xF4t\xE9 (3e personne, setSideView) : les feuilles sombres du c\u0153ur de la couronne (aLeaf.y petit), faites
      // pour remplir l'arbre vu de haut, se verraient entre les feuilles du bord comme des \xE9toiles noires (deux
      // triangles sombres qui se croisent) : elles rapetissent d'autant plus qu'elles sont profondes.
      // Les feuilles du bord grandissent un peu pour garder une couronne aussi pleine.
      cornerScale *= mix(1.0, mix(0.2, 1.15, smoothstep(0.15, 0.75, aLeaf.y)), uSideView);
      if (uLod.y > 0.0) {
        float lod = smoothstep(uLod.x, uLod.y, distance(origin, cameraPosition));
        // Seules les feuilles du bord grandissent (aLeaf.y : 0 c\u0153ur, 1 dehors) : un c\u0153ur sombre agrandi ferait une
        // \xE9toile noire dans la couronne.
        cornerScale *= mix(1.0, aFar * mix(1.0, uLod.z, aLeaf.y), lod);
      }
    #endif
    #ifdef UNLIT
      // Astres : pas de vent ; flex devient le poids de la pulsation (rayons, scintillement d'\xE9toile).
      cornerScale *= 1.0 + uTwinkle * aLeaf.w * sin(uTime * 2.7 + aLeaf.x * 6.2831);
    #endif
    mvPosition.xyz += aCorner * cornerScale;
    gl_Position = projectionMatrix * mvPosition;
  #endif

  #if defined(PATTERN_BARK) || defined(PATTERN_FURROW)
    vRadius = aRadius;
    vUv = uv;
    // Passage \xE0 la version lointaine (uLod) : le bois qu'elle n'a pas s'efface par trame entre x et y m\xE8tres.
    vDrop = uLod.y > 0.0 ? (1.0 - aFar) * smoothstep(uLod.x, uLod.y, distance(origin, cameraPosition)) : 0.0;
  #endif

  #ifndef DEPTH_ONLY
    #include <worldpos_vertex>
    #include <shadowmap_vertex>
  #endif
}
`
);
var FRAGMENT = (
  /* glsl */
  `
#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>

layout(location = 1) out highp vec4 gAux; // xy : normale vue, z : seuil de contour interne, w : identifiant de contour

uniform vec3 uRamp[RAMP_SIZE];
uniform float uSteps[RAMP_SIZE - 1];
uniform vec3 uInk;
uniform float uId;
uniform float uCrease;
uniform float uInked;
uniform float uSelfEdge;
uniform float uShadowLit;
uniform vec4 uPattern; // sens selon le motif (voir createToonMaterial)
uniform float uSeed;
uniform vec4 uGlowLights[${GLOW_LIGHT_COUNT}];
uniform vec4 uGlowColors[${GLOW_LIGHT_COUNT}];
uniform float uDarkness;
uniform float uEmissive; // > 0 : seuil de lumi\xE8re (lit) au-dessus duquel la couleur garde son \xE9clat la nuit
uniform float uGlowReceive;
varying vec3 vWorldPos;
#ifdef SHADE
  varying float vShade;
#endif
#ifdef TONE
  varying float vTone;
#endif
#ifdef DITHER
  varying float vCover;
#endif
uniform vec2 uRim; // x : lumi\xE8re ajout\xE9e sur le bord de la silhouette, y : largeur de la frange (0..1, en 1 - normale.z)
#ifdef REVEAL
  uniform vec4 uReveal;   // xyz : centre (monde), w : rayon (m) ; au-del\xE0, la mati\xE8re prend la couleur \xE9teinte
  uniform vec3 uRevealOff;
#endif

varying vec3 vNormal;
varying vec3 vObjPos;

#ifdef FOLIAGE
  varying vec3 vLeaf;
  uniform vec2 uLeafShade; // x : \xE9clat al\xE9atoire par feuille, y : assombrissement du c\u0153ur
#endif

#if defined(PATTERN_BARK) || defined(PATTERN_FURROW)
  varying float vRadius;
  varying float vDrop;
  varying vec2 vUv;
#endif

#ifdef PATTERN_GROUND
  varying vec2 vGround;
  uniform vec3 uLayerRamp[12]; // 3 couches \xD7 4 couleurs (ombre \u2192 lumi\xE8re)
  uniform vec4 uLayers[3];     // x : \xE9chelle des taches (1/m), y : seuil (0..1), z : graine, w : poids de la modulation lente (\xB1)
  uniform vec3 uFlowers[2];    // deux couleurs de fleurs sem\xE9es en pixels
  uniform vec4 uGround;        // x : lisse (0/1), y : densit\xE9 des fleurs, z : \xE9chelle de la modulation lente (1/m), w : frange tram\xE9e
#endif

#ifdef TOON_MAP
  uniform sampler2D uMap;
  varying vec2 vMapUv;
#endif

#ifdef CURRENTS
  uniform float uTime;
  uniform vec2 uCurrents; // x : force des courants (d\xE9rive des normales), y : fr\xE9quence (1/unit\xE9)
#endif

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

#ifdef CURRENTS
float valueNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(hash13(i), hash13(i + vec3(1.0, 0.0, 0.0)), f.x);
  float b = mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), f.x);
  float c = mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), f.x);
  float d = mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}
#endif

#ifdef PATTERN_GROUND
float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i), b = hash12(i + vec2(1.0, 0.0)), c = hash12(i + vec2(0.0, 1.0)), d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float patchNoise(vec2 p) {
  return valueNoise(p) * 0.62 + valueNoise(p * 2.63 + 17.3) * 0.28 + valueNoise(p * 6.1 - 5.1) * 0.1;
}

// Couleur dans une rampe de 4 : par paliers nets (soft = 0) ou en d\xE9grad\xE9 (soft > 0, demi-largeur de la transition).
vec3 shade4(vec3 c0, vec3 c1, vec3 c2, vec3 c3, float lit, float soft) {
  vec3 color = c0;
  if (soft > 0.0) {
    color = mix(color, c1, smoothstep(uSteps[0] - soft, uSteps[0] + soft, lit));
    color = mix(color, c2, smoothstep(uSteps[1] - soft, uSteps[1] + soft, lit));
    color = mix(color, c3, smoothstep(uSteps[2] - soft, uSteps[2] + soft, lit));
  } else {
    if (lit > uSteps[0]) color = c1;
    if (lit > uSteps[1]) color = c2;
    if (lit > uSteps[2]) color = c3;
  }
  return color;
}
#endif

void main() {
  #ifdef DITHER
    // Trame de Bayer 4 \xD7 4 par pixel d'art : seule une part vCover des pixels est dessin\xE9e (faisceau de lumi\xE8re).
    {
      const float bayerD[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
      ivec2 cellD = ivec2(mod(gl_FragCoord.xy, 4.0));
      if (vCover <= (bayerD[cellD.x + cellD.y * 4] + 0.5) / 16.0) discard;
    }
  #endif
  #if defined(PATTERN_BARK) || defined(PATTERN_FURROW)
    // Effacement tram\xE9 (matrice de Bayer 4 \xD7 4, par pixel d'art) des branches absentes de la version lointaine.
    if (vDrop > 0.0) {
      const float bayer[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
      ivec2 cell = ivec2(mod(gl_FragCoord.xy, 4.0));
      if (vDrop > (bayer[cell.x + cell.y * 4] + 0.5) / 16.0) discard;
    }
  #endif
  vec3 N = normalize(vNormal);
  #if defined(DOUBLE_SIDED) && !defined(FOLIAGE)
    if (!gl_FrontFacing) N = -N;
  #endif

  #if NUM_DIR_LIGHTS > 0
    vec3 L = directionalLights[0].direction;
  #else
    vec3 L = normalize(vec3(-0.45, 0.75, 0.5));
  #endif

  #ifdef CURRENTS
    // Courants de lumi\xE8re (mati\xE8res magiques) : un bruit qui d\xE9rive dans le temps fait glisser les normales, donc
    // les paliers de lumi\xE8re et le liser\xE9 ; la cadence du temps partag\xE9 (12 images/s) les fait avancer par \xE0-coups.
    vec3 cq = vObjPos * uCurrents.y + vec3(cos(uTime * 0.7), sin(uTime * 0.7), uTime * 0.25) * 1.4;
    vec3 drift = vec3(valueNoise3(cq), valueNoise3(cq + vec3(31.0, 0.0, 0.0)), valueNoise3(cq + vec3(0.0, 57.0, 0.0))) - 0.5;
    N = normalize(N + drift * uCurrents.x);
  #endif

  #ifdef UNLIT
    float lit = 1.0; // lumineux par lui-m\xEAme : la couleur ne d\xE9pend que de la g\xE9om\xE9trie (occlusion des formes)
    #ifdef SHADE
      lit = vShade; // ton port\xE9 par chaque sommet (surfaces d'\xE9nergie anim\xE9es : vortex d'un portail, cristaux)
    #endif
  #else
    float lit = dot(N, L) * 0.5 + 0.5;
  #endif
  float ink = 0.0;

  #ifdef FOLIAGE
    lit += (vLeaf.z - 0.5) * uLeafShade.x;
    lit *= mix(1.0 - uLeafShade.y, 1.0, vLeaf.y);
  #endif

  #ifdef PATTERN_BARK
    // Tirets horizontaux d'un \xAB pixel \xBB de haut, de taille constante dans le monde quel que soit le diam\xE8tre.
    float density = uPattern.x;
    float row = floor(vUv.y * density);
    float cols = max(4.0, floor(6.2832 * vRadius * density));
    float col = floor(fract(vUv.x) * cols);
    float start = floor(hash12(vec2(row, uSeed + 1.3)) * cols);
    float len = 1.0 + floor(hash12(vec2(row, uSeed + 2.7)) * 0.45 * cols);
    float dcol = mod(col - start + cols, cols);
    ink = step(hash12(vec2(row, uSeed)), uPattern.y) * step(dcol, len - 0.5);
    // N\u0153uds plus \xE9pais, rares.
    float row2 = floor(row / 2.0);
    float start2 = floor(hash12(vec2(row2, uSeed + 5.1)) * cols);
    float dcol2 = mod(col - start2 + cols, cols);
    ink = max(ink, step(hash12(vec2(row2, uSeed + 7.9)), uPattern.y * 0.22) * step(dcol2, 1.5));
    // Pied du tronc : \xE9corce sombre et crevass\xE9e.
    float foot = 1.0 - smoothstep(0.0, uPattern.z, vObjPos.y);
    ink = max(ink, step(hash12(vec2(col * 3.0 + uSeed, floor(row / 3.0))), foot * uPattern.w));
    // Plaques gris\xE9es.
    lit -= 0.14 * step(0.82, hash12(vec2(floor(col / 2.0) + uSeed, floor(row / 4.0))));
  #endif

  #ifdef PATTERN_FURROW
    // \xC9corce crevass\xE9e (ch\xEAne, tilleul) : fissures verticales d'un pixel de large qui serpentent, s\xE9par\xE9es par
    // des plaques dont certaines sont un cran plus claires. Taille constante dans le monde.
    float density = uPattern.x;
    float spacing = uPattern.y;
    float row = floor(vUv.y * density);
    float lanes = max(2.0, floor(6.2832 * vRadius * density / spacing));
    float col = floor(fract(vUv.x) * lanes * spacing);
    float lane = floor(col / spacing);
    float seg = floor(row / 3.0 + hash12(vec2(lane, uSeed + 4.2)) * 3.0);
    float crackAt = floor(hash12(vec2(lane + uSeed, seg)) * spacing);
    float bridge = step(hash12(vec2(lane + uSeed * 3.1, floor(row / 2.0))), uPattern.w);
    ink = step(abs(mod(col, spacing) - crackAt), 0.5) * (1.0 - bridge);
    lit += uPattern.z * step(hash12(vec2(lane + uSeed * 1.7, floor(row / 5.0))), 0.3);
  #endif

  #ifdef PATTERN_SPECKLE
    // Grain : quelques cellules d'un pixel d\xE9cal\xE9es d'un cran de lumi\xE8re.
    vec3 cell = floor(vObjPos * uPattern.x + 0.001);
    float r = hash13(cell + uSeed);
    lit += uPattern.z * step(r, uPattern.y) - uPattern.z * step(1.0 - uPattern.y * uPattern.w, r);
  #endif

  #ifdef TONE
    lit += vTone;
  #endif

  #ifndef UNLIT
    float shadow = getShadowMask();
    lit = mix(min(lit, uShadowLit), lit, shadow);
  #endif

  // Liser\xE9 lumineux : la frange de la silhouette (normale presque perpendiculaire \xE0 la vue) gagne un ou deux crans,
  // m\xEAme \xE0 l'ombre. Mati\xE8res qui brillent par elles-m\xEAmes ou translucides (glace, gel\xE9e, esprits de lumi\xE8re).
  lit += uRim.x * step(1.0 - uRim.y, 1.0 - N.z) * step(0.0001, uRim.y);

  vec3 color = uRamp[0];
  for (int i = 0; i < RAMP_SIZE - 1; i++) {
    if (lit > uSteps[i]) color = uRamp[i + 1];
  }
  #ifdef PATTERN_GROUND
    // Sol : rampe de base puis couches de taches, toutes calcul\xE9es sur la position dans le monde. En mode net,
    // chaque cellule d'un pixel prend une seule couleur et la fronti\xE8re des taches est tram\xE9e ; en mode lisse,
    // les couleurs se fondent.
    float smoothMode = uGround.x;
    vec2 cell = floor(vGround * uPattern.x);
    vec2 q = mix((cell + 0.5) / uPattern.x, vGround, smoothMode);
    float cellRand = hash12(cell + uSeed * 7.31);
    float soft = smoothMode * 0.035;
    float grain = (1.0 - smoothMode) * uPattern.z * (step(1.0 - uPattern.y, cellRand) - step(cellRand, uPattern.y * uPattern.w));
    // Lisse : marbrure douce de la lumi\xE8re, pour que l'herbe ne soit pas un aplat uni de pr\xE8s.
    float mottle = smoothMode * (patchNoise(q * 0.9 + uSeed * 0.71) - 0.5) * 0.09;
    float gl = lit + grain + mottle;
    color = shade4(uRamp[0], uRamp[1], uRamp[2], uRamp[3], gl, soft);
    float slow = valueNoise(q * uGround.z + uSeed * vec2(3.7, 1.3));
    for (int k = 0; k < 3; k++) {
      vec4 layer = uLayers[k];
      if (k == 1 && uGround.y > 0.0) {
        // Fleurs sem\xE9es en pixels dans les zones fleuries, avant l'herbe s\xE8che et la terre.
        float zone = smoothstep(0.5, 0.78, patchNoise(q * 0.22 + uSeed * 1.9 + 41.0));
        float pick = hash12(cell * 1.37 + uSeed + 3.3);
        float flower = step(pick, uGround.y * zone) * (1.0 - smoothMode);
        vec3 petal = pick < uGround.y * zone * 0.55 ? uFlowers[0] : uFlowers[1];
        color = mix(color, mix(petal, color, 0.45 * step(lit, uSteps[1])), flower);
      }
      if (layer.x <= 0.0) continue;
      float m = patchNoise(q * layer.x + layer.z * 13.7 + uSeed * vec2(5.31, 2.87));
      float threshold = layer.y - (slow - 0.5) * layer.w;
      float jitter = (hash12(cell * 0.73 + layer.z * 5.1) - 0.5) * uGround.w;
      float weight = smoothMode > 0.5
        ? smoothstep(threshold - 0.045, threshold + 0.045, m)
        : step(threshold, m + jitter);
      vec3 layerColor = shade4(uLayerRamp[k * 4], uLayerRamp[k * 4 + 1], uLayerRamp[k * 4 + 2], uLayerRamp[k * 4 + 3], gl, soft);
      color = mix(color, layerColor, weight);
    }
  #endif
  #ifdef TOON_MAP
    // Texture de couleur (personnages import\xE9s) : la rampe devient un filtre de lumi\xE8re, de l'ombre froide \xE0 la
    // pleine lumi\xE8re, pos\xE9 sur la couleur peinte.
    color *= texture2D(uMap, vMapUv).rgb;
  #endif
  color = mix(color, uInk, ink);
  float revealed = 1.0;
  #ifdef REVEAL
    // Lueurs qui s'allument en vague (enableReveal) : hors de la sph\xE8re, la couleur \xE9teinte, sans \xE9clat propre.
    revealed = step(distance(vWorldPos, uReveal.xyz), uReveal.w);
    color = mix(uRevealOff, color, revealed);
  #endif

  // Lumi\xE8res de halo : dans le noir, le d\xE9cor proche prend la couleur de la source, en trois paliers nets \xE0
  // fronti\xE8re tram\xE9e. Le palier est \xE9crit dans l'alpha : la passe finale ne l'assombrit pas de la teinte de nuit.
  float glowLevel = 0.0;
  if (uGlowReceive > 0.5 && uDarkness > 0.001) {
    vec3 glowTint = vec3(0.0);
    float glowSum = 0.0;
    for (int i = 0; i < ${GLOW_LIGHT_COUNT}; i++) {
      vec4 source = uGlowLights[i];
      vec4 tint = uGlowColors[i];
      if (source.w <= 0.0 || tint.w <= 0.0) continue;
      vec3 toLight = source.xyz - vWorldPos;
      float d = length(toLight) / source.w;
      if (d >= 1.0) continue;
      vec3 Lv = normalize((viewMatrix * vec4(toLight, 0.0)).xyz);
      float k = (1.0 - d) * (0.4 + 0.6 * max(dot(N, Lv), 0.0)) * tint.w;
      glowTint += tint.rgb * k;
      glowSum += k;
    }
    // Trame de Bayer 4\xD74 : 4 \xD7 B2(p mod 2) + B2(p / 2), avec B2(x, y) = (2x + 3y) mod 4.
    vec2 bp = mod(floor(gl_FragCoord.xy), 4.0);
    vec2 lo = mod(bp, 2.0), hi = floor(bp / 2.0);
    float bayer = (4.0 * mod(lo.x * 2.0 + lo.y * 3.0, 4.0) + mod(hi.x * 2.0 + hi.y * 3.0, 4.0) + 0.5) / 16.0;
    glowLevel = clamp(floor(glowSum * uDarkness * 3.0 + 0.45 + (bayer - 0.5) * 0.2), 0.0, 3.0);
    if (glowLevel > 0.0) {
      // La surface prend la teinte de la lumi\xE8re et ne garde que sa clart\xE9 (et un soup\xE7on de sa couleur).
      vec3 L = glowTint / max(glowSum, 1e-4);
      // Clart\xE9 plancher : la source \xE9claire aussi ce que le soleil laisse dans l'ombre (sous elle-m\xEAme).
      float luma = max(dot(color, vec3(0.3, 0.55, 0.15)), 0.32 + 0.06 * glowLevel);
      vec3 lit = min(L * (0.35 + 0.95 * luma) + color * 0.1 + L * 0.1 * glowLevel, vec3(1.0));
      color = mix(color, lit, 0.4 + 0.2 * glowLevel);
    }
  }

  // Alpha : 1 = surface, 0.75 = surface avec liser\xE9 clair sur les ar\xEAtes vives, 0.6 = surface sans contour
  // (0 = fond, jamais \xE9crit ici) ; moins 0,02 par palier de lumi\xE8re de halo (0 \xE0 3).
  // Mati\xE8re qui \xE9met sa propre lumi\xE8re (vortex, cristaux allum\xE9s) : au-dessus du seuil, elle \xE9chappe \xE0 la teinte de
  // nuit comme ce qu'\xE9claire une lumi\xE8re de halo (palier 3).
  if (uEmissive > 0.0 && lit > uEmissive && revealed > 0.5) glowLevel = 3.0;
  gl_FragColor = vec4(color, (uInked > 0.5 ? 1.0 - 0.25 * uCrease : 0.6) - glowLevel * 0.02);
  gAux = vec4(N.xy * 0.5 + 0.5, uSelfEdge * 0.25, uId / 255.0);
}
`
);
var DEPTH_FRAGMENT = (
  /* glsl */
  `
void main() {
  gl_FragColor = vec4(1.0);
}
`
);
var PATTERNS = {
  none: { define: null, value: [0, 0, 0, 0] },
  // density (pixels par unité), fréquence des tirets (0..1), hauteur du pied sombre (unités), densité du pied (0..1)
  bark: { define: "PATTERN_BARK", value: [16, 0.3, 1, 0.8] },
  // density (pixels par unité), écart entre deux fissures (pixels), éclat des plaques claires (en lumière),
  // part de fissures interrompues (0..1)
  furrow: { define: "PATTERN_FURROW", value: [16, 3, 0.1, 0.25] },
  // density (cellules par unité), probabilité (0..1), amplitude (en lumière), part de grains sombres (0..1)
  speckle: { define: "PATTERN_SPECKLE", value: [16, 0.08, 0.2, 1] },
  // sols (options.ground) : density (pixels par unité), probabilité du grain (0..1), amplitude du grain (en
  // lumière), part de grains sombres (0..1)
  ground: { define: "PATTERN_GROUND", value: [16, 0.06, 0.06, 1] }
};
function defaultSteps(count) {
  const steps = [];
  for (let i = 1; i < count; i++) steps.push(0.3 + 0.5 * (i - 1) / Math.max(1, count - 2));
  return steps;
}
function createToonMaterial(options) {
  const {
    ramp,
    steps = defaultSteps(ramp.length),
    ink = "#241c2e",
    pattern = "none",
    patternParams,
    seed = 0,
    foliage = false,
    leafShade = [0.12, 0.45],
    id = 1,
    crease = false,
    outline = true,
    selfEdge = foliage ? 1.1 : 0,
    shadowLit = 0.36,
    sway = { amplitude: 0, height: 1 },
    side = foliage ? THREE.DoubleSide : THREE.FrontSide,
    unlit = false,
    twinkle = 0,
    rim = [0, 0],
    glow: glow2 = true,
    ground,
    map = null,
    currents = null,
    wobble = null,
    shade = false,
    tone = false,
    emissive = 0,
    dither = false
  } = options;
  if (ramp.length < 2 || ramp.length > 6) throw new Error("ramp : 2 \xE0 6 couleurs");
  if (steps.length !== ramp.length - 1) throw new Error("steps : ramp.length - 1 valeurs");
  const patternInfo = PATTERNS[pattern];
  const defines = { RAMP_SIZE: ramp.length };
  if (foliage) defines.FOLIAGE = "";
  if (patternInfo.define) defines[patternInfo.define] = "";
  if (unlit) defines.UNLIT = "";
  if (shade) defines.SHADE = "";
  if (tone) defines.TONE = "";
  if (dither) defines.DITHER = "";
  if (map) defines.TOON_MAP = "";
  if (currents) defines.CURRENTS = "";
  if (wobble) defines.WOBBLE = "";
  const wobbleUniform = { value: new THREE.Vector3(...wobble ?? [0, 1, 1]) };
  const swayUniform = { value: new THREE.Vector2(sway.amplitude, sway.height) };
  const twinkleUniform = { value: twinkle };
  const groundUniforms = {};
  if (pattern === "ground") {
    if (ramp.length !== 4) throw new Error("pattern ground : rampe de 4 couleurs");
    const g = ground ?? {};
    const layers = (g.layers ?? []).slice(0, 3);
    const layerRamps = [];
    const layerInfo = [];
    for (let k = 0; k < 3; k++) {
      const layer = layers[k];
      const colors = layer?.ramp ?? ramp;
      if (colors.length !== 4) throw new Error("pattern ground : chaque couche a une rampe de 4 couleurs");
      layerRamps.push(...colors.map(rgb));
      layerInfo.push(new THREE.Vector4(layer?.scale ?? 0, layer?.threshold ?? 1, layer?.seed ?? k + 1, layer?.drift ?? 0));
    }
    const flowers = g.flowers ?? ["#ffffff", "#ffffff"];
    groundUniforms.uLayerRamp = { value: layerRamps };
    groundUniforms.uLayers = { value: layerInfo };
    groundUniforms.uFlowers = { value: flowers.map(rgb) };
    groundUniforms.uGround = {
      value: new THREE.Vector4(g.smooth ? 1 : 0, g.flowers ? g.flowerDensity ?? 0.06 : 0, g.driftScale ?? 0.025, g.fringe ?? 0.12)
    };
  }
  const material = new THREE.ShaderMaterial({
    name: foliage ? "ToonFoliage" : pattern === "ground" ? "ToonGround" : "Toon",
    defines,
    lights: true,
    side,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      ...sharedUniforms,
      uSway: swayUniform,
      uTwinkle: twinkleUniform,
      uFade: { value: new THREE.Vector2(0, 0) },
      uLod: { value: new THREE.Vector3(0, 0, 1) },
      uRamp: { value: ramp.map(rgb) },
      uSteps: { value: steps.slice() },
      uInk: { value: rgb(ink) },
      uId: { value: id },
      uCrease: { value: crease ? 1 : 0 },
      uInked: { value: outline ? 1 : 0 },
      uSelfEdge: { value: selfEdge },
      uShadowLit: { value: shadowLit },
      uPattern: { value: new THREE.Vector4(...patternParams ?? patternInfo.value) },
      uSeed: { value: seed },
      uRim: { value: new THREE.Vector2(...rim) },
      uGlowReceive: { value: glow2 ? 1 : 0 },
      uEmissive: { value: emissive },
      uLeafShade: { value: new THREE.Vector2(...leafShade) },
      uMap: { value: map },
      uWobble: wobbleUniform,
      uCurrents: { value: new THREE.Vector2(...currents ?? [0, 1]) },
      ...groundUniforms
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT
  });
  if (wobble && !foliage) {
    material.userData.depthMaterial = new THREE.ShaderMaterial({
      name: "ToonWobbleDepth",
      defines: { WOBBLE: "", DEPTH_ONLY: "" },
      side,
      uniforms: { ...sharedUniforms, uSway: swayUniform, uTwinkle: twinkleUniform, uWobble: wobbleUniform },
      vertexShader: VERTEX,
      fragmentShader: DEPTH_FRAGMENT
    });
  }
  if (foliage) {
    const depthDefines = { FOLIAGE: "", DEPTH_ONLY: "" };
    if (unlit) depthDefines.UNLIT = "";
    material.userData.depthMaterial = new THREE.ShaderMaterial({
      name: "ToonFoliageDepth",
      defines: depthDefines,
      side: THREE.DoubleSide,
      uniforms: { ...sharedUniforms, uSway: swayUniform, uTwinkle: twinkleUniform },
      vertexShader: VERTEX,
      fragmentShader: DEPTH_FRAGMENT
    });
  }
  return material;
}
function disposeObject(root) {
  root.traverse((child) => {
    child.geometry?.dispose();
    for (const material of [child.material ?? []].flat()) {
      material.userData.depthMaterial?.dispose();
      material.dispose();
    }
    child.customDepthMaterial?.dispose();
  });
}

// src/assets/kit/study-instruments.js
import * as THREE4 from "three";

// src/assets/kit/geometry.js
import * as THREE2 from "three";
var _tangent = new THREE2.Vector3();
var _normal = new THREE2.Vector3();
var _binormal = new THREE2.Vector3();
var _previousTangent = new THREE2.Vector3();
var _axis = new THREE2.Vector3();
var _point = new THREE2.Vector3();
function buildTube(points, radiusAt, { radialSegments = 6, lengthSegments = 8, vOffset = 0 } = {}) {
  const curve = new THREE2.CatmullRomCurve3(points, false, "centripetal");
  const rings = lengthSegments + 1;
  const ringSize = radialSegments + 1;
  const vertexCount = rings * ringSize;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const radii = new Float32Array(vertexCount);
  const indices = [];
  let travelled = 0;
  const previousPoint = new THREE2.Vector3();
  for (let i = 0; i < rings; i++) {
    const t = i / lengthSegments;
    curve.getPoint(t, _point);
    curve.getTangent(t, _tangent);
    if (i === 0) {
      _normal.set(1, 0, 0);
      if (Math.abs(_tangent.x) > 0.9) _normal.set(0, 0, 1);
      _normal.addScaledVector(_tangent, -_normal.dot(_tangent)).normalize();
    } else {
      _axis.crossVectors(_previousTangent, _tangent);
      const sin = _axis.length();
      if (sin > 1e-6) {
        _axis.divideScalar(sin);
        _normal.applyAxisAngle(_axis, Math.asin(Math.min(1, sin)));
      }
      _normal.addScaledVector(_tangent, -_normal.dot(_tangent)).normalize();
      travelled += _point.distanceTo(previousPoint);
    }
    _binormal.crossVectors(_tangent, _normal);
    _previousTangent.copy(_tangent);
    previousPoint.copy(_point);
    const radius = Math.max(5e-4, radiusAt(t));
    for (let j = 0; j < ringSize; j++) {
      const angle = j / radialSegments * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const nx = _normal.x * cos + _binormal.x * sin;
      const ny = _normal.y * cos + _binormal.y * sin;
      const nz = _normal.z * cos + _binormal.z * sin;
      const v = i * ringSize + j;
      positions[v * 3] = _point.x + nx * radius;
      positions[v * 3 + 1] = _point.y + ny * radius;
      positions[v * 3 + 2] = _point.z + nz * radius;
      normals[v * 3] = nx;
      normals[v * 3 + 1] = ny;
      normals[v * 3 + 2] = nz;
      uvs[v * 2] = j / radialSegments;
      uvs[v * 2 + 1] = vOffset + travelled;
      radii[v] = radius;
    }
  }
  for (let i = 0; i < lengthSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * ringSize + j;
      const b = a + ringSize;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE2.BufferGeometry();
  geometry.setAttribute("position", new THREE2.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE2.BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE2.BufferAttribute(uvs, 2));
  geometry.setAttribute("aRadius", new THREE2.BufferAttribute(radii, 1));
  geometry.setIndex(indices);
  geometry.userData.curve = curve;
  return geometry;
}
function mergeGeometries(geometries) {
  const merged = new THREE2.BufferGeometry();
  const names = Object.keys(geometries[0].attributes);
  let vertexCount = 0;
  let indexCount = 0;
  for (const geometry of geometries) {
    vertexCount += geometry.attributes.position.count;
    indexCount += geometry.index.count;
  }
  for (const name of names) {
    const itemSize = geometries[0].attributes[name].itemSize;
    const array = new Float32Array(vertexCount * itemSize);
    let offset = 0;
    for (const geometry of geometries) {
      array.set(geometry.attributes[name].array, offset);
      offset += geometry.attributes[name].array.length;
    }
    merged.setAttribute(name, new THREE2.BufferAttribute(array, itemSize));
  }
  const index = vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
  let indexOffset = 0;
  let vertexOffset = 0;
  for (const geometry of geometries) {
    const source = geometry.index.array;
    for (let i = 0; i < source.length; i++) index[indexOffset + i] = source[i] + vertexOffset;
    indexOffset += source.length;
    vertexOffset += geometry.attributes.position.count;
    geometry.dispose();
  }
  merged.setIndex(new THREE2.BufferAttribute(index, 1));
  return merged;
}
function buildSpriteGeometry(sprites) {
  const positions = [];
  const normals = [];
  const corners = [];
  const data = [];
  const index = [];
  for (const sprite of sprites) {
    const size = sprite.size ?? 1;
    const cos = Math.cos(sprite.rotation ?? 0) * size;
    const sin = Math.sin(sprite.rotation ?? 0) * size;
    const normal = sprite.normal ?? SPRITE_NORMAL;
    const first = positions.length / 3;
    for (const [x, y] of sprite.points) {
      positions.push(sprite.position.x, sprite.position.y, sprite.position.z);
      normals.push(normal.x, normal.y, normal.z);
      corners.push(x * cos - y * sin, x * sin + y * cos, sprite.lift ?? 0);
      data.push(sprite.phase ?? 0, sprite.occlusion ?? 1, sprite.variation ?? 0.5, sprite.flex ?? 0);
    }
    for (const i of sprite.triangles) index.push(first + i);
  }
  return foliageGeometry(positions, normals, corners, data, index);
}
var SPRITE_NORMAL = new THREE2.Vector3(0, 1, 0);
function foliageGeometry(positions, normals, corners, data, index) {
  const geometry = new THREE2.BufferGeometry();
  geometry.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE2.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("aCorner", new THREE2.BufferAttribute(new Float32Array(corners), 3));
  geometry.setAttribute("aLeaf", new THREE2.BufferAttribute(new Float32Array(data), 4));
  geometry.setIndex(index);
  return geometry;
}
var _rockPoint = new THREE2.Vector3();
var _rockEuler = new THREE2.Euler();
function buildLathe(profile, { segments = 32, axis = "y", facets = false, start = 0 } = {}) {
  const positions = [];
  const normals = [];
  const index = [];
  const n = profile.length;
  const put = (r, h, angle, nr, nh) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    if (axis === "y") {
      positions.push(r * c, h, r * s);
      normals.push(nr * c, nh, nr * s);
    } else {
      positions.push(r * c, r * s, h);
      normals.push(nr * c, nr * s, nh);
    }
  };
  for (let e = 0; e < n; e++) {
    const [r1, h1] = profile[e];
    const [r2, h2] = profile[(e + 1) % n];
    const len = Math.hypot(r2 - r1, h2 - h1) || 1;
    const nr = (h2 - h1) / len, nh = -(r2 - r1) / len;
    for (let s = 0; s < segments; s++) {
      const a1 = start + s / segments * Math.PI * 2;
      const a2 = start + (s + 1) / segments * Math.PI * 2;
      const first = positions.length / 3;
      if (facets) {
        const mid = (a1 + a2) / 2, k = Math.cos((a2 - a1) / 2);
        const cm = Math.cos(mid), sm = Math.sin(mid);
        for (const [r, h, a] of [[r1, h1, a1], [r1, h1, a2], [r2, h2, a2], [r2, h2, a1]]) {
          const c = Math.cos(a), s2 = Math.sin(a);
          if (axis === "y") {
            positions.push(r * c, h, r * s2);
            normals.push(nr * cm, nh * k, nr * sm);
          } else {
            positions.push(r * c, r * s2, h);
            normals.push(nr * cm, nr * sm, nh * k);
          }
        }
      } else {
        put(r1, h1, a1, nr, nh);
        put(r1, h1, a2, nr, nh);
        put(r2, h2, a2, nr, nh);
        put(r2, h2, a1, nr, nh);
      }
      if (axis === "y") index.push(first, first + 2, first + 1, first, first + 3, first + 2);
      else index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const geometry = new THREE2.BufferGeometry();
  geometry.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE2.BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(index);
  return geometry;
}
function buildQuads(quads) {
  const n = quads.length;
  const position = new Float32Array(n * 12);
  const normal = new Float32Array(n * 12);
  const toned = quads.some((q) => q.tone !== void 0);
  const tone = toned ? new Float32Array(n * 4) : null;
  const index = n * 4 > 65535 ? new Uint32Array(n * 6) : new Uint16Array(n * 6);
  const N = new THREE2.Vector3(), U = new THREE2.Vector3(), R3 = new THREE2.Vector3();
  quads.forEach((q, i) => {
    N.set(...q.normal ?? [0, 0, 1]).normalize();
    U.set(0, 1, 0);
    if (Math.abs(N.y) > 0.9) U.set(0, 0, -Math.sign(N.y));
    R3.crossVectors(U, N).normalize();
    U.crossVectors(N, R3);
    const [w, h] = q.size;
    const [cx, cy, cz] = q.position;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => {
      const o = (i * 4 + k) * 3;
      position[o] = cx + R3.x * a * w / 2 + U.x * b * h / 2;
      position[o + 1] = cy + R3.y * a * w / 2 + U.y * b * h / 2;
      position[o + 2] = cz + R3.z * a * w / 2 + U.z * b * h / 2;
      normal[o] = N.x;
      normal[o + 1] = N.y;
      normal[o + 2] = N.z;
      if (tone) tone[i * 4 + k] = q.tone ?? 0;
    });
    index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  });
  const geometry = new THREE2.BufferGeometry();
  geometry.setAttribute("position", new THREE2.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE2.BufferAttribute(normal, 3));
  if (tone) geometry.setAttribute("aTone", new THREE2.BufferAttribute(tone, 1));
  geometry.setIndex(new THREE2.BufferAttribute(index, 1));
  return geometry;
}
function buildRibbon(points, normals, width) {
  const n = points.length;
  const position = new Float32Array(n * 6);
  const normal = new Float32Array(n * 6);
  const index = [];
  const T2 = new THREE2.Vector3(), S = new THREE2.Vector3();
  for (let i = 0; i < n; i++) {
    T2.subVectors(points[Math.min(n - 1, i + 1)], points[Math.max(0, i - 1)]);
    S.crossVectors(normals[i], T2).normalize().multiplyScalar(width / 2);
    for (const [k, s] of [[0, -1], [1, 1]]) {
      const o = (i * 2 + k) * 3;
      position[o] = points[i].x + S.x * s;
      position[o + 1] = points[i].y + S.y * s;
      position[o + 2] = points[i].z + S.z * s;
      normal[o] = normals[i].x;
      normal[o + 1] = normals[i].y;
      normal[o + 2] = normals[i].z;
    }
    if (i < n - 1) {
      const a = i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE2.BufferGeometry();
  geometry.setAttribute("position", new THREE2.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE2.BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}
function buildBlock(size, position = [0, 0, 0], rotation = [0, 0, 0], { taper = 0 } = {}) {
  const geometry = new THREE2.BoxGeometry(size[0], size[1], size[2]);
  geometry.deleteAttribute("uv");
  if (taper) {
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * (1 - taper), p.getY(i), p.getZ(i) * (1 - taper));
    }
    geometry.computeVertexNormals();
  }
  const matrix = new THREE2.Matrix4().compose(
    new THREE2.Vector3(...position),
    new THREE2.Quaternion().setFromEuler(new THREE2.Euler(...rotation)),
    new THREE2.Vector3(1, 1, 1)
  );
  geometry.applyMatrix4(matrix);
  return geometry;
}
function buildGem({ length = 0.6, radius = 0.15, sides = 6, waist = 0.5, position = new THREE2.Vector3(), direction = new THREE2.Vector3(0, 1, 0), spin = 0 } = {}) {
  const positions = [];
  const normals = [];
  const facet = [];
  const index = [];
  const top = new THREE2.Vector3(0, length * (1 - waist), 0);
  const bottom = new THREE2.Vector3(0, -length * waist, 0);
  const ring2 = [];
  for (let i = 0; i < sides; i++) {
    const a2 = spin + i / sides * Math.PI * 2;
    ring2.push(new THREE2.Vector3(Math.cos(a2) * radius, 0, Math.sin(a2) * radius));
  }
  const quaternion = new THREE2.Quaternion().setFromUnitVectors(new THREE2.Vector3(0, 1, 0), direction.clone().normalize());
  const a = new THREE2.Vector3(), b = new THREE2.Vector3(), normal = new THREE2.Vector3();
  const tri = (p1, p2, p3, f) => {
    a.subVectors(p2, p1);
    b.subVectors(p3, p1);
    normal.crossVectors(a, b).normalize().applyQuaternion(quaternion);
    const first = positions.length / 3;
    for (const p of [p1, p2, p3]) {
      const q = p.clone().applyQuaternion(quaternion).add(position);
      positions.push(q.x, q.y, q.z);
      normals.push(normal.x, normal.y, normal.z);
      facet.push(f);
    }
    index.push(first, first + 1, first + 2);
  };
  for (let i = 0; i < sides; i++) {
    const p = ring2[i], q = ring2[(i + 1) % sides];
    tri(top, q, p, i);
    tri(bottom, p, q, i + sides);
  }
  const geometry = new THREE2.BufferGeometry();
  geometry.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE2.BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(index);
  geometry.userData.facet = facet;
  return geometry;
}
function buildHexahedron(corners, { skip = [] } = {}) {
  const c = corners.map((v) => v.isVector3 ? v : new THREE2.Vector3(...v));
  const center = c.reduce((sum, v) => sum.add(v), new THREE2.Vector3()).multiplyScalar(1 / 8);
  const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  const positions = [];
  const normals = [];
  const index = [];
  const a = new THREE2.Vector3(), b = new THREE2.Vector3(), normal = new THREE2.Vector3(), mid = new THREE2.Vector3();
  faces.forEach((face, f) => {
    if (skip.includes(f)) return;
    let q = face.map((i) => c[i]);
    a.subVectors(q[2], q[0]);
    b.subVectors(q[3], q[1]);
    normal.crossVectors(a, b).normalize();
    mid.set(0, 0, 0);
    for (const v of q) mid.add(v);
    mid.multiplyScalar(0.25).sub(center);
    if (normal.dot(mid) < 0) {
      q = q.slice().reverse();
      normal.negate();
    }
    const first = positions.length / 3;
    for (const v of q) positions.push(v.x, v.y, v.z), normals.push(normal.x, normal.y, normal.z);
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  });
  const geometry = new THREE2.BufferGeometry();
  geometry.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE2.BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(index);
  return geometry;
}
function buildPrism(outline, bottom, top) {
  const area = outline.reduce((sum, [x, z], i) => {
    const [x2, z2] = outline[(i + 1) % outline.length];
    return sum + x * z2 - x2 * z;
  }, 0);
  if (area < 0) outline = outline.slice().reverse();
  const positions = [];
  const normals = [];
  const index = [];
  const n = outline.length;
  const face = (points) => {
    const first = positions.length / 3;
    const a = new THREE2.Vector3().subVectors(points[1], points[0]);
    const b = new THREE2.Vector3().subVectors(points[2], points[0]);
    const normal = new THREE2.Vector3().crossVectors(a, b).normalize();
    for (const point of points) positions.push(point.x, point.y, point.z), normals.push(normal.x, normal.y, normal.z);
    for (let k = 1; k < points.length - 1; k++) index.push(first, first + k, first + k + 1);
  };
  const up = outline.map(([x, z]) => new THREE2.Vector3(x, top(x, z), z));
  const down = outline.map(([x, z]) => new THREE2.Vector3(x, bottom, z));
  face(up.slice().reverse());
  face(down);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    face([down[i], down[j], up[j], up[i]].reverse());
  }
  const geometry = new THREE2.BufferGeometry();
  geometry.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE2.BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(index);
  return geometry;
}
function buildSweep(path, section, { caps = true } = {}) {
  const P = path.map(([x, z]) => new THREE2.Vector2(x, z));
  const n = P.length;
  const dirs = [];
  for (let i = 0; i < n - 1; i++) dirs.push(new THREE2.Vector2().subVectors(P[i + 1], P[i]).normalize());
  const left = (d) => new THREE2.Vector2(-d.y, d.x);
  const miter = P.map((_, i) => {
    const a = left(dirs[Math.max(0, i - 1)]), b = left(dirs[Math.min(n - 2, i)]);
    const m = a.clone().add(b);
    if (m.lengthSq() < 1e-8) return a;
    m.normalize();
    return m.multiplyScalar(1 / Math.max(0.2, m.dot(a)));
  });
  const at = (i, [u, v]) => new THREE2.Vector3(P[i].x + miter[i].x * u, v, P[i].y + miter[i].y * u);
  const cu = section.reduce((s, [u]) => s + u, 0) / section.length;
  const cv = section.reduce((s, [, v]) => s + v, 0) / section.length;
  const positions = [], normals = [], index = [];
  const face = (points, normal) => {
    const first = positions.length / 3;
    for (const p of points) positions.push(p.x, p.y, p.z), normals.push(normal.x, normal.y, normal.z);
    const e1 = new THREE2.Vector3().subVectors(points[1], points[0]);
    const e2 = new THREE2.Vector3().subVectors(points[2], points[0]);
    const flip = new THREE2.Vector3().crossVectors(e1, e2).dot(normal) < 0;
    for (let k = 1; k < points.length - 1; k++) {
      if (flip) index.push(first, first + k + 1, first + k);
      else index.push(first, first + k, first + k + 1);
    }
  };
  for (let j = 0; j < n - 1; j++) {
    const side = left(dirs[j]);
    for (let e = 0; e < section.length; e++) {
      const a = section[e], b = section[(e + 1) % section.length];
      let nu = b[1] - a[1], nv = -(b[0] - a[0]);
      if (nu * ((a[0] + b[0]) / 2 - cu) + nv * ((a[1] + b[1]) / 2 - cv) < 0) nu = -nu, nv = -nv;
      const normal = new THREE2.Vector3(side.x * nu, nv, side.y * nu).normalize();
      face([at(j, a), at(j, b), at(j + 1, b), at(j + 1, a)], normal);
    }
  }
  if (caps) {
    face(section.map((s) => at(0, s)), new THREE2.Vector3(-dirs[0].x, 0, -dirs[0].y));
    face(section.map((s) => at(n - 1, s)), new THREE2.Vector3(dirs[n - 2].x, 0, dirs[n - 2].y));
  }
  const geometry = new THREE2.BufferGeometry();
  geometry.setAttribute("position", new THREE2.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE2.BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(index);
  return geometry;
}
function slicePath(path, s0, s1) {
  const { pointAt, length } = measurePath(path);
  s0 = Math.max(0, s0);
  s1 = Math.min(length, s1);
  const out = [pointAt(s0).point];
  let s = 0;
  for (let i = 1; i < path.length; i++) {
    s += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    if (s > s0 + 1e-6 && s < s1 - 1e-6) out.push([path[i][0], path[i][1]]);
  }
  out.push(pointAt(s1).point);
  return out;
}
function measurePath(path) {
  const lengths = [];
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    lengths.push(l);
    length += l;
  }
  const pointAt = (s) => {
    s = Math.max(0, Math.min(length, s));
    for (let i = 0; i < lengths.length; i++) {
      if (s <= lengths[i] || i === lengths.length - 1) {
        const t = lengths[i] ? Math.min(1, s / lengths[i]) : 0;
        const [x0, z0] = path[i], [x1, z1] = path[i + 1];
        const dx = (x1 - x0) / (lengths[i] || 1), dz = (z1 - z0) / (lengths[i] || 1);
        return { point: [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t], direction: [dx, dz] };
      }
      s -= lengths[i];
    }
    return { point: path[0], direction: [1, 0] };
  };
  return { length, pointAt };
}

// src/assets/kit/complex-parts.js
import * as THREE3 from "three";

// src/assets/kit/palettes.js
var STONES = {
  granite: { label: "Granit", ramp: ["#4a4658", "#6f6c7c", "#9a98a3", "#c9c7c8"], ink: "#2b2836" },
  sandstone: { label: "Gr\xE8s", ramp: ["#6b4438", "#9a6a48", "#c59760", "#e8c88a"], ink: "#43272a" },
  limestone: { label: "Calcaire", ramp: ["#746a6e", "#a59a8f", "#d3c8b0", "#f1e8cf"], ink: "#4a4148" },
  basalt: { label: "Basalte", ramp: ["#23222f", "#383846", "#55566a", "#7b7e90"], ink: "#15141d" },
  slate: { label: "Ardoise", ramp: ["#2c3a48", "#44586a", "#66808f", "#96adb5"], ink: "#1a232e" },
  // Le Complexe (docs/complexe/README.md) : basalte noir-bleu des murs et des sols, pierre fumée des voûtes et piliers.
  blackBasalt: { label: "Basalte noir-bleu", ramp: ["#13161d", "#1e2228", "#2f353e", "#4c5560"], ink: "#0a0c11" },
  smoked: { label: "Pierre fum\xE9e", ramp: ["#211d1b", "#3a3631", "#575049", "#7d7467"], ink: "#13100f" }
};
var WOODS = {
  oak: { label: "Ch\xEAne", ramp: ["#4a2c2a", "#75492f", "#a26b3c", "#cd9552"], ink: "#2c181b" },
  pine: { label: "Pin", ramp: ["#6b4630", "#a0713f", "#cf9f58", "#efc98a"], ink: "#43291f" },
  walnut: { label: "Noyer", ramp: ["#2e1c22", "#4a2d2a", "#6d4433", "#946144"], ink: "#1b1015" },
  birch: { label: "Bouleau", ramp: ["#8a6f5e", "#b89a7a", "#dcc49c", "#f3e6c4"], ink: "#5a4439" },
  blackenedOak: { label: "Ch\xEAne noirci", ramp: ["#1c1312", "#2e1f1a", "#463024", "#664633"], ink: "#100a0a" }
};
var METALS = {
  bronze: { label: "Bronze", ramp: ["#3a2622", "#6b4527", "#a5702f", "#dcae58"], ink: "#22140f" },
  gold: { label: "Or", ramp: ["#5a3418", "#9a6320", "#d39a2c", "#f6d878"], ink: "#341c0e" },
  iron: { label: "Fer", ramp: ["#262833", "#40434f", "#666a74", "#9a9ca2"], ink: "#16171e" },
  // Le Complexe : métaux vieillis. Le bronze patiné verdit dans l'ombre (vert-de-gris) ; le dernier ton des rampes
  // à 5 couleurs est l'arête polie ou le reflet d'un pixel (seuil haut dans `steps`).
  patinatedBronze: { label: "Bronze patin\xE9", ramp: ["#263732", "#4a7366", "#8a6a3b", "#b48a4c", "#e2c47e"], ink: "#16130f" },
  blackenedBrass: { label: "Laiton noirci", ramp: ["#221b11", "#3b2f1a", "#5e4a26", "#857036", "#d6c27c"], ink: "#120e08" },
  oxidizedCopper: { label: "Cuivre oxyd\xE9", ramp: ["#1c3532", "#2c5a51", "#3f7f6e", "#68a58b", "#c98b6b"], ink: "#0f1d1c" },
  castIron: { label: "Fonte", ramp: ["#16171c", "#25272e", "#3a3d45", "#5c6069"], ink: "#0b0c0f" },
  // Cuivre resté vif (bandes gravées des rouleaux, fils neufs) : rose-orangé, ombre brun-violet.
  copper: { label: "Cuivre", ramp: ["#3a1f22", "#6e3a2c", "#a85f3c", "#d8935c", "#f4c79a"], ink: "#1f1013" }
};
var GLASSES = {
  amber: { label: "Verre ambre", ramp: ["#4a2410", "#8a4a1c", "#c97a2e", "#f2b764"], ink: "#2a1408" },
  cyan: { label: "Verre cyan", ramp: ["#0e2f38", "#1d6672", "#3fa9b8", "#a6e6ee"], ink: "#071a20" },
  smoky: { label: "Verre fum\xE9", ramp: ["#1a2026", "#2b363e", "#4a5a64", "#8fa3ac"], ink: "#0d1115" },
  // Verre clair un peu jauni par l'âge : lentilles des loupes, caissons des vitrines.
  clear: { label: "Verre clair jauni", ramp: ["#4f5650", "#7f8a78", "#b9bd98", "#ece6c4"], ink: "#262a26" }
};
var FABRICS = {
  tarredLeather: { label: "Cuir goudronn\xE9", ramp: ["#17110c", "#2b2118", "#43342a", "#5f4b3c"], ink: "#0c0806" },
  felt: { label: "Feutre noir", ramp: ["#0e0d11", "#16141a", "#1f1c24", "#2a2630"], ink: "#08070a" }
};
var GLOWS = {
  amber: { label: "Ambre", ramp: ["#5a2a12", "#b8581c", "#ff9a3c", "#ffd796"], light: "#ff9a3c" },
  cyan: { label: "Cyan", ramp: ["#12505e", "#2a9bb0", "#5fd4e6", "#d6fbff"], light: "#5fd4e6" },
  alarm: { label: "Rouge d'alerte", ramp: ["#3a0d0c", "#6e1815", "#a3261f", "#e0574a"], light: "#c8302a" }
};
var DATA_GLOWS = {
  amber: GLOWS.amber,
  cyan: GLOWS.cyan,
  green: { label: "Vert", ramp: ["#123f22", "#2a8a45", "#5fd07a", "#c8f7cf"], light: "#5fd07a" },
  red: { label: "Rouge", ramp: GLOWS.alarm.ramp, light: GLOWS.alarm.light }
};
var FORGE_GLOW = { label: "Feu de forge", ramp: ["#3a1208", "#a3300c", "#ff6a1c", "#ffc46a"], light: "#ff6a20" };
var COVERS = {
  moss: { label: "Mousse", ramp: ["#22473c", "#33663e", "#4f8a3f", "#86b44a"], ink: "#142a26" },
  snow: { label: "Neige", ramp: ["#8a97b8", "#b9c3dc", "#e2e8f2", "#fbfbf6"], ink: "#5a6584" }
};
var GROUNDS = {
  dirt: { label: "Terre", ramp: ["#3e2a2c", "#5d3f33", "#7f5a3f", "#a07a52"], ink: "#24181b" }
};
var SNOWS = {
  fresh: { label: "Fra\xEEche", ramp: COVERS.snow.ramp, ink: COVERS.snow.ink },
  old: { label: "Tass\xE9e", ramp: ["#6b7390", "#959db4", "#bfc4d0", "#dddcd4"], ink: "#454b63" }
};
var MOSSES = {
  spring: { label: "Printemps", ramp: ["#285640", "#3f7d40", "#69a645", "#a6cf60"], ink: "#16302a" },
  summer: { label: "\xC9t\xE9", ramp: COVERS.moss.ramp, ink: COVERS.moss.ink },
  autumn: { label: "Automne", ramp: ["#45452c", "#68652f", "#93863a", "#bfa854"], ink: "#29281b" },
  winter: { label: "Hiver", ramp: ["#2a3c43", "#3f574f", "#5d775b", "#8ba283"], ink: "#18242a" }
};
GROUNDS.clay = { label: "Argile", ramp: ["#4a2724", "#7a3e2c", "#a65b39", "#c98552"], ink: "#2a1517" };
GROUNDS.mud = { label: "Boue", ramp: ["#2a2026", "#3e2f2f", "#574236", "#735a44"], ink: "#18121a" };
var MAGIC_PALETTES = {
  ice: { label: "Glace", colors: ["#081026", "#102654", "#1a4a90", "#2c7ccc", "#58b6ee", "#9fe0ff", "#dcf8ff", "#ffffff"] },
  arcane: { label: "Arcane", colors: ["#140a26", "#2b1252", "#481c88", "#6b2cc0", "#9a48ec", "#c684ff", "#ecc8ff", "#ffffff"] },
  ember: { label: "Braise", colors: ["#1f0b10", "#4a1118", "#8c1d1c", "#cc3a1a", "#f2701f", "#ffae35", "#ffe27a", "#fff8d6"] },
  sap: { label: "S\xE8ve", colors: ["#08201a", "#0f3f2c", "#17663e", "#24924e", "#3ec466", "#7ee88a", "#c8ffc4", "#ffffff"] },
  dawn: { label: "Aurore", colors: ["#2a1c08", "#5a3e10", "#9a6c18", "#d8a428", "#ffd84a", "#fff09a", "#fffbe6", "#ffffff"] },
  neon: { label: "N\xE9on", colors: ["#1a0516", "#3d0a33", "#701560", "#b0228f", "#f53cd1", "#ff86e6", "#ffd2f6", "#ffffff"] },
  abyss: { label: "Abysse", colors: ["#050308", "#0f0a18", "#1c1230", "#2c1a4a", "#432468", "#5e3290", "#8048b8", "#a970e0"] },
  lagoon: { label: "Lagon", colors: ["#041418", "#08303a", "#0c5260", "#108088", "#18b4b0", "#4ce8d8", "#b4fff0", "#ffffff"] },
  blood: { label: "Sang", colors: ["#14040a", "#3a0a14", "#6a101c", "#a01824", "#d42a30", "#ff5a50", "#ff9a8a"] }
};
function fitRamp(colors, n) {
  if (colors.length === n) return colors.slice();
  return Array.from({ length: n }, (_, i) => colors[Math.round(i * (colors.length - 1) / Math.max(1, n - 1))]);
}

// src/assets/kit/complex-parts.js
var PX = 1 / 16;
function plain(geometry) {
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== "position" && name !== "normal") geometry.deleteAttribute(name);
  }
  if (!geometry.index) {
    const count = geometry.attributes.position.count;
    const index = count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
    for (let i = 0; i < count; i++) index[i] = i;
    geometry.setIndex(new THREE3.BufferAttribute(index, 1));
  }
  geometry.clearGroups();
  return geometry;
}
function withTone(geometry, tone) {
  const p = geometry.attributes.position;
  const n = geometry.attributes.normal;
  const old = geometry.attributes.aTone;
  const array = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const t = typeof tone === "function" ? tone(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)) : tone;
    array[i] = t + (old ? old.getX(i) : 0);
  }
  geometry.setAttribute("aTone", new THREE3.BufferAttribute(array, 1));
  return geometry;
}
function gridBlock(size, position = [0, 0, 0], { cell = 0.1 } = {}) {
  const [w, h, d] = size;
  const seg = (l) => Math.max(1, Math.round(l / cell));
  const g = plain(new THREE3.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)));
  g.translate(position[0], position[1], position[2]);
  return g;
}
function mergeToned(geometries) {
  for (const name of ["aTone", "aShade"]) {
    if (!geometries.some((g) => g.attributes[name])) continue;
    for (const g of geometries) {
      if (!g.attributes[name]) g.setAttribute(name, new THREE3.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
    }
  }
  return mergeGeometries(geometries);
}
function withShade(geometry, index, count = 2) {
  const array = new Float32Array(geometry.attributes.position.count).fill((index + 0.5) / count);
  geometry.setAttribute("aShade", new THREE3.BufferAttribute(array, 1));
  return geometry;
}
function bendAroundY(geometry, radius, { concave = true } = {}) {
  const p = geometry.attributes.position;
  const n = geometry.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const theta = p.getX(i) / radius;
    const c = Math.cos(theta), s = Math.sin(theta);
    const r = concave ? radius - p.getZ(i) : radius + p.getZ(i);
    if (concave) p.setXYZ(i, s * r, p.getY(i), radius - c * r);
    else p.setXYZ(i, s * r, p.getY(i), c * r);
    if (n) {
      const nx = n.getX(i), nz = n.getZ(i);
      n.setXYZ(i, nx * c + nz * s, n.getY(i), -nx * s + nz * c);
    }
  }
  p.needsUpdate = true;
  geometry.computeBoundingSphere();
  return geometry;
}
function fluteShaft({ radius, flutes = 16, depth = PX, y0 = 0, y1 = 1, arc = null }) {
  const outline = [];
  const full = !arc;
  const [a0, a1] = arc ?? [0, Math.PI * 2];
  const count = full ? flutes * 2 : Math.max(2, Math.round(flutes * 2 * (a1 - a0) / (Math.PI * 2)));
  for (let i = 0; i < count + (full ? 0 : 1); i++) {
    const a = a0 + (a1 - a0) * i / count;
    const r = i % 2 ? radius - depth : radius;
    outline.push([Math.sin(a) * r, Math.cos(a) * r]);
  }
  const positions = [];
  const normals = [];
  const index = [];
  const quad = (a, b, c, d, nx, ny, nz) => {
    const first = positions.length / 3;
    for (const v of [a, b, c, d]) positions.push(...v), normals.push(nx, ny, nz);
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const m = outline.length;
  const edges2 = full ? m : m - 1;
  for (let i = 0; i < edges2; i++) {
    const [x1, z1] = outline[i];
    const [x2, z2] = outline[(i + 1) % m];
    const len = Math.hypot(x2 - x1, z2 - z1) || 1;
    const nx = -(z2 - z1) / len, nz = (x2 - x1) / len;
    quad([x1, y0, z1], [x2, y0, z2], [x2, y1, z2], [x1, y1, z1], nx, 0, nz);
  }
  if (!full) {
    const [xa, za] = outline[m - 1];
    const [xb, zb] = outline[0];
    const len = Math.hypot(xb - xa, zb - za) || 1;
    quad([xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za], -(zb - za) / len, 0, (xb - xa) / len);
  }
  for (const [y, ny] of [[y1, 1], [y0, -1]]) {
    const center = positions.length / 3;
    positions.push(0, y, full ? 0 : (outline[0][1] + outline[m - 1][1]) / 2), normals.push(0, ny, 0);
    for (const [x, z] of outline) positions.push(x, y, z), normals.push(0, ny, 0);
    for (let i = 0; i < (full ? m : m - 1); i++) {
      const a = center + 1 + i, b = center + 1 + (i + 1) % m;
      if (ny > 0) index.push(center, a, b);
      else index.push(center, b, a);
    }
  }
  const geometry = new THREE3.BufferGeometry();
  geometry.setAttribute("position", new THREE3.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new THREE3.BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(index);
  return geometry;
}
var snap = (v) => Math.round(v / PX) * PX;
function buildMasonry(rng, o) {
  const {
    width,
    height,
    depth = 0.6,
    holes = [],
    band = null,
    course = [0.42, 0.66],
    block = [0.5, 1.1],
    bothSides = false,
    soot: sootAmount = -0.24,
    split = Infinity,
    facing = true
  } = o;
  const relief = 0.09;
  const front = depth / 2;
  const core = front - relief;
  const back = -depth / 2;
  const backCore = bothSides ? back + relief : back;
  const sootAt = soot(height * 0.55, height, sootAmount);
  const parts = [];
  const fixed = /* @__PURE__ */ new Set([0, snap(height)]);
  if (band) fixed.add(snap(band.y0)).add(snap(band.y1));
  for (const h of holes) {
    if (h.y0 > 0.01) fixed.add(snap(h.y0));
    if (h.y1 < height - 0.01) fixed.add(snap(h.y1));
  }
  const bounds2 = [...fixed].filter((y) => y >= 0 && y <= height + 1e-6).sort((a, b) => a - b);
  const courses = [0];
  for (let i = 0; i < bounds2.length - 1; i++) {
    const gap = bounds2[i + 1] - bounds2[i];
    const n = Math.max(1, Math.round(gap / rng.range(course[0], course[1])));
    for (let k = 1; k <= n; k++) courses.push(k === n ? bounds2[i + 1] : snap(bounds2[i] + gap * k / n));
  }
  const box3 = (x0, x1, y0, y1, z0, z1, tone) => {
    const n = Math.max(1, Math.ceil((x1 - x0) / split - 1e-6));
    for (let k = 0; k < n; k++) {
      const a = x0 + (x1 - x0) * k / n, b = x0 + (x1 - x0) * (k + 1) / n;
      const g = buildBlock([b - a, y1 - y0, z1 - z0], [(a + b) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
      parts.push(withTone(g, (x, y, z) => tone + sootAt(x, y)));
    }
  };
  for (let c = 0; c < courses.length - 1; c++) {
    const y0 = courses[c], y1 = courses[c + 1];
    const mid = (y0 + y1) / 2;
    const isBand = band && Math.abs(y0 - snap(band.y0)) < 1e-6 && Math.abs(y1 - snap(band.y1)) < 1e-6;
    let spans = [[-width / 2, width / 2]];
    const cut2 = [];
    for (const h of holes) {
      if (mid < h.y0 || mid > h.y1) continue;
      cut2.push(h);
      spans = spans.flatMap(([a, b]) => {
        if (h.x1 <= a || h.x0 >= b) return [[a, b]];
        const out = [];
        if (h.x0 > a) out.push([a, h.x0]);
        if (h.x1 < b) out.push([h.x1, b]);
        return out;
      });
    }
    for (const h of cut2) {
      if (h.depth == null) continue;
      box3(h.x0, h.x1, y0, y1, backCore, front - h.depth, -0.32);
    }
    for (const [a, b] of spans) {
      if (b - a < 1e-3) continue;
      if (isBand) {
        box3(a, b, y0, y1, back, front - PX, -0.12);
        continue;
      }
      box3(a, b, y0, y1, backCore, core, -0.34);
      if (!facing) continue;
      let x = a;
      while (b - x > 1e-3) {
        let len = rng.range(block[0], block[1]);
        if (b - (x + len) < block[0] * 0.6) len = b - x;
        const x1 = Math.min(b, snap(x + len) || b);
        const end = x1 <= x ? b : x1;
        const tone = rng.range(-0.08, 0.08);
        box3(x + PX / 2, end - PX / 2, y0 + PX / 2, y1 - PX / 2, core - 0.01, front, tone);
        if (bothSides) box3(x + PX / 2, end - PX / 2, y0 + PX / 2, y1 - PX / 2, back, backCore + 0.01, rng.range(-0.08, 0.08));
        x = end;
      }
    }
  }
  return { parts, courses, bandFace: front - PX, coreFace: core };
}
function barrelVoussoirs(rng, { radius, length, thickness = 0.4, course = 0.5, block = [0.6, 1.2], soot: sootAmount = -0.26, arc = [0, Math.PI] }) {
  const parts = [];
  const span = arc[1] - arc[0];
  const rows = Math.max(2, Math.round(span * radius / course));
  const gapA = PX / 2 / radius;
  const at = (x, a, r) => new THREE3.Vector3(x, Math.sin(a) * r, Math.cos(a) * r);
  for (let k = 0; k < rows; k++) {
    const a0 = arc[0] + span * k / rows + gapA, a1 = arc[0] + span * (k + 1) / rows - gapA;
    const crown = Math.sin((a0 + a1) / 2);
    let x = -length / 2 - (k % 2 ? rng.range(0.2, block[0]) : 0);
    while (x < length / 2 - 1e-3) {
      const xa = Math.max(-length / 2, x), xb = Math.min(length / 2, x + rng.range(block[0], block[1]));
      if (xb - xa > 0.08) {
        const g = PX / 2;
        const ra = radius, rb = radius + 0.06;
        const corners = [
          at(xa + g, a0, ra),
          at(xb - g, a0, ra),
          at(xb - g, a1, ra),
          at(xa + g, a1, ra),
          at(xa + g, a0, rb),
          at(xb - g, a0, rb),
          at(xb - g, a1, rb),
          at(xa + g, a1, rb)
        ];
        const tone = rng.range(-0.08, 0.08) + sootAmount * crown * crown;
        parts.push(withTone(buildHexahedron(corners, { skip: [1, 2, 3, 4, 5] }), tone));
      }
      x = xb;
    }
  }
  const backing = arcBlock({ r0: radius + 0.02, r1: radius + thickness, a0: arc[0], a1: arc[1], z0: -length / 2, z1: length / 2, segments: Math.max(8, rows) });
  backing.rotateY(-Math.PI / 2);
  parts.push(withTone(backing, -0.45));
  return parts;
}
function domeVoussoirs(rng, { radius, rise, thickness = 0.45, course = 0.7, block = [0.8, 1.4], top = 0.93, arc = null, soot: sootAmount = -0.3 }) {
  const parts = [];
  const elTop = Math.asin(Math.min(0.999, top));
  let meridian = 0;
  for (let i = 0; i < 32; i++) {
    const e0 = elTop * i / 32, e1 = elTop * (i + 1) / 32;
    meridian += Math.hypot(radius * (Math.cos(e1) - Math.cos(e0)), rise * (Math.sin(e1) - Math.sin(e0)));
  }
  const rows = Math.max(3, Math.round(meridian / course));
  const [az0, az1] = arc ?? [0, Math.PI * 2];
  const full = !arc;
  const at = (az, el, grow) => {
    const r = (radius + grow) * Math.cos(el), y = (rise + grow) * Math.sin(el);
    return new THREE3.Vector3(Math.sin(az) * r, y, Math.cos(az) * r);
  };
  const rings = [];
  for (let k = 0; k < rows; k++) {
    const e0 = elTop * k / rows, e1 = elTop * (k + 1) / rows;
    rings.push([radius * Math.cos(e0), rise * Math.sin(e0)]);
    const gapE = PX / 2 / Math.max(rise, 0.5);
    const mid = (e0 + e1) / 2;
    const circ = Math.max(0.5, radius * Math.cos(mid)) * (az1 - az0);
    const count = Math.max(full ? 6 : 3, Math.round(circ / rng.range(block[0], block[1])));
    const step = (az1 - az0) / count;
    const shift = full ? (k % 2 ? 0.5 : 0) * step + rng.range(-0.15, 0.15) * step : 0;
    const gapA = PX / 2 / Math.max(0.3, radius * Math.cos(mid));
    const height = Math.sin(mid);
    for (let i = 0; i < count; i++) {
      const b0 = az0 + shift + step * i + gapA, b1 = az0 + shift + step * (i + 1) - gapA;
      const lo = e0 + gapE, hi = e1 - gapE;
      const corners = [
        at(b0, lo, 0),
        at(b1, lo, 0),
        at(b1, hi, 0),
        at(b0, hi, 0),
        at(b0, lo, 0.06),
        at(b1, lo, 0.06),
        at(b1, hi, 0.06),
        at(b0, hi, 0.06)
      ];
      const tone = rng.range(-0.08, 0.08) + sootAmount * height * height;
      parts.push(withTone(buildHexahedron(corners, { skip: [1, 2, 3, 4, 5] }), tone));
    }
  }
  const bands = Math.max(4, Math.round(rows / 2));
  const slices = Math.max(full ? 12 : 6, Math.round(radius * (az1 - az0) / 1.5));
  for (let k = 0; k < bands; k++) {
    const lo = elTop * k / bands, hi = elTop * (k + 1) / bands;
    for (let i = 0; i < slices; i++) {
      const b0 = az0 + (az1 - az0) * i / slices, b1 = az0 + (az1 - az0) * (i + 1) / slices;
      const g0 = 0.02, g1 = thickness;
      const corners = [at(b0, lo, g0), at(b1, lo, g0), at(b1, hi, g0), at(b0, hi, g0), at(b0, lo, g1), at(b1, lo, g1), at(b1, hi, g1), at(b0, hi, g1)];
      parts.push(withTone(buildHexahedron(corners, { skip: [2, 3, 4, 5] }), -0.45));
    }
  }
  rings.push([radius * Math.cos(elTop), rise * Math.sin(elTop)]);
  return { parts, rings };
}
function glowMixMaterial(colors, { id = 40 } = {}) {
  const ramp = colors.map(([name, level]) => {
    const r = (typeof name === "object" ? name : GLOWS[name] ?? GLOWS.amber).ramp;
    return r[Math.max(0, Math.min(r.length - 1, Math.round(level)))];
  });
  if (ramp.length === 1) ramp.push(ramp[0]);
  const steps = ramp.slice(1).map((_, i) => (i + 1) / ramp.length);
  return createToonMaterial({ ramp, steps, unlit: true, shade: true, emissive: 1e-3, glow: false, outline: false, id });
}
function soot(from, to, amount = -0.22) {
  return (x, y) => amount * THREE3.MathUtils.smoothstep(y, from, to);
}
var toVector = (v) => v?.isVector3 ? v : new THREE3.Vector3(...v ?? [0, 0, 0]);
function beam(a, b, w, h = w, roll = 0, up = new THREE3.Vector3(0, 1, 0)) {
  a = toVector(a);
  b = toVector(b);
  const dir = new THREE3.Vector3().subVectors(b, a);
  const length = dir.length();
  dir.normalize();
  const geometry = buildBlock([w, h, length]);
  const side = new THREE3.Vector3().crossVectors(Math.abs(dir.dot(up)) > 0.99 ? new THREE3.Vector3(1, 0, 0) : up, dir).normalize();
  const top = new THREE3.Vector3().crossVectors(dir, side);
  const basis = new THREE3.Matrix4().makeBasis(side, top, dir);
  geometry.applyMatrix4(new THREE3.Matrix4().makeRotationZ(roll));
  geometry.applyMatrix4(basis);
  geometry.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return geometry;
}
function openBar(a, b, w, h = w) {
  const geometry = beam(a, b, w, h);
  geometry.setIndex(Array.from(geometry.index.array.slice(0, 18)));
  return geometry;
}
function arcBlock({ r0, r1, a0, a1, z0, z1, segments = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 12))) }) {
  const parts = [];
  for (let s = 0; s < segments; s++) {
    const b0 = a0 + (a1 - a0) * s / segments, b1 = a0 + (a1 - a0) * (s + 1) / segments;
    const pts = [[r0, b0], [r1, b0], [r1, b1], [r0, b1]].map(([r, a]) => [Math.cos(a) * r, -Math.sin(a) * r]);
    const g = buildPrism(pts, z0, () => z1);
    g.rotateX(Math.PI / 2);
    parts.push(g);
  }
  return mergeGeometries(parts);
}
function sectorBlock({ r0, r1, b0, b1, y0, y1, segments = Math.max(1, Math.ceil(Math.abs(b1 - b0) * r1 / 1.4)) }) {
  const span = b1 - b0;
  const g = arcBlock({ r0, r1, a0: 0, a1: span, z0: -y1, z1: -y0, segments });
  g.rotateX(Math.PI / 2);
  g.rotateY(b0 - Math.PI / 2 + span);
  return g;
}
function slantPlate(outline, back, front) {
  const g = buildPrism(outline.map(([x, y]) => [x, -y]), back, (x, z) => front(x, -z));
  g.rotateX(Math.PI / 2);
  return g;
}
function straightGlyphRuns(rng, columns, rows = 2) {
  const grid = Array.from({ length: rows }, () => new Uint8Array(columns));
  let col = rng.int(0, 1);
  while (col < columns) {
    const width = Math.min(rng.pick([1, 2, 2, 3, 3]), columns - col);
    const cells = Array.from({ length: rows }, () => new Uint8Array(width));
    if (width === 1 || rng.next() < 0.7) {
      const c = rng.int(0, width - 1);
      const from = rows > 2 ? rng.int(0, 1) : 0;
      const to = rows > 2 ? rows - 1 - rng.int(0, 1) : rows - 1;
      for (let r = from; r <= to; r++) cells[r][c] = 1;
    }
    for (let r = 0; r < rows; r++) {
      if (width > 1 && rng.next() < 0.5) {
        const a = rng.int(0, width - 2);
        const b = rng.int(a + 1, width - 1);
        for (let c = a; c <= b; c++) cells[r][c] = 1;
      }
    }
    let filled = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < width; c++) filled += cells[r][c];
    if (filled === 0) cells[rng.int(0, rows - 1)][rng.int(0, width - 1)] = 1;
    if (filled === rows * width && filled > 2) cells[rng.int(0, rows - 1)][rng.int(0, width - 1)] = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < width; c++) grid[r][col + c] = cells[r][c];
    col += width + (rng.next() < 0.18 ? 2 : 1);
  }
  const runs = [];
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < columns) {
      if (!grid[r][c]) {
        c++;
        continue;
      }
      const start = c;
      while (c < columns && grid[r][c]) c++;
      runs.push([start, r, c - start]);
    }
  }
  return runs;
}
function glyphStrip(rng, { length, rows = 2, style = "straight", pixel = PX, depth = 0.012 }) {
  const parts = [];
  if (style === "straight") {
    const columns = Math.max(1, Math.floor(length / pixel));
    const x0 = -(columns * pixel) / 2;
    for (const [c, r, n] of straightGlyphRuns(rng, columns, rows)) {
      parts.push(buildBlock([n * pixel, pixel, depth], [x0 + (c + n / 2) * pixel, (r + 0.5) * pixel, depth / 2]));
    }
  } else {
    const size = rows * pixel;
    const count = Math.max(1, Math.floor(length / (size + pixel)));
    const x0 = -(count * (size + pixel)) / 2 + (size + pixel) / 2;
    const w = pixel * 0.75;
    const seg = (ax, ay, bx, by) => {
      parts.push(beam([ax, ay, depth / 2], [bx, by, depth / 2], w, depth, 0, new THREE3.Vector3(0, 0, 1)));
    };
    for (let i = 0; i < count; i++) {
      const cx = x0 + i * (size + pixel);
      const cy = size / 2;
      const kind = rng.pick(["dot", "ring", "arc", "arc", "spiral"]);
      const radius = size / 2 - w / 2;
      if (kind === "dot") {
        parts.push(buildBlock([pixel, pixel, depth], [cx, cy, depth / 2], [0, 0, Math.PI / 4]));
        continue;
      }
      const turns = kind === "spiral" ? 1.6 : kind === "ring" ? 1 : 0.5;
      const steps = Math.max(5, Math.round(10 * turns));
      const start = rng.next() * Math.PI * 2;
      let px = null, py = null;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const a = start + t * turns * Math.PI * 2;
        const r = kind === "spiral" ? radius * (0.2 + 0.8 * t) : radius;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (px !== null) seg(px, py, x, y);
        px = x;
        py = y;
      }
      if (kind === "arc") parts.push(buildBlock([pixel * 0.8, pixel * 0.8, depth], [cx, cy, depth / 2]));
    }
  }
  if (parts.length === 0) parts.push(buildBlock([pixel, pixel, depth], [0, pixel / 2, depth / 2]));
  return mergeGeometries(parts);
}
function rivetRow(from, to, { spacing = 0.25, size = PX, depth = PX * 0.6, normal = [0, 0, 1] } = {}) {
  from = toVector(from);
  to = toVector(to);
  const n = toVector(normal).normalize();
  const count = Math.max(1, Math.round(from.distanceTo(to) / spacing) + 1);
  const parts = [];
  const point = new THREE3.Vector3();
  for (let i = 0; i < count; i++) {
    point.lerpVectors(from, to, count === 1 ? 0.5 : i / (count - 1));
    const a = point.clone().addScaledVector(n, -depth / 2);
    const b = point.clone().addScaledVector(n, depth / 2);
    parts.push(beam(a, b, size, size));
  }
  return mergeGeometries(parts);
}
function ring({ radius, height = 2 * PX, y = 0, thickness = PX, segments = 16, facets = true }) {
  return buildLathe(
    [[radius, y], [radius + thickness, y], [radius + thickness, y + height], [radius, y + height]],
    { segments, facets }
  );
}
function squareRing({ size, height = 2 * PX, y = 0, thickness = PX }) {
  const s = size / 2 + thickness / 2;
  const L2 = size + thickness * 2;
  return mergeGeometries([
    buildBlock([L2, height, thickness], [0, y + height / 2, s]),
    buildBlock([L2, height, thickness], [0, y + height / 2, -s]),
    buildBlock([thickness, height, size], [s, y + height / 2, 0]),
    buildBlock([thickness, height, size], [-s, y + height / 2, 0])
  ]);
}
function bulb({ radius = PX, position = [0, 0, 0], segments = 6 } = {}) {
  const geometry = plain(new THREE3.SphereGeometry(radius, segments, Math.max(3, segments - 2)));
  const p = toVector(position);
  geometry.translate(p.x, p.y, p.z);
  return geometry;
}
function faceMatrix(position, normal, spin = 0) {
  const z = toVector(normal).clone().normalize();
  const up = Math.abs(z.y) > 0.99 ? new THREE3.Vector3(0, 0, -1) : new THREE3.Vector3(0, 1, 0);
  const x = new THREE3.Vector3().crossVectors(up, z).normalize();
  const y = new THREE3.Vector3().crossVectors(z, x);
  const m = new THREE3.Matrix4().makeBasis(x, y, z);
  m.multiply(new THREE3.Matrix4().makeRotationZ(spin));
  m.setPosition(toVector(position));
  return m;
}
function dial({ radius = 2 * PX, position = [0, 0, 0], normal = [0, 0, 1], ticks = 8, needle = 0, depth = PX * 0.5 } = {}) {
  const m = faceMatrix(position, normal);
  const disc = plain(new THREE3.CylinderGeometry(radius, radius, depth, Math.max(8, ticks * 2)));
  disc.rotateX(Math.PI / 2);
  disc.translate(0, 0, depth / 2);
  disc.applyMatrix4(m);
  const marks = [];
  const tick2 = Math.max(PX * 0.5, radius * 0.22);
  for (let i = 0; i < ticks; i++) {
    const a = i / ticks * Math.PI * 2;
    const r = radius - tick2 / 2;
    marks.push(buildBlock([tick2 * 0.6, tick2, PX * 0.3], [Math.sin(a) * r, Math.cos(a) * r, depth + PX * 0.15], [0, 0, -a]));
  }
  const l = radius * 0.8;
  if (needle !== null) marks.push(buildBlock([PX * 0.45, l, PX * 0.3], [Math.sin(needle) * l / 2, Math.cos(needle) * l / 2, depth + PX * 0.2], [0, 0, -needle]));
  const markGeometry = mergeGeometries(marks);
  markGeometry.applyMatrix4(m);
  return { face: disc, marks: markGeometry };
}
function lever({ length = 4 * PX, angle = 0, position = [0, 0, 0], normal = [0, 0, 1], width = PX * 0.7 } = {}) {
  const m = faceMatrix(position, normal);
  const tip = new THREE3.Vector3(0, Math.cos(angle) * length, Math.sin(angle) * length + PX * 0.5);
  const rod = mergeGeometries([
    buildBlock([PX * 1.6, PX * 1.2, PX * 0.8], [0, 0, PX * 0.4]),
    beam([0, 0, PX * 0.5], tip, width, width)
  ]);
  rod.applyMatrix4(m);
  const knob = bulb({ radius: PX * 0.9, position: tip, segments: 6 });
  knob.applyMatrix4(m);
  return { rod, knob };
}
function chain(from, to, { sag = 0.1, link: link2 = 0.07, width = PX * 0.8 } = {}) {
  from = toVector(from);
  to = toVector(to);
  const count = Math.max(2, Math.round(from.distanceTo(to) / link2));
  const at = (t) => new THREE3.Vector3().lerpVectors(from, to, t).add(new THREE3.Vector3(0, -4 * sag * t * (1 - t), 0));
  const parts = [];
  for (let i = 0; i < count; i++) {
    const a = at(i / count), b = at((i + 1) / count);
    parts.push(beam(a, b, width, width * 0.5, i % 2 ? Math.PI / 4 : -Math.PI / 4));
  }
  return mergeGeometries(parts);
}
function cable(points, { radius = PX / 2, sides = 4, segments } = {}) {
  const pts = points.map(toVector);
  let length = 0;
  for (let i = 1; i < pts.length; i++) length += pts[i].distanceTo(pts[i - 1]);
  return plain(buildTube(pts, () => radius, { radialSegments: sides, lengthSegments: segments ?? Math.max(4, Math.ceil(length / 0.25)) }));
}
function gearWheel({ teeth = 12, module = 0.022, depth = PX * 0.6, spokes = 4, hub = 0.3 } = {}) {
  const r = teeth * module / 2;
  const outer = r + module * 0.9, root = r - module * 0.9;
  const shape = new THREE3.Shape();
  for (let i = 0; i < teeth; i++) {
    const a0 = i / teeth * Math.PI * 2;
    const da = Math.PI * 2 / teeth;
    const pts = [[root, a0], [outer, a0 + da * 0.12], [outer, a0 + da * 0.48], [root, a0 + da * 0.6]];
    pts.forEach(([rr, a], k) => i === 0 && k === 0 ? shape.moveTo(rr * Math.cos(a), rr * Math.sin(a)) : shape.lineTo(rr * Math.cos(a), rr * Math.sin(a)));
  }
  shape.closePath();
  if (spokes > 0) {
    const rIn = root * 0.72, rHub = Math.max(root * hub, PX * 1.2);
    for (let k = 0; k < spokes; k++) {
      const a0 = k / spokes * Math.PI * 2 + 0.28, a1 = (k + 1) / spokes * Math.PI * 2 - 0.28;
      if (a1 <= a0) continue;
      const hole = new THREE3.Path();
      hole.moveTo(rHub * Math.cos(a0), rHub * Math.sin(a0));
      for (let j = 0; j <= 3; j++) {
        const a = a0 + (a1 - a0) * j / 3;
        hole.lineTo(rIn * Math.cos(a), rIn * Math.sin(a));
      }
      hole.lineTo(rHub * Math.cos(a1), rHub * Math.sin(a1));
      hole.closePath();
      shape.holes.push(hole);
    }
  }
  const disc = plain(new THREE3.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 }));
  const rBoss = Math.max(root * hub, PX * 1.2) * 0.8;
  const boss = plain(new THREE3.CylinderGeometry(rBoss, rBoss, depth * 2.2, 6));
  boss.rotateX(Math.PI / 2);
  boss.translate(0, 0, depth / 2);
  const geometry = mergeGeometries([disc, boss]);
  geometry.userData.radius = r;
  return geometry;
}
function stoneMaterial(entry, { seed = 0, id = 20, grain = 0.06, crease = true } = {}) {
  return createToonMaterial({
    ramp: entry.ramp,
    ink: entry.ink,
    steps: entry.ramp.length === 5 ? [0.3, 0.5, 0.7, 0.9] : [0.32, 0.54, 0.78],
    pattern: "speckle",
    patternParams: [16, grain, 0.2, 1],
    seed,
    crease,
    tone: true,
    id
  });
}
function metalMaterial(entry, { id = 30, crease = true, grain = 0, seed = 0, tone = false, steps } = {}) {
  const five = entry.ramp.length === 5;
  return createToonMaterial({
    ramp: entry.ramp,
    ink: entry.ink,
    steps: steps ?? (five ? [0.28, 0.46, 0.68, 0.9] : [0.3, 0.52, 0.76]),
    pattern: grain > 0 ? "speckle" : "none",
    patternParams: [16, grain, 0.18, 0.5],
    seed,
    crease,
    tone,
    id
  });
}
function glowMaterial(name = "amber", { level = 2, id = 40 } = {}) {
  const ramp = (typeof name === "object" ? name : GLOWS[name] ?? GLOWS.amber).ramp;
  const color = ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(level)))];
  return createToonMaterial({
    ramp: [color, color],
    steps: [0.5],
    unlit: true,
    emissive: level > 0 ? 0.01 : 0,
    glow: false,
    outline: false,
    id
  });
}
function orient(geometry, position, direction) {
  const q = new THREE3.Quaternion().setFromUnitVectors(new THREE3.Vector3(0, 1, 0), toVector(direction).clone().normalize());
  geometry.applyQuaternion(q);
  const p = toVector(position);
  geometry.translate(p.x, p.y, p.z);
  return geometry;
}
var hash2 = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function createFlicker(geometry, bulbs) {
  const shade = geometry.attributes.aShade;
  const current = bulbs.map(() => -1);
  const update = (time) => {
    let changed = false;
    bulbs.forEach((b, i) => {
      let level = b.base;
      if (b.base > 0) {
        const r = hash2(Math.floor(time * 4 + b.phase * 13), b.phase * 91 + i);
        if (r < 0.07) level = b.base - 1;
        else if (r > 0.86) level = Math.min(3, b.base + 1);
      }
      if (level === current[i]) return;
      current[i] = level;
      changed = true;
      shade.array.fill((level + 0.5) / 4, b.start, b.start + b.count);
    });
    if (changed) shade.needsUpdate = true;
    return changed;
  };
  update(0);
  return update;
}
function glowLevels(name) {
  return [0, 1, 2, 3].map((level) => [name, level]);
}
function createRigidParts(geometry, partOf, count) {
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const basePosition = position.array.slice();
  const baseNormal = normal.array.slice();
  const matrices = Array.from({ length: count }, () => new THREE3.Matrix4());
  let first = 0;
  while (first < partOf.length && partOf[first] === 255) first++;
  let last = partOf.length - 1;
  while (last >= first && partOf[last] === 255) last--;
  const apply = () => {
    if (last < first) return;
    const p = position.array, n = normal.array;
    for (let i = first; i <= last; i++) {
      const k = partOf[i];
      if (k === 255) continue;
      const e = matrices[k].elements;
      const x = basePosition[i * 3], y = basePosition[i * 3 + 1], z = basePosition[i * 3 + 2];
      p[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      p[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      p[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = baseNormal[i * 3], ny = baseNormal[i * 3 + 1], nz = baseNormal[i * 3 + 2];
      n[i * 3] = e[0] * nx + e[4] * ny + e[8] * nz;
      n[i * 3 + 1] = e[1] * nx + e[5] * ny + e[9] * nz;
      n[i * 3 + 2] = e[2] * nx + e[6] * ny + e[10] * nz;
    }
    position.addUpdateRange(first * 3, (last - first + 1) * 3);
    normal.addUpdateRange(first * 3, (last - first + 1) * 3);
    position.needsUpdate = true;
    normal.needsUpdate = true;
    geometry.computeBoundingSphere();
  };
  return { matrices, apply };
}
function mergeParts(entries) {
  const partOf = new Uint8Array(entries.reduce((sum, [g]) => sum + g.attributes.position.count, 0));
  let offset = 0;
  for (const [g, k] of entries) {
    partOf.fill(k, offset, offset + g.attributes.position.count);
    offset += g.attributes.position.count;
  }
  return { geometry: mergeToned(entries.map(([g]) => g)), partOf };
}

// src/assets/kit/params.js
function resolveParams(schema, given = {}) {
  const result = {};
  for (const [name, spec] of Object.entries(schema)) {
    let value = given[name] ?? spec.default;
    if (spec.type === "int" || spec.type === "number") {
      value = Number(value);
      if (!Number.isFinite(value)) value = spec.default;
      if (spec.type === "int") value = Math.round(value);
      if (spec.min !== void 0) value = Math.max(spec.min, value);
      if (spec.max !== void 0) value = Math.min(spec.max, value);
    } else if (spec.type === "enum" && !spec.values.includes(value)) {
      value = spec.default;
    } else if (spec.type === "boolean") {
      value = Boolean(value);
    }
    result[name] = value;
  }
  return result;
}

// src/assets/kit/rng.js
function createRng(seed) {
  let state = (Math.floor(seed) ^ 2654435769) >>> 0;
  const next = () => {
    state = state + 1831565813 >>> 0;
    let t = state;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  return {
    /** nombre dans [0, 1[ */
    next,
    /** nombre dans [min, max[ */
    range: (min, max) => min + (max - min) * next(),
    /** entier dans [min, max] */
    int: (min, max) => Math.floor(min + (max - min + 1) * next()),
    /** vrai avec la probabilité donnée */
    chance: (probability) => next() < probability,
    /** élément au hasard */
    pick: (items) => items[Math.floor(next() * items.length)]
  };
}
function createNoise3(seed) {
  const salt = Math.imul(Math.floor(seed) + 1, 668265261);
  const hash = (x, y, z) => {
    let h = Math.imul(x, 2376512323) ^ Math.imul(y, 3625334849) ^ Math.imul(z, 3407524639) ^ salt | 0;
    h = Math.imul(h ^ h >>> 15, 739982445);
    h = Math.imul(h ^ h >>> 12, 695872825);
    return ((h ^ h >>> 15) >>> 0) / 4294967296;
  };
  const fade = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
    const corner = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
    return lerp(
      lerp(lerp(corner(0, 0, 0), corner(1, 0, 0), u), lerp(corner(0, 1, 0), corner(1, 1, 0), u), v),
      lerp(lerp(corner(0, 0, 1), corner(1, 0, 1), u), lerp(corner(0, 1, 1), corner(1, 1, 1), u), v),
      w
    );
  };
}

// src/assets/kit/study-instruments.js
function instrument(meta102, given) {
  const p = resolveParams(meta102.params, given);
  const rng = createRng(p.seed * 7919 + 137);
  const group = new THREE4.Group();
  group.userData.asset = { id: meta102.id, params: p };
  const batches = /* @__PURE__ */ new Map();
  function add(material, geometry, tone = 0, part = 255) {
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push([withTone(geometry, tone), part]);
  }
  function box3(material, size, at, tone, part, rotation) {
    add(material, buildBlock(size, at, rotation), tone, part);
  }
  function finish2(count = 0) {
    const rigs = [];
    let id = 26;
    for (const [key, entries] of batches) {
      entries.sort((a, b) => b[1] - a[1]);
      const { geometry, partOf } = mergeParts(entries);
      const luminous = !METALS[key];
      const material = luminous ? glowMaterial(key, { id }) : metalMaterial(METALS[key], { id, tone: true });
      const mesh = new THREE4.Mesh(geometry, material);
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
  return { p, rng, group, add, box: box3, finish: finish2 };
}
function animate(group, update) {
  const base = group.updateMatrixWorld.bind(group);
  let frame = -1;
  group.updateMatrixWorld = (force) => {
    const next = Math.floor(sharedUniforms.uTime.value * 12);
    if (frame !== next) update(next / 12);
    frame = next;
    base(force);
  };
}
function barrel(profile, at = [0, 0, 0]) {
  return buildLathe(profile, { axis: "z", facets: true, segments: 10 }).translate(...at);
}
var brass = "patinatedBronze";
var dark = "blackenedBrass";
function tripod({ rng, box: box3, add }, height, heavy = false) {
  const phase = rng.range(-0.85, 0.85);
  const joint = Math.min(height * 0.76, 1.28);
  box3(brass, [0.075, height - joint + 0.2, 0.075], [0, (height + joint) / 2 - 0.1, 0], 0.22);
  for (const y of [joint, height - 0.09]) box3(dark, [0.17, 0.1, 0.17], [0, y, 0]);
  for (let i = 0; i < 3; i++) {
    const a = phase + 2 * Math.PI * i / 3;
    const r = heavy ? 0.69 : rng.range(0.39, 0.5);
    const x = r * Math.sin(a), z = r * Math.cos(a);
    const w = heavy ? 0.24 : 0.13;
    box3(dark, [w, w / 2, w], [x, w / 4, z], -0.28);
    add(brass, beam([x, 0.04, z], [0, joint, 0], 0.065), 0.12);
    add(dark, beam([x * 0.74, joint * 0.26 + 0.03, z * 0.74], [0, joint - 0.18, 0], 0.035));
    box3(brass, [0.093, 0.11, 0.093], [x * 0.74, joint * 0.26 + 0.03, z * 0.74], 0.28);
  }
}
function probe({ add, rng }, part) {
  add(brass, beam([0, 0, 0], [0, 0.12, 0.32], 0.06), 0.18, part);
  add(brass, beam([0, 0.12, 0.32], [0, 0, 0.56], 0.06), 0, part);
  add(
    dark,
    barrel([
      [0, -0.05],
      [0.065, -0.05],
      [0.065, 0.05],
      [0, 0.05]
    ]).rotateY(Math.PI / 2).translate(0, 0.12, 0.32),
    0,
    part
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
      [0, 0.68]
    ]),
    0.15,
    part
  );
  add(
    "cyan",
    barrel([
      [0, 0.68],
      [0.075, 0.68],
      [0.06, 0.72],
      [0, 0.71]
    ]),
    0,
    part
  );
  add(
    dark,
    cable(
      [
        [0, 0, 0.44],
        [0, -rng.range(0.16, 0.36), 0.22],
        [0, 0, 0]
      ],
      { radius: 0.023, segments: 9 }
    ),
    -0.2,
    part
  );
}

// src/assets/kit/variation.js
function seedParam(description) {
  return { type: "int", default: 1, min: 0, max: 9999, label: "Graine", description };
}
function choiceParam(label, options, description, defaultValue = Object.keys(options)[0]) {
  const labels = {};
  for (const [value, option] of Object.entries(options)) labels[value] = typeof option === "string" ? option : option.label;
  return { type: "enum", default: defaultValue, values: Object.keys(options), labels, label, description };
}
function stoneParam(description, { only, defaultValue } = {}) {
  return choiceParam("Pierre", pick(STONES, only), description, defaultValue);
}
function glowParam(description, { only, defaultValue } = {}) {
  return choiceParam("Lueur", pick(GLOWS, only), description, defaultValue);
}
function numberParam(label, defaultValue, min, max, description, { step = 0.1, unit } = {}) {
  return { type: "number", default: defaultValue, min, max, step, ...unit ? { unit } : {}, label, description };
}
function variantsOf(name, spec) {
  const values = [spec.default, ...spec.values.filter((value) => value !== spec.default)];
  return values.map((value) => ({ id: value, name: spec.labels?.[value] ?? value, params: { [name]: value } }));
}
function pick(table, only) {
  if (!only) return table;
  return Object.fromEntries(only.map((key) => [key, table[key]]));
}

// src/assets/props/machines/arc-projector.js
var params = {
  seed: seedParam("Pieds, c\xE2ble et \xE9vents du carter."),
  model: choiceParam(
    "Montage",
    { inspection: "Inspection", lantern: "Lanterne \xE0 soufflet", arc: "Lampe \xE0 arc", pole: "Perche \xE0 volets", mast: "M\xE2t lest\xE9" },
    "Tr\xE9pied, perche de 3,5 m ou m\xE2t de 3 m."
  ),
  pitch: numberParam("Inclinaison", -10, -60, 60, "Angle du faisceau au-dessus de l\u2019horizontale.", { step: 5, unit: "\xB0" }),
  beam: choiceParam(
    "\xC9clairage",
    { on: "Faisceau", lens: "Objectif seul", off: "\xC9teint" },
    "C\xF4ne ambre tram\xE9, lentille ou lampe \xE9teinte."
  )
};
var meta = {
  id: "props/machines/arc-projector",
  name: "Projecteur \xE0 arc",
  nameEn: "Arc projector",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Objectif de laiton orientable et c\xF4ne ambre tram\xE9. Inspection, projection, Prisme, Arbre et Porte. ETU-11, E2-02, E3-07, E6-08, E10-06.",
  tags: [
    "projecteur",
    "lampe",
    "arc",
    "lanterne",
    "soufflet",
    "perche",
    "faisceau",
    "projector",
    "spotlight",
    "beam",
    "complexe",
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au sol au centre, face vers +z",
  footprint: { radius: 3.3, height: 4.2 },
  animated: [],
  params,
  variants: variantsOf("model", params.model)
};
function create(given = {}) {
  const kit = instrument(meta, given);
  const { p, rng, box: box3, add, finish: finish2, group } = kit;
  const pole = p.model === "pole", mast = p.model === "mast", lantern = p.model === "lantern";
  const h = pole ? 3.5 : mast ? 3 : lantern ? 1.2 : 1.5;
  if (pole) {
    box3(dark, [0.4, 0.18, 0.4], [0, 0.09, 0]);
    box3(brass, [0.1, h, 0.1], [0, h / 2, 0], 0.1);
    const turns = rng.int(6, 9);
    const spiral = Array.from({ length: turns * 6 + 1 }, (_, i) => [
      0.092 * Math.cos(i * Math.PI / 3),
      0.15 + (h - 0.18) * i / (turns * 6),
      0.092 * Math.sin(i * Math.PI / 3)
    ]);
    add(dark, cable(spiral, { segments: turns * 6, radius: 0.025 }), -0.3);
  } else tripod(kit, h, mast);
  const r = mast ? 0.25 : 0.15;
  const front = lantern ? 0.38 : p.model === "arc" ? 0.3 : 0.2;
  const vents = rng.int(3, 6);
  if (lantern) {
    box3(brass, [0.35, 0.34, 0.34], [0, 0, -0.05], 0.13, 0);
    box3(dark, [0.13, 0.16, 0.13], [0, 0.23, -0.1], 0, 0);
    box3(brass, [0.2, 0.05, 0.2], [0, 0.32, -0.1], 0.22, 0);
    for (let i = 0; i < 6; i++) {
      const w = i % 2 ? 0.22 : 0.28;
      box3(dark, [w, w, 0.04], [0, 0, 0.14 + i * 0.04], i % 2 ? -0.5 : 0.13, 0);
    }
  } else {
    add(
      brass,
      barrel([
        [0, -0.2],
        [r * 0.7, -0.2],
        [r, -0.14],
        [r, front - 0.06],
        [r * 0.88, front],
        [0, front]
      ]),
      0.11,
      0
    );
    for (const s of [-1, 1]) {
      for (let i = 0; i < vents; i++)
        box3(dark, [0.025, r * 0.83, 0.023], [s * r * 0.96, 0, -0.115 + i * 0.22 / vents], -0.45, 0);
      if (pole) box3(brass, [0.03, 0.32, 0.21], [s * 0.2, 0, 0.26], 0.05, 0, [0, s * 0.45, 0]);
      if (p.model === "arc") {
        box3(dark, [0.045, 0.19, 0.055], [0, s * 0.14, 0.17], -0.36, 0);
        box3(brass, [0.17, 0.045, 0.28], [0, s * 0.22, 0.065], 0.15, 0);
      }
    }
  }
  add(
    dark,
    barrel([
      [0, front - 0.04],
      [r, front - 0.04],
      [r, front + 0.03],
      [0, front + 0.03]
    ]),
    0.16,
    0
  );
  add(
    brass,
    barrel([
      [0, front + 0.03],
      [r * 0.8, front + 0.03],
      [r * 0.62, front + 0.055],
      [0, front + 0.056]
    ]),
    p.beam === "off" ? -0.8 : 0.34,
    0
  );
  if (!pole)
    add(
      dark,
      cable(
        [
          [0, 0, -0.17],
          [0, -0.2, -rng.range(0.26, 0.45)],
          [0, -0.39, 0],
          [0, 0, 0]
        ],
        { segments: 12 }
      ),
      -0.25,
      0
    );
  const apply = finish2(1);
  const length = 2.4;
  const lens = barrel([
    [0, 0],
    [r * 0.68, 0],
    [r * 0.55, 0.026],
    [0, 0.027]
  ]);
  const cone = plain(new THREE5.CylinderGeometry(0.49, r * 0.62, length, 10, 8, true)).rotateX(Math.PI / 2).translate(0, 0, length / 2);
  for (const g of [lens, cone]) {
    const pos = g.attributes.position;
    const cover3 = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) cover3[i] = g === lens ? 1 : 0.48 * (1 - pos.getZ(i) / length) ** 2;
    g.setAttribute("aCover", new THREE5.BufferAttribute(cover3, 1));
  }
  const light = new THREE5.Mesh(
    mergeGeometries([lens, cone]),
    createToonMaterial({
      ramp: ["#ffae43", "#ffae43"],
      steps: [0.5],
      unlit: true,
      emissive: 0.01,
      glow: false,
      outline: false,
      dither: true,
      id: 39
    })
  );
  const lensCount = lens.index.count;
  group.add(light);
  function setBeam(mode) {
    light.visible = mode !== "off";
    light.geometry.setDrawRange(0, mode === "on" ? Infinity : lensCount);
  }
  function aim(yaw, pitch) {
    light.rotation.set(-pitch, yaw, 0, "YXZ");
    light.position.set(0, 0, front + 0.054).applyQuaternion(light.quaternion);
    light.position.y += h;
    apply(([head]) => head.makeRotationFromQuaternion(light.quaternion).setPosition(0, h, 0));
  }
  aim(0, THREE5.MathUtils.degToRad(p.pitch));
  setBeam(p.beam);
  group.userData.projector = { aim, setBeam };
  return group;
}

// src/assets/props/machines/braided-cable.js
var braided_cable_exports = {};
__export(braided_cable_exports, {
  create: () => create2,
  createRoute: () => createRoute,
  dispose: () => disposeObject,
  meta: () => meta2,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE6 from "three";
var GAUGES = {
  fine: "Fin (\xD8 6 cm)",
  study: "D'\xE9tude (\xD8 12 cm, \xE9tiquettes)",
  umbilical: "Ombilical (\xD8 18 cm, manchons de laiton)",
  main: "Principal (\xD8 25 cm, colliers de bronze)"
};
var SPEC = {
  fine: { r: 0.03, sides: 4 },
  study: { r: 0.06, sides: 5 },
  umbilical: { r: 0.09, sides: 6 },
  main: { r: 0.125, sides: 8 }
};
var LAYOUTS = { hanging: "Pendu en cha\xEEnette", floor: "Pos\xE9 au sol", bundle: "Faisceau au sol" };
var params2 = {
  seed: seedParam("Change le trac\xE9 (serpentin, fl\xE8che), le nombre de c\xE2bles du faisceau, la boucle de rangement, la place des \xE9tiquettes."),
  gauge: choiceParam("Calibre", GAUGES, "C\xE2ble fin du Sas, c\xE2ble d'\xE9tude, c\xE2ble ombilical de l'Oracle ou c\xE2ble principal du C\u0153ur."),
  layout: choiceParam("Trac\xE9", LAYOUTS, "Pendu entre deux points d'accroche, pos\xE9 au sol, ou faisceau de 3 \xE0 5 c\xE2bles sangl\xE9s."),
  length: numberParam("Longueur", 3, 1, 10, "Distance entre les deux bouts.", { step: 0.5, unit: "m" }),
  height: numberParam("Accroche", 2.2, 0.6, 6, "C\xE2ble pendu : hauteur des deux points d'accroche.", { step: 0.1, unit: "m" })
};
var meta2 = {
  id: "props/machines/braided-cable",
  name: "C\xE2bles tress\xE9s",
  nameEn: "Braided cables",
  category: "props",
  subcategory: "machines",
  description: "C\xE2bles de tissu goudronn\xE9 du Complexe, \xE0 connecteurs de bronze : fin, d'\xE9tude (\xE9tiquettes claires), ombilical (manchons de laiton) ou principal (colliers de bronze) ; pendus en cha\xEEnette, pos\xE9s au sol ou en faisceau sangl\xE9 avec une boucle de rangement. Tra\xE7ables par points de passage (createRoute). Fiches SAS-11, ETU-07, COE-14, ORA-11.",
  tags: [
    "c\xE2ble",
    "c\xE2bles",
    "faisceau",
    "gaine",
    "tissu goudronn\xE9",
    "connecteur",
    "manchon",
    "\xE9tiquette",
    "le complexe",
    "complexe",
    "ancien-tech",
    "r\xE9seau",
    "instruments",
    "int\xE9rieur",
    "cable",
    "cables",
    "cable bundle",
    "braided",
    "tarred cloth",
    "connector",
    "sleeve",
    "label",
    "ancient complex",
    "ancient-tech",
    "network",
    "wiring",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-17",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au milieu du trac\xE9 ; les bouts sont en x = \xB1longueur/2",
  footprint: { radius: 1.9, height: 2.6 },
  animated: [],
  params: params2,
  variants: variantsOf("layout", params2.layout)
};
function buildCables(paths, p, rng, { coil = false } = {}) {
  const { r, sides } = SPEC[p.gauge];
  const fabricParts = [];
  const bronzeParts = [];
  paths.forEach((points, index) => {
    let pts = points;
    if (coil && index === 0) {
      const end = pts[pts.length - 1];
      const dir = new THREE6.Vector3().subVectors(end, pts[pts.length - 2]).setY(0).normalize();
      const side = new THREE6.Vector3(-dir.z, 0, dir.x);
      const R3 = 0.22 + r * 2;
      const center = end.clone().addScaledVector(side, R3);
      const a0 = Math.atan2(end.z - center.z, end.x - center.x);
      pts = pts.slice(0, -1);
      for (let k = 0; k <= 18; k++) {
        const a = a0 + k / 18 * Math.PI * 3;
        const rr = R3 * (1 - k * 0.012);
        pts.push(new THREE6.Vector3(center.x + Math.cos(a) * rr, r + (k > 10 ? r * 1.6 : 0), center.z + Math.sin(a) * rr));
      }
    }
    const curve = new THREE6.CatmullRomCurve3(pts, false, "centripetal");
    const length = curve.getLength();
    const samples = Math.max(8, Math.ceil(length / 0.12));
    const along = curve.getSpacedPoints(samples);
    fabricParts.push(withTone(cable(along, { radius: r, sides, segments: samples }), (x, y, z, nx, ny) => ny < -0.2 ? -0.08 : 0));
    const ends = coil && index === 0 ? [0] : [0, 1];
    for (const t of ends) {
      const at = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).multiplyScalar(t === 0 ? -1 : 1);
      const L2 = Math.max(0.1, r * 2.5);
      const body = buildBlock([r * 2 + PX, L2, r * 2 + PX], [0, L2 / 2, 0]);
      bronzeParts.push(orient(body, at, tangent));
      const pin = buildBlock([r, PX * 2, r], [0, L2 + PX, 0]);
      bronzeParts.push(withTone(orient(pin, at, tangent), -0.2));
      bronzeParts.push(withTone(orient(ring({ radius: r, height: PX * 1.2, y: -PX, thickness: PX * 0.7, segments: Math.max(6, sides) }), at, tangent), 0.15));
    }
    const every = p.gauge === "umbilical" ? 0.8 : p.gauge === "main" ? 0.6 : p.gauge === "study" ? 1.1 : 0;
    if (every > 0) {
      const offset = rng.range(0.2, every);
      for (let s = offset; s < length - 0.25; s += every) {
        const t = s / length;
        const at = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t);
        if (p.gauge === "study") {
          const label = buildBlock([PX * 1.6, PX * 2, PX * 0.6], [0, 0, r + PX * 0.3]);
          label.applyMatrix4(new THREE6.Matrix4().lookAt(new THREE6.Vector3(), tangent, new THREE6.Vector3(0, 1, 0)));
          label.translate(at.x, at.y + r * 0.4, at.z);
          bronzeParts.push(withTone(label, 0.7));
        } else {
          const brass2 = p.gauge === "umbilical";
          const g = ring({ radius: r, height: brass2 ? 0.1 : PX * 2, y: brass2 ? -0.05 : -PX, thickness: brass2 ? PX * 0.9 : PX * 0.8, segments: Math.max(6, sides) });
          bronzeParts.push(withTone(orient(g, at, tangent), brass2 ? 0.3 : 0));
        }
      }
    }
  });
  return { fabricParts, bronzeParts };
}
function assemble(fabricParts, bronzeParts, p) {
  const group = new THREE6.Group();
  group.name = meta2.name;
  const fabric = new THREE6.Mesh(
    mergeToned(fabricParts),
    createToonMaterial({ ramp: FABRICS.tarredLeather.ramp, ink: FABRICS.tarredLeather.ink, steps: [0.3, 0.55, 0.8], pattern: "speckle", patternParams: [16, 0.06, 0.18, 0.5], tone: true, id: 30 })
  );
  fabric.name = "cables";
  fabric.castShadow = true;
  fabric.receiveShadow = true;
  group.add(fabric);
  if (bronzeParts.length) {
    const bronze = new THREE6.Mesh(mergeToned(bronzeParts), metalMaterial(METALS.patinatedBronze, { id: 31, tone: true }));
    bronze.name = "fittings";
    bronze.castShadow = true;
    group.add(bronze);
  }
  group.userData.asset = { id: meta2.id, params: p };
  return group;
}
function createRoute(points, given = {}) {
  const p = resolveParams(meta2.params, given);
  const pts = points.map((v) => v.isVector3 ? v.clone() : new THREE6.Vector3(...v));
  const { fabricParts, bronzeParts } = buildCables([pts], p, createRng(p.seed * 104729 + 71));
  return assemble(fabricParts, bronzeParts, p);
}
function create2(given = {}) {
  const p = resolveParams(meta2.params, given);
  const shape = createRng(p.seed * 7919 + 17);
  const fittings = createRng(p.seed * 104729 + 71);
  const { r } = SPEC[p.gauge];
  const L2 = p.length;
  const paths = [];
  let coil = false;
  let straps = [];
  if (p.layout === "hanging") {
    const sag = L2 * shape.range(0.12, 0.22);
    const lean = shape.range(-0.15, 0.15);
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      pts.push(new THREE6.Vector3(-L2 / 2 + L2 * t, p.height + lean * (t - 0.5) - 4 * sag * t * (1 - t), 0));
    }
    paths.push(pts);
  } else {
    const a1 = shape.range(0.12, 0.3), f1 = shape.range(0.6, 1.4), ph1 = shape.range(0, 6.28);
    const a2 = shape.range(0.03, 0.1), f2 = shape.range(2, 3.5), ph2 = shape.range(0, 6.28);
    const wave = (x) => a1 * Math.sin(x * f1 + ph1) + a2 * Math.sin(x * f2 + ph2);
    const count = p.layout === "bundle" ? shape.int(3, 5) : 1;
    const gap = r * 2 + PX * 0.5;
    const steps = Math.max(8, Math.ceil(L2 / 0.25));
    for (let c = 0; c < count; c++) {
      const offset = (c - (count - 1) / 2) * gap;
      const jitter = shape.range(-1, 1) * 0.04;
      const pts = [];
      for (let k = 0; k <= steps; k++) {
        const x = -L2 / 2 + L2 * k / steps;
        const lift = c % 2 && count > 3 ? r * 0.8 : 0;
        pts.push(new THREE6.Vector3(x, r + lift, wave(x) + offset + jitter * Math.sin(x * 3 + c)));
      }
      paths.push(pts);
    }
    if (p.layout === "bundle") {
      coil = shape.chance(0.75);
      straps = [];
      for (let s = -L2 / 2 + 0.5; s < L2 / 2 - 0.4; s += 0.8) straps.push(s);
      const width = count * gap + PX;
      for (const x of straps) {
        const z = wave(x);
        const slope = Math.atan2(wave(x + 0.05) - wave(x - 0.05), 0.1);
        const band = buildBlock([PX * 1.5, r * 2 + PX * 1.5 + (count > 3 ? r * 0.8 : 0), width], [0, 0, 0]);
        band.rotateY(-slope);
        band.translate(x, r + (count > 3 ? r * 0.4 : 0), z);
        paths.straps = paths.straps ?? [];
        paths.straps.push(band);
      }
    }
  }
  const { fabricParts, bronzeParts } = buildCables(paths, p, fittings, { coil });
  for (const band of paths.straps ?? []) fabricParts.push(withTone(band, 0.12));
  return assemble(fabricParts, bronzeParts, p);
}

// src/assets/buildings/structure/vault-shell.js
var vault_shell_exports = {};
__export(vault_shell_exports, {
  create: () => create3,
  dispose: () => disposeObject,
  meta: () => meta3,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE7 from "three";
var SHAPES = { dome: "D\xF4me (coupole)", barrel: "Berceau (nef)" };
var VIEWS = { section: "En coupe (moiti\xE9 du fond)", full: "Enti\xE8re" };
var GLYPHS = { lit: "Allum\xE9s", dim: "En veille", off: "\xC9teints" };
var LEVELS = { lit: 2, dim: 1, off: 0 };
var params3 = {
  seed: seedParam("Change l'appareil des voussoirs (longueur et ton des pierres, d\xE9calage des joints), les glyphes de la corniche, les nervures ab\xEEm\xE9es."),
  shape: choiceParam("Forme", SHAPES, "D\xF4me sur plan rond (C\u0153ur, Oracle, Orrery, Rotonde) ou vo\xFBte en berceau sur plan rectangulaire (salle de la Porte)."),
  radius: numberParam("Rayon", 7, 3, 13, "Rayon du d\xF4me (au nu des murs), ou demi-port\xE9e du berceau.", { step: 0.5, unit: "m" }),
  rise: numberParam("Fl\xE8che", 2.5, 1, 13, "D\xF4me : hauteur de la naissance au sommet (\xE9gale au rayon : plein cintre ; moins : surbaiss\xE9). Le berceau est toujours plein cintre.", { step: 0.5, unit: "m" }),
  length: numberParam("Longueur", 26, 4, 30, "Berceau : longueur de la nef.", { step: 1, unit: "m" }),
  ribs: { type: "int", default: 8, min: 0, max: 16, label: "Nervures", description: "Nombre de nervures de bronze (m\xE9ridiens du d\xF4me ; arcs doubleaux du berceau)." },
  view: choiceParam("Vue", VIEWS, "En coupe : seulement la moiti\xE9 du fond, pour voir l'intrados de dehors ; enti\xE8re : pour un monde (masqu\xE9e en vue en coupe)."),
  glyphs: choiceParam("Glyphes", GLYPHS, "Les lignes de glyphes de la corniche : allum\xE9es, en veille ou \xE9teintes."),
  glow: glowParam("Couleur des glyphes de la corniche."),
  stone: stoneParam("Pierre de la vo\xFBte.", { only: ["blackBasalt", "smoked"] })
};
var meta3 = {
  id: "buildings/structure/vault-shell",
  name: "Coque de vo\xFBte",
  nameEn: "Vault shell",
  category: "buildings",
  subcategory: "structure",
  description: "Vo\xFBte appareill\xE9e des grandes salles du Complexe, pos\xE9e \xE0 la naissance : intrados en voussoirs de basalte (suie vers le haut), nervures de bronze, corniche \xE0 lignes de glyphes, cl\xE9 de bronze au sommet. D\xF4me r\xE9glable (Rotonde surbaiss\xE9e, C\u0153ur, Oracle, Orrery) ou berceau (nef de la salle de la Porte) ; en coupe pour la regarder, enti\xE8re pour un monde ; points d'accroche des lustres. D\xF4mes de E7, E8, E9, berceau de E10.",
  tags: [
    "vo\xFBte",
    "d\xF4me",
    "coupole",
    "berceau",
    "nef",
    "voussoirs",
    "nervures",
    "cl\xE9 de vo\xFBte",
    "corniche",
    "plafond",
    "bronze",
    "basalte",
    "glyphes",
    "salle ronde",
    "le complexe",
    "complexe",
    "ancien-tech",
    "int\xE9rieur",
    "vault",
    "dome",
    "cupola",
    "barrel vault",
    "nave",
    "ribs",
    "keystone",
    "cornice",
    "ceiling",
    "basalt",
    "glyphs",
    "round hall",
    "ancient complex",
    "ancient-tech",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-12-11",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au centre, \xE0 la naissance de la vo\xFBte (le monde la pose au sommet des murs) ; d\xF4me de r\xE9volution autour de y ; berceau d'axe x ; en coupe, c'est la moiti\xE9 du c\xF4t\xE9 \u2212z (et \u2212x pour le d\xF4me) qui reste",
  footprint: { radius: 7.3, height: 2.7 },
  animated: [],
  params: params3,
  variants: [
    { id: "rotunda", name: "Coupole de la Rotonde (\xD8 14, surbaiss\xE9e)", params: { shape: "dome", radius: 7, rise: 2.5, ribs: 12 } },
    { id: "heart", name: "D\xF4me du C\u0153ur (\xD8 14)", params: { shape: "dome", radius: 7, rise: 5, ribs: 12 } },
    { id: "oracle", name: "D\xF4me de l'Oracle (\xD8 20)", params: { shape: "dome", radius: 10, rise: 6, ribs: 8 } },
    { id: "orrery", name: "D\xF4me de l'Orrery (\xD8 16)", params: { shape: "dome", radius: 8, rise: 7, ribs: 8 } },
    { id: "gate", name: "Berceau de la salle de la Porte (18 \xD7 26 m)", params: { shape: "barrel", radius: 9, length: 26, ribs: 6 } }
  ]
};
function create3(given = {}) {
  const p = resolveParams(meta3.params, given);
  const stone = STONES[p.stone];
  const rng = createRng(p.seed * 7919 + 17);
  const glyphRng = createRng(p.seed * 15485863 + 3);
  const R3 = p.radius;
  const half2 = p.view === "section";
  const stoneParts = [];
  const metalParts = [];
  const glowParts = [];
  const hooks = [];
  const course = THREE7.MathUtils.clamp(R3 * 0.11, 0.6, 1.1);
  const block = [course * 1.2, course * 2.1];
  const thickness = 0.5;
  const cornice = { h: 0.32, out: 0.22 };
  let crown;
  if (p.shape === "dome") {
    const rise = Math.min(p.rise, R3 * 1.2);
    crown = rise;
    const arc = half2 ? [Math.PI * 0.75, Math.PI * 1.75] : null;
    const top = 0.98;
    const shell = domeVoussoirs(rng, { radius: R3, rise, thickness, course, block, top, arc });
    stoneParts.push(...shell.parts);
    const [az0, az1] = arc ?? [0, Math.PI * 2];
    const at = (az, el, grow = 0) => {
      const r = (R3 + grow) * Math.cos(el), y = (rise + grow) * Math.sin(el);
      return new THREE7.Vector3(Math.sin(az) * r, y, Math.cos(az) * r);
    };
    const elTop = Math.asin(top);
    const ribCount = p.ribs;
    for (let i = 0; i < ribCount; i++) {
      const az = i / ribCount * Math.PI * 2 + Math.PI / ribCount;
      if (half2 && !inArc(az, az0, az1)) continue;
      const broken = rng.chance(0.12);
      const steps = 8;
      for (let k = 0; k < steps; k++) {
        if (broken && k === 4) continue;
        const e0 = elTop * k / steps, e1 = elTop * (k + 1) / steps;
        const a = at(az, e0, -0.06), b = at(az, e1, -0.06);
        const n = at(az, (e0 + e1) / 2, 0).normalize();
        metalParts.push(withTone(beam(a, b, 0.24, 0.1, 0, n), -0.12 * Math.sin((e0 + e1) / 2)));
      }
    }
    const keyR = R3 * Math.cos(elTop) + 0.25;
    const keyY = rise * top;
    if (!half2) {
      metalParts.push(withTone(buildLathe([[0, keyY - 0.12], [keyR, keyY - 0.12], [keyR, keyY + 0.15], [0, keyY + 0.3]], { segments: 16, facets: true }), -0.35));
      metalParts.push(withTone(buildLathe([[0, keyY - 0.45], [0.18, keyY - 0.4], [0.24, keyY - 0.12], [0, keyY - 0.12]], { segments: 8, facets: true }), 0.15));
    } else {
      const g = sectorBlock({ r0: 0, r1: keyR, b0: az0, b1: az1, y0: keyY - 0.12, y1: keyY + 0.15, segments: 8 });
      metalParts.push(withTone(g, -0.1));
    }
    hooks.push(new THREE7.Vector3(0, keyY - 0.45, 0));
    for (let i = 0; i < 3; i++) {
      const az = i / 3 * Math.PI * 2 + Math.PI / 6;
      const r = R3 * 0.5;
      hooks.push(new THREE7.Vector3(Math.sin(az) * r, rise * Math.sqrt(1 - 0.25) - 0.1, Math.cos(az) * r));
    }
    const pieces = Math.max(6, Math.round(R3 * (az1 - az0) / 1.4));
    for (let i = 0; i < pieces; i++) {
      const b0 = az0 + (az1 - az0) * i / pieces, b1 = az0 + (az1 - az0) * (i + 1) / pieces;
      stoneParts.push(withTone(sectorBlock({ r0: R3 - cornice.out, r1: R3 + 0.1, b0: b0 + 2e-3, b1: b1 - 2e-3, y0: -cornice.h, y1: 0, segments: 1 }), (x, y, z, nx, ny) => ny < -0.5 ? -0.25 : rng.range(0.02, 0.1)));
    }
    const strips = Math.max(3, Math.round(R3 * (az1 - az0) / 3.2));
    for (let i = 0; i < strips; i++) {
      const b = az0 + (az1 - az0) * (i + 0.5) / strips;
      const strip = glyphStrip(glyphRng, { length: 1.1, rows: 2 });
      strip.translate(0, -cornice.h / 2 - PX, 0);
      strip.rotateY(Math.PI);
      strip.translate(0, 0, R3 - cornice.out - 5e-3);
      strip.rotateY(b);
      glowParts.push(strip);
    }
  } else {
    const L2 = p.length;
    crown = R3;
    const arc = half2 ? [Math.PI / 2, Math.PI] : [0, Math.PI];
    stoneParts.push(...barrelVoussoirs(rng, { radius: R3, length: L2, thickness, course, block, arc }));
    for (let i = 0; i < p.ribs; i++) {
      const x = -L2 / 2 + L2 * (i + 0.5) / p.ribs;
      const g = arcBlock({ r0: R3 - 0.1, r1: R3 + 0.02, a0: arc[0], a1: arc[1], z0: -0.16, z1: 0.16, segments: half2 ? 10 : 20 });
      g.rotateY(-Math.PI / 2);
      g.translate(x, 0, 0);
      metalParts.push(withTone(g, -0.1));
      hooks.push(new THREE7.Vector3(x, R3 - 0.2, 0));
    }
    for (const side of half2 ? [-1] : [-1, 1]) {
      stoneParts.push(withTone(buildBlock([L2, cornice.h, cornice.out + 0.1], [0, -cornice.h / 2, side * (R3 - cornice.out / 2 + 0.05)]), (x, y, z, nx, ny) => ny < -0.5 ? -0.25 : 0.06));
      for (let x = -L2 / 2 + 1.6; x < L2 / 2 - 1; x += 3.2) {
        const strip = glyphStrip(glyphRng, { length: 1.1, rows: 2 });
        strip.translate(x, -cornice.h / 2 - PX, 0);
        if (side > 0) strip.rotateY(Math.PI);
        strip.translate(0, 0, side * (R3 - cornice.out - 5e-3));
        glowParts.push(strip);
      }
    }
  }
  const group = new THREE7.Group();
  group.name = meta3.name;
  const stoneMesh = new THREE7.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: rng.int(0, 96), id: 20, grain: 0.06 }));
  stoneMesh.name = "vault";
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  if (metalParts.length) {
    const metal = new THREE7.Mesh(mergeToned(metalParts), metalMaterial(METALS.patinatedBronze, { id: 22, tone: true }));
    metal.name = "ribs";
    metal.castShadow = true;
    group.add(metal);
  }
  if (glowParts.length) {
    const glyphs = new THREE7.Mesh(mergeToned(glowParts), glowMaterial(p.glow, { level: LEVELS[p.glyphs], id: 21 }));
    glyphs.name = "glyphs";
    group.add(glyphs);
  }
  group.userData.asset = { id: meta3.id, params: p };
  group.userData.vault = { shape: p.shape, radius: R3, rise: p.shape === "dome" ? crown : R3, crown, hooks };
  return group;
}
var inArc = (az, a0, a1) => {
  const t = ((az - a0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  return t <= a1 - a0;
};

// src/assets/buildings/structure/trial-dais.js
var trial_dais_exports = {};
__export(trial_dais_exports, {
  create: () => create4,
  dispose: () => disposeObject,
  meta: () => meta4,
  setWind: () => setWind,
  tick: () => tick
});

// src/assets/kit/study-workshop.js
import * as THREE8 from "three";
function studyMeta(id, name, nameEn, radius, height, description, options, axis = "model", animated = [], extra = {}) {
  const [category, subcategory] = id.split("/");
  const params66 = {
    seed: seedParam("Patine, irr\xE9gularit\xE9s et d\xE9tails de fabrication."),
    [axis]: choiceParam({ state: "\xC9tat", lock: "Verrou" }[axis] || "Mod\xE8le", options, description),
    ...extra
  };
  return {
    id,
    name,
    nameEn,
    category,
    subcategory,
    version: 1,
    added: "2026-12-15",
    description,
    tags: [
      name.toLowerCase(),
      nameEn.toLowerCase(),
      subcategory,
      "complexe",
      "\xE9tude",
      "int\xE9rieur",
      "ancient complex",
      "indoor",
      "procedural"
    ],
    biomes: ["interior"],
    units: "1 unit\xE9 = 1 m\xE8tre, origine \xE0 la base, face vers +z",
    footprint: { radius, height },
    animated,
    params: params66,
    variants: variantsOf(axis, params66[axis])
  };
}
var palettes = {
  stone: ["#121424", "#242735", "#424556", "#686b75", "#9b938a"],
  ivory: ["#55463e", "#897466", "#c2b9a2", "#e4dfcd", "#fff9e5"],
  jade: ["#14262a", "#235354", "#568c79", "#95cbb0", "#daf4cf"],
  jasper: ["#200f21", "#51202b", "#953c36", "#cf6541", "#efae65"],
  wood: ["#231322", "#492631", "#743e2b", "#b27348", "#efca90"],
  silver: ["#121627", "#2a3146", "#53617b", "#9eb5bf", "#e9f6fc"]
};
var relics = {
  "phase-prism": [41, "silver", ["#273453", "#6b89a5", "#a5d6e5", "#e6eef2", "#ffffff"]],
  "resonant-hammer": [42, "silver", ["#101320", "#303747", "#80736a", "#d7bb84", "#fff2c8"]],
  "artisan-automaton": [43, "jade", ["#123436", "#376659", "#62947f", "#8fb5a0", "#d3ede4"]],
  "memory-tree": [44, "wood", ["#221429", "#46222c", "#6b3f2e", "#b37450", "#e7ba95"]],
  "the-heart": [45, "stone", ["#070812", "#0e1014", "#1d2334", "#3b4464", "#8799ad"]],
  oracle: [46, "jasper", ["#2c121c", "#5a1d28", "#962e28", "#df643d", "#ffac67"]],
  "dome-orrery": [47, "silver", ["#111024", "#2a2d33", "#424964", "#8e9dbd", "#e1e9fa"]],
  "coordinate-stele": [48, "ivory", ["#524342", "#948474", "#c7b69a", "#ebe3c6", "#fffbea"]],
  "alignment-circle": [49, "ivory", ["#5d4031", "#9d784c", "#cebc99", "#efe6cf", "#fffbec"]]
};
var gold = ["#583323", "#945224", "#cb8d3d", "#ebc570", "#fff1b1"];
var rose = ["#562322", "#933a30", "#c06745", "#e4a178", "#ffe1b3"];
function workshop(meta102, given) {
  const kit = instrument(meta102, given);
  const { add, box: box3, rng, p, group, finish: finish2 } = kit;
  const sides = [-1, 1], tau = 2 * Math.PI;
  const wear = rng.range(0.94, 1.06);
  function radial(n, fn, start = 0) {
    for (let i = 0; i < n; i++) {
      const a = start + tau * i / n;
      fn(a, Math.sin(a), Math.cos(a), i);
    }
  }
  function rod(m, a, b, w, t = 0, k) {
    add(m, beam(a, b, w), t, k);
  }
  function lathe(m, profile, at = [0, 0, 0], tone = 0, k, n = 12, tilt = 0) {
    add(
      m,
      buildLathe(profile, { segments: n, facets: true }).rotateX(tilt).translate(...at),
      tone,
      k
    );
  }
  function drum2(m, r, h, y, t = 0, k, n = 12, x = 0, z = 0) {
    lathe(
      m,
      [
        [0, 0],
        [r, 0],
        [r, h],
        [0, h]
      ],
      [x, y, z],
      t,
      k,
      n
    );
  }
  function hoop(m, r, w, h, y, t = 0, k, n = 24, tilt = 0, x = 0, z = 0) {
    add(
      m,
      ring({ radius: r - w, thickness: w, height: h, y: -h / 2, segments: n }).rotateX(tilt).translate(x, y, z),
      t,
      k
    );
  }
  function gem(m, x, y, z, r, t = 0, k, h = r * 2) {
    add(m, buildGem({ radius: r, length: h, position: new THREE8.Vector3(x, y, z) }), t, k);
  }
  function complete(count = 0, pose) {
    const apply = finish2(count);
    for (const mesh of group.children) {
      const relic2 = relics[meta102.id.split("/").pop()];
      const ramp = relic2 && mesh.name === relic2[1] ? relic2[2] : relic2 && mesh.name === brass ? relic2[0] === 43 ? rose : gold : palettes[mesh.name];
      if (ramp) {
        mesh.material.dispose();
        mesh.material = createToonMaterial({
          ramp,
          steps: [0.23, 0.43, 0.65, 0.85],
          tone: true,
          id: relic2?.[0] ?? 31,
          outline: !!relic2
        });
        mesh.castShadow = mesh.receiveShadow = true;
      }
    }
    if (pose) animate(group, (time) => apply((matrices) => pose(matrices, time)));
    return group;
  }
  return { ...kit, complete, radial, rod, lathe, drum: drum2, hoop, gem, sides, tau, wear, brass, dark };
}

// src/assets/buildings/structure/trial-dais.js
var meta4 = studyMeta(
  "buildings/structure/trial-dais",
  "Socle d\u2019essai",
  "Trial dais",
  3.72,
  0.9,
  "Degr\xE9s de basalte ceintur\xE9s de bronze, balises grav\xE9es ou cales de l\u2019arche.",
  { tree: "Octogone", oracle: "Tribune", gate: "Embase" },
  "model",
  []
);
function create4(given = {}) {
  const { p, rng, box: box3, complete, radial, drum: drum2, hoop, sides, wear, brass: brass2 } = workshop(meta4, given);
  if (p.model === "gate") {
    box3("stone", [7, 0.9, 2.4], [0, 0.45, 0]);
    for (const s of sides)
      for (const v of sides) box3(brass2, [0.32 * wear, 0.91, 2.42], [s * (2.5 + 0.6 * v), 0.455, 0], 0.12);
  } else {
    const tree = p.model === "tree", r = tree ? 1.7 : 3, n = tree ? 8 : 32;
    for (let i = 0; i < (tree ? 2 : 3); i++) {
      const h = tree ? 0.25 : 0.2, R3 = r - i * 0.23;
      drum2("stone", R3, h, h * i, 0, 255, n);
      hoop(brass2, R3 + 0.012, 0.05, 0.04, h * (i + 1) - 0.04, 0.22, 255, n);
    }
    radial(
      n,
      (a, x, z) => box3(
        "amber",
        [0.05, 0.012, rng.range(0.06, 0.17)],
        [x * (r - 0.18), tree ? 0.252 : 0.203, z * (r - 0.18)],
        0,
        255,
        [0, a, 0]
      )
    );
  }
  return complete();
}

// src/assets/buildings/structure/complex-door.js
var complex_door_exports = {};
__export(complex_door_exports, {
  create: () => create5,
  dispose: () => disposeObject,
  meta: () => meta5,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE9 from "three";
var TRAVEL = 1.25;
var params4 = {
  seed: seedParam("Appareil du basalte, patine du bronze et dessin des glyphes."),
  model: choiceParam(
    "Mod\xE8le",
    {
      standard: "Transit",
      study: "Acc\xE8s num\xE9rot\xE9",
      double: "Grand sas",
      link: "Liaison radiale",
      emergency: "\xC9vacuation"
    },
    "Passage de 1,4 m ou 3 m de large."
  ),
  state: choiceParam(
    "\xC9tat",
    { closed: "Ferm\xE9e", open: "Ouverte", cycle: "Cycle automatique" },
    "D\xE9verrouillage, coulissement dans le mur et fermeture."
  ),
  number: { type: "int", default: 1, min: 1, max: 10, label: "Secteur", description: "Num\xE9ro lumineux de la salle." },
  glyphs: choiceParam(
    "\xC9clairage",
    { lit: "Actif", dim: "Veille", off: "\xC9teint" },
    "Intensit\xE9 des glyphes ambre, comme sur les murs."
  ),
  height: numberParam("Hauteur du mur", 5, 4, 8, "Hauteur du module, avec un minimum de 5,7 m pour le grand sas.", {
    step: 0.5,
    unit: "m"
  })
};
var meta5 = {
  id: "buildings/structure/complex-door",
  name: "Porte du Complexe",
  nameEn: "Complex sliding door",
  category: "buildings",
  subcategory: "structure",
  description: "Deux vantaux de bronze patin\xE9 coulissent dans un encadrement de basalte. Le bandeau de glyphes ambre prolonge celui du mur. Les deux moiti\xE9s du sceau se s\xE9parent avant l\u2019ouverture et se rejoignent \xE0 la fermeture.",
  tags: [
    "porte",
    "sas",
    "coulissante",
    "basalte",
    "bronze",
    "glyphes",
    "ambre",
    "m\xE9daillon",
    "verrou",
    "le complexe",
    "anim\xE9",
    "pilotable",
    "int\xE9rieur",
    "door",
    "sliding door",
    "glyphs",
    "airlock",
    "indoor",
    "animated"
  ],
  biomes: ["interior"],
  version: 3,
  added: "2026-11-17",
  units: "1 unit\xE9 = 1 m\xE8tre. Origine au sol, au centre du passage. Les panneaux coulissent suivant x.",
  footprint: { radius: 2.1, height: 5.7 },
  animated: ["door", "glow"],
  params: params4,
  variants: variantsOf("model", params4.model)
};
var FIXED = 255;
function create5(given = {}) {
  const p = resolveParams(params4, given), rng = createRng(p.seed + 7429);
  const big = p.model === "double" || p.model === "link";
  const ow = big ? 3 : 1.4, oh = big ? 5 : 2.8, half2 = ow / 2, width = big ? 4 : 2;
  const H2 = Math.max(oh + 0.7, p.height), jamb = (width - ow) / 2, scale = big ? 1.55 : 1;
  const metal = [], lightParts = [];
  const box3 = (w, h, d, x, y, z, tone, k = FIXED) => metal.push([withTone(buildBlock([w, h, d], [x, y, z]), tone), k]);
  function inscription(x, y, z, length, k = FIXED) {
    const columns = Math.floor(length / PX);
    const face = Math.sign(z);
    const runs = straightGlyphRuns(rng, columns, 2);
    const quads = runs.map(([col, row, n]) => ({
      position: [x + face * (col + (n - columns) / 2) * PX, y + (row - 0.5) * PX, z + face * 0.012],
      size: [n * PX, PX],
      normal: [0, 0, face]
    }));
    lightParts.push([buildQuads(quads), k]);
  }
  function plate2(x, y, z, w, h, cut2, tone, k = FIXED) {
    const a = w / 2, b = h / 2, c = Math.min(a, b, cut2);
    const g = slantPlate(
      [
        [-a + c, -b],
        [a - c, -b],
        [a, -b + c],
        [a, b - c],
        [a - c, b],
        [-a + c, b],
        [-a, b - c],
        [-a, -b + c]
      ],
      -0.02,
      () => 0.02
    );
    metal.push([withTone(g.translate(x, y, z), tone), k]);
  }
  const stone = buildMasonry(createRng(p.seed * 7919 + 71), {
    width,
    height: H2,
    depth: 0.6,
    band: { y0: 1, y1: 1.25 },
    bothSides: true,
    holes: [{ x0: -half2, x1: half2, y0: 0, y1: oh }]
  }).parts;
  stone.push(withTone(buildBlock([ow, 0.05, 0.6], [0, 0.025, 0]), -0.14));
  const numbered = p.model === "study" || p.model === "link";
  const markY = oh + 0.22;
  const sealY = big ? 2.36 : 1.71;
  for (const face of [-1, 1]) {
    const z = (v) => face * v;
    stone.push(withTone(buildBlock([width - 0.04, 0.42, 0.12], [0, markY, z(0.31)]), 0.1));
    box3(width - 0.08, 0.063, 0.065, 0, oh + 0.45, z(0.35), 0.17);
    plate2(0, markY, z(0.38), width - 0.23, 0.282, 0.065, -0.44);
    const span = (width - 0.38 - (numbered ? 0.54 : 0.16)) / 2;
    for (const sign of [-1, 1]) inscription(sign * ((width - 0.38) / 2 - span / 2), markY, z(0.405), span);
    if (numbered) {
      const digits = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgecd", "abc", "abcdefg", "abcdfg"];
      const segments = {
        a: [0, 1],
        b: [0.5, 0.5],
        c: [0.5, -0.5],
        d: [0, -1],
        e: [-0.5, -0.5],
        f: [-0.5, 0.5],
        g: [0, 0]
      };
      const text = String(p.number);
      for (let i = 0; i < text.length; i++)
        for (const key of digits[Number(text[i])]) {
          const [x, y] = segments[key];
          lightParts.push([
            buildBlock(
              [x ? 0.036 : 0.095, x ? 0.083 : 0.034, 0.014],
              [face * ((i - (text.length - 1) / 2) * 0.178 + x * 0.104), markY + y * 0.096, z(0.412)]
            ),
            FIXED
          ]);
        }
    } else {
      const keystone = buildBlock([0.1, 0.1, 0.02]).rotateZ(Math.PI / 4).translate(0, markY, z(0.414));
      lightParts.push([keystone, FIXED]);
    }
  }
  for (const sign of [-1, 1]) {
    const k = sign === -1 ? 0 : 1, x = sign * half2 / 2, rail = sign * (half2 + jamb / 2);
    const patina = rng.range(-0.09, 0.025);
    box3(half2, oh, 0.14, x, oh / 2, 0, -0.27, k);
    for (const face of [-1, 1]) {
      let arc = function(r0, r1, depth, start, end, n) {
        return arcBlock({
          r0: r0 * scale,
          r1: r1 * scale,
          a0: angle + start,
          a1: angle + end,
          z0: -0.014,
          z1: 0.014,
          segments: n
        }).translate(0, sealY, z(depth));
      };
      const z = (v) => face * v;
      box3(0.068, oh, 0.07, sign * (half2 + 0.045), oh / 2, z(0.32), 0.14);
      for (const y of [0.15, oh - 0.15]) box3(jamb - 0.018, 0.27, 0.12, rail, y, z(0.324), -0.12);
      box3(jamb - 0.035, 0.242, 0.043, rail, 1.12, z(0.341), -0.5);
      inscription(rail, 1.1, z(0.365), jamb - 0.078);
      const panels = big ? [
        [0.12, 0.96],
        [1.27, sealY],
        [sealY + 0.055, oh - 0.13]
      ] : [
        [0.12, 0.96],
        [1.27, oh - 0.13]
      ];
      for (const [a, b] of panels) {
        plate2(x, (a + b) / 2, z(0.093), half2 - 0.07, b - a, 0.09 * scale, patina + 0.15, k);
        plate2(x, (a + b) / 2, z(0.128), half2 - 0.18, b - a - 0.12, 0.065 * scale, patina - 0.13, k);
      }
      for (const y of [0.99, 1.248]) box3(half2 - 0.03, 0.042, 0.054, x, y, z(0.135), 0.18, k);
      inscription(x, 1.1, z(0.118), half2 - 0.14, k);
      box3(0.057, oh - 0.08, 0.055, sign * 0.038, oh / 2, z(0.132), 0.17, k);
      for (const y of [0.22, oh - 0.21, sealY]) {
        box3(half2 * 0.56, 0.104 * scale, 0.049, sign * half2 * 0.705, y, z(0.165), 0.04, k);
        for (const f of [0.53, 0.89]) box3(PX, PX, 0.036, sign * half2 * f, y, z(0.201), 0.34, k);
      }
      const angle = sign > 0 ? 0 : Math.PI;
      metal.push([withTone(arc(0.012, 0.344, 0.194, -1.56, 1.56, 8), -0.42), k]);
      metal.push([withTone(arc(0.303, 0.35, 0.226, -1.56, 1.56, 8), 0.25), k]);
      metal.push([withTone(arc(0.02, 0.19, 0.218, -1.56, 1.56, 6), 0.07), k + 2]);
      for (const a of [-1, 0, 1]) lightParts.push([arc(0.227, 0.266, 0.224, a - 0.36, a + 0.36, 3), k]);
      const jewel = slantPlate(
        [
          [0, -0.11 * scale],
          [sign * 0.108 * scale, 0],
          [0, 0.11 * scale]
        ],
        -8e-3,
        () => 8e-3
      );
      lightParts.push([jewel.translate(sign * 8e-3, sealY, z(0.245)), k + 2]);
    }
  }
  const group = new THREE9.Group();
  group.name = meta5.name;
  const wall = new THREE9.Mesh(
    mergeToned(stone),
    stoneMaterial(STONES.blackBasalt, { id: 20, seed: p.seed, grain: 0.06 })
  );
  wall.name = "wall";
  wall.castShadow = wall.receiveShadow = true;
  group.add(wall);
  const level = { lit: 2, dim: 1, off: 0 }[p.glyphs];
  function assemble2(entries, material, name) {
    const { geometry, partOf } = mergeParts(entries);
    const mesh = new THREE9.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = name === "leaves";
    group.add(mesh);
    const rig = createRigidParts(geometry, partOf, 4);
    return (lock, slide) => {
      for (let k = 0; k < 2; k++) {
        const dir = k === 0 ? -1 : 1, dx = dir * (half2 + 0.05) * slide;
        rig.matrices[k].makeTranslation(dx, 0, 0);
        rig.matrices[k + 2].makeTranslation(dx + dir * lock * 0.167 * scale, 0, 0);
      }
      rig.apply();
      const pos = geometry.attributes.position;
      for (let i = 0; i < pos.count; i++)
        if (partOf[i] !== FIXED) pos.setX(i, THREE9.MathUtils.clamp(pos.getX(i), -half2 - 0.1, half2 + 0.1));
    };
  }
  const leaves = assemble2(
    metal,
    metalMaterial(METALS.patinatedBronze, { id: 21, tone: true, seed: p.seed, grain: 0.04 }),
    "leaves"
  );
  const glyphs = assemble2(lightParts, glowMaterial("amber", { level, id: 22 }), "glow");
  let shown = -1;
  function pose(t) {
    if (t === shown) return;
    shown = t;
    const lock = THREE9.MathUtils.smoothstep(t, 0, 0.24), slide = THREE9.MathUtils.smoothstep(t, 0.24, 1);
    leaves(lock, slide);
    glyphs(lock, slide);
  }
  const door = {
    opening: { width: ow, height: oh, x0: -ow / 2, x1: ow / 2 },
    duration: TRAVEL,
    openness: p.state === "open" ? 1 : 0,
    get blocking() {
      return this.openness < 0.85;
    },
    open() {
      tween = { from: door.openness, to: 1, start: sharedUniforms.uTime.value };
    },
    close() {
      tween = { from: door.openness, to: 0, start: sharedUniforms.uTime.value };
    },
    setOpen(t) {
      tween = null;
      cycling = false;
      door.openness = THREE9.MathUtils.clamp(t, 0, 1);
      pose(door.openness);
    }
  };
  let tween = null;
  let cycling = p.state === "cycle";
  pose(door.openness);
  const baseUpdate = group.updateMatrixWorld.bind(group);
  let lastTime = -1;
  group.updateMatrixWorld = (force) => {
    const time = sharedUniforms.uTime.value;
    if (time !== lastTime) {
      lastTime = time;
      if (tween) {
        cycling = false;
        const k = Math.min(1, (time - tween.start) / (TRAVEL * Math.abs(tween.to - tween.from) || 1));
        door.openness = tween.from + (tween.to - tween.from) * k;
        if (k >= 1) tween = null;
      } else if (cycling) {
        const u = time % 6 / 6;
        door.openness = u < 0.25 ? 0 : u < 0.5 ? (u - 0.25) * 4 : u < 0.75 ? 1 : 1 - (u - 0.75) * 4;
      }
      pose(door.openness);
    }
    baseUpdate(force);
  };
  group.userData.door = door;
  group.userData.asset = { id: meta5.id, params: p };
  return group;
}

// src/assets/buildings/structure/glyph-wall.js
var glyph_wall_exports = {};
__export(glyph_wall_exports, {
  create: () => create6,
  dispose: () => disposeObject,
  meta: () => meta6,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE10 from "three";
var DEPTH = 0.6;
var BAND = { y0: 1, y1: 1.25 };
var VARIANTS = { plain: "Plein", niche: "Avec niche", conduit: "Avec conduit encastr\xE9" };
var LININGS = { stone: "Pierre nue", copper: "Doublage de cuivre" };
var GLYPHS2 = { lit: "Allum\xE9s", dim: "En veille", off: "\xC9teints" };
var LEVELS2 = { lit: 2, dim: 1, off: 0 };
var params5 = {
  seed: seedParam("Change l'appareil (hauteur des assises, longueur des blocs, tons), les glyphes du bandeau, la place de la niche ou du conduit."),
  variant: choiceParam("Forme", VARIANTS, "Plein, avec une niche de 0,6 \xD7 1,2 m, ou avec un conduit vertical o\xF9 passe un tuyau de cuivre."),
  height: numberParam("Hauteur", 5, 4, 14, "Hauteur du mur (5 m dans le Sas, jusqu'\xE0 14 m dans les grandes salles).", { step: 0.5, unit: "m" }),
  width: numberParam("Largeur", 2, 1, 4, "Largeur du module (2 m sur la grille du Complexe).", { step: 0.5, unit: "m" }),
  curve: numberParam("Cintrage", 0, 0, 20, "Rayon de la salle ronde o\xF9 le mur s'inscrit, face vers le centre ; 0 = droit.", { step: 0.5, unit: "m" }),
  lining: choiceParam("Parement", LININGS, "Pierre nue, ou doublage de plaques de cuivre rivet\xE9es (salle de la Cassette)."),
  glyphs: choiceParam("Glyphes", GLYPHS2, "Le bandeau de glyphes : allum\xE9, en veille (lueur faible) ou \xE9teint."),
  glow: glowParam("Couleur des glyphes (ambre partout ; cyan pr\xE8s des artefacts ; rouge en alerte)."),
  stone: stoneParam("Pierre du mur.", { only: ["blackBasalt", "smoked"] })
};
var meta6 = {
  id: "buildings/structure/glyph-wall",
  name: "Mur \xE0 bandeau de glyphes",
  nameEn: "Glyph band wall",
  category: "buildings",
  subcategory: "structure",
  description: "Module de mur du Complexe : basalte en blocs appareill\xE9s, suie vers le haut, bandeau creus\xE9 \xE0 1,10 m o\xF9 s'allume une ligne de glyphes ambre \xE0 traits droits. Plein, \xE0 niche ou \xE0 conduit encastr\xE9 ; de 4 \xE0 14 m de haut ; droit ou cintr\xE9 pour les salles rondes ; nu ou doubl\xE9 de cuivre. Fiche SAS-02.",
  tags: [
    "mur",
    "muraille",
    "basalte",
    "glyphes",
    "bandeau",
    "niche",
    "conduit",
    "tuyau",
    "cuivre",
    "salle ronde",
    "le complexe",
    "complexe",
    "ancien-tech",
    "modulaire",
    "grille de 2 m",
    "lumineux",
    "int\xE9rieur",
    "wall",
    "basalt",
    "glyphs",
    "glyph band",
    "wall niche",
    "duct",
    "pipe",
    "copper",
    "curved wall",
    "ancient complex",
    "ancient-tech",
    "modular",
    "2 m grid",
    "glowing",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-17",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au milieu du mur ; le mur suit l'axe x, la face appareill\xE9e (bandeau, niche) regarde +z ; cintr\xE9, le centre de la salle est en z = +rayon",
  footprint: { radius: 1.05, height: 5 },
  animated: [],
  params: params5,
  variants: variantsOf("variant", params5.variant)
};
function create6(given = {}) {
  const p = resolveParams(meta6.params, given);
  const stone = STONES[p.stone];
  const layout2 = createRng(p.seed * 7919 + 17);
  const masonryRng = createRng(p.seed * 104729 + 71);
  const glyphRng = createRng(p.seed * 15485863 + 3);
  const W4 = p.width, H2 = p.height;
  const front = DEPTH / 2;
  const curved = p.curve > 0;
  const copper = p.lining === "copper";
  const holes = [];
  const snapX = (x) => Math.round(x / PX) * PX;
  if (p.variant === "niche") {
    const x = snapX(layout2.range(-(W4 - 0.9) / 2, (W4 - 0.9) / 2) * 0.6);
    holes.push({ x0: x - 0.3, x1: x + 0.3, y0: 1.5, y1: 2.7, depth: 0.3 });
  } else if (p.variant === "conduit") {
    const x = snapX(layout2.range(-(W4 - 0.7) / 2, (W4 - 0.7) / 2) * 0.7);
    holes.push({ x0: x - 0.16, x1: x + 0.16, y0: 0, y1: H2, depth: 0.24 });
  }
  const masonry = buildMasonry(masonryRng, {
    width: W4,
    height: H2,
    depth: DEPTH,
    holes,
    band: BAND,
    split: curved ? 0.5 : Infinity,
    facing: !copper
  });
  const stoneParts = masonry.parts;
  const metalParts = [];
  const glowParts = [];
  for (const h of holes) {
    if (p.variant === "niche") {
      stoneParts.push(withTone(buildBlock([h.x1 - h.x0 + PX * 2, PX * 1.5, h.depth + PX], [(h.x0 + h.x1) / 2, h.y0 + PX * 0.75, front - h.depth / 2 + PX / 2]), 0.12));
    } else {
      const cx = (h.x0 + h.x1) / 2, cz = front - h.depth / 2;
      for (let y = 0; y < H2 - 0.01; y += 0.5) {
        const len = Math.min(0.5, H2 - y);
        const pipe = new THREE10.CylinderGeometry(0.06, 0.06, len, 6, 1, true);
        pipe.deleteAttribute("uv");
        pipe.translate(cx, y + len / 2, cz);
        const streak = layout2.range(-0.5, 0.5);
        metalParts.push(withTone(pipe, (x, yy, z, nx, ny, nz) => Math.abs(Math.atan2(nx, nz) - streak) < 0.6 ? -0.28 : 0));
        const collar = ring({ radius: 0.06, height: PX * 1.5, y: y + 0.2, thickness: PX * 0.6, segments: 6 });
        collar.translate(cx, 0, cz);
        metalParts.push(withTone(collar, 0.2));
      }
    }
  }
  if (copper) {
    const z0 = masonry.coreFace, z1 = front;
    const spans = (y) => {
      let list = [[-W4 / 2, W4 / 2]];
      for (const h of holes) {
        if (y < h.y0 || y > h.y1) continue;
        list = list.flatMap(([a, b]) => h.x1 <= a || h.x0 >= b ? [[a, b]] : [...h.x0 > a ? [[a, h.x0]] : [], ...h.x1 < b ? [[h.x1, b]] : []]);
      }
      return list;
    };
    const rows = [[0, BAND.y0], [BAND.y1, Math.min(H2, BAND.y1 + 2.2)], [Math.min(H2, BAND.y1 + 2.2), H2]].filter(([a, b]) => b - a > 0.2);
    const plates = (a, b, ya, yb) => {
      const n = Math.max(1, Math.round((b - a) / 1));
      for (let k = 0; k < n; k++) {
        const xa = a + (b - a) * k / n + PX / 2, xb = a + (b - a) * (k + 1) / n - PX / 2;
        if (xb - xa < 0.05 || yb - ya < 0.1) continue;
        const plate2 = buildBlock([xb - xa, yb - ya - PX, z1 - z0], [(xa + xb) / 2, (ya + yb) / 2, (z0 + z1) / 2]);
        metalParts.push(withTone(plate2, layout2.range(-0.12, 0.08) + (yb > H2 * 0.6 ? -0.1 : 0)));
        for (const yy of [ya + PX * 1.5, yb - PX * 1.5]) {
          metalParts.push(withTone(rivetRow([xa + 0.08, yy, z1], [xb - 0.08, yy, z1], { spacing: 0.2 }), 0.35));
        }
      }
    };
    for (const [y0, y1] of rows) {
      for (const [a, b] of spans((y0 + y1) / 2)) plates(a, b, y0, y1);
      for (const h of holes) {
        if (h.depth == null || h.y0 <= y0 || h.y1 >= y1) continue;
        plates(h.x0, h.x1, y0, h.y0);
        plates(h.x0, h.x1, h.y1, y1);
      }
    }
  }
  let bandSpans = [[-W4 / 2, W4 / 2]];
  for (const h of holes) {
    const y = (BAND.y0 + BAND.y1) / 2;
    if (y < h.y0 || y > h.y1) continue;
    bandSpans = bandSpans.flatMap(([a, b]) => h.x1 <= a || h.x0 >= b ? [[a, b]] : [...h.x0 > a ? [[a, h.x0]] : [], ...h.x1 < b ? [[h.x1, b]] : []]);
  }
  for (const [a, b] of bandSpans) {
    if (b - a < 0.3) continue;
    const strip = glyphStrip(glyphRng, { length: b - a - 0.16, rows: 2 });
    strip.translate((a + b) / 2, 1.1 - PX, masonry.bandFace);
    glowParts.push(strip);
  }
  const group = new THREE10.Group();
  group.name = meta6.name;
  const bend = (g) => curved ? bendAroundY(g, p.curve, { concave: true }) : g;
  const stoneMesh = new THREE10.Mesh(bend(mergeToned(stoneParts)), stoneMaterial(stone, { seed: layout2.int(0, 96), id: 20, grain: 0.06 }));
  stoneMesh.name = "wall";
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  if (glowParts.length) {
    const glyphs = new THREE10.Mesh(bend(mergeToned(glowParts)), glowMaterial(p.glow, { level: LEVELS2[p.glyphs], id: 21 }));
    glyphs.name = "glyphs";
    group.add(glyphs);
  }
  if (metalParts.length) {
    const metal = new THREE10.Mesh(bend(mergeToned(metalParts)), metalMaterial(METALS.oxidizedCopper, { id: 22, tone: true }));
    metal.name = copper ? "copper-lining" : "pipe";
    metal.castShadow = true;
    metal.receiveShadow = true;
    group.add(metal);
  }
  group.userData.asset = { id: meta6.id, params: p };
  return group;
}

// src/assets/buildings/structure/rotunda-floor.js
var rotunda_floor_exports = {};
__export(rotunda_floor_exports, {
  create: () => create7,
  dispose: () => disposeObject,
  meta: () => meta7,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE11 from "three";
var THICK = 0.25;
var MODELS = { rosette: "Rosace (Rotonde)", annular: "Anneaux de glyphes (Oracle)" };
var WEARS = { new: "Neuve", worn: "Us\xE9e (passages vers les portes)" };
var GLYPHS3 = { lit: "Allum\xE9s", dim: "En veille", off: "\xC9teints" };
var LEVELS3 = { lit: 2, dim: 1, off: 0 };
var params6 = {
  seed: seedParam("Change le ton de chaque secteur, les fissures et \xE9caillures, les glyphes, les marques grav\xE9es de la rosace."),
  model: choiceParam("Mod\xE8le", MODELS, "Rosace de la Rotonde (couronnes de basalte, rosace de laiton \xE0 six fl\xE8ches) ou sol de l'Oracle (neuf anneaux de secteurs, glyphes radiaux, centre vide)."),
  radius: numberParam("Rayon", 7, 4, 12, "Rayon du sol (7 m pour la Rotonde, 10,2 m pour l'Oracle).", { step: 0.1, unit: "m" }),
  doors: { type: "int", default: 6, min: 0, max: 8, label: "Portes", description: "Rosace : nombre de fl\xE8ches grav\xE9es (et de passages us\xE9s), une par porte, r\xE9parties autour ; la premi\xE8re vers +z." },
  wear: choiceParam("Usure", WEARS, "Neuve, ou us\xE9e : les secteurs qui m\xE8nent aux portes plus clairs, \xE9caillures."),
  glyphs: choiceParam("Glyphes", GLYPHS3, "Les glyphes du sol : allum\xE9s, en veille ou \xE9teints."),
  glow: glowParam("Couleur des glyphes (ambre ; cyan pr\xE8s des artefacts)."),
  stone: stoneParam("Pierre des secteurs.", { only: ["blackBasalt", "smoked"] })
};
var meta7 = {
  id: "buildings/structure/rotunda-floor",
  name: "Sol de rotonde",
  nameEn: "Rotunda floor",
  category: "buildings",
  subcategory: "structure",
  description: "Sol rond du Complexe : couronnes de secteurs de basalte sur un lit de bronze qui affleure dans les joints. Rosace de la Rotonde (\xD8 14 m, rosace de laiton de \xD8 4 m grav\xE9e de six fl\xE8ches vers les portes, ligne de glyphes) ou sol de l'Oracle (neuf anneaux de secteurs de 15\xB0, glyphes radiaux ambre, centre vide) ; neuve ou us\xE9e. Fiches GAL-10, ORA-01.",
  tags: [
    "sol",
    "dallage",
    "rosace",
    "rotonde",
    "salle ronde",
    "secteurs",
    "anneaux",
    "laiton",
    "bronze",
    "basalte",
    "glyphes",
    "fl\xE8ches",
    "le complexe",
    "complexe",
    "ancien-tech",
    "lumineux",
    "int\xE9rieur",
    "floor",
    "paving",
    "rosette",
    "rotunda",
    "round hall",
    "sectors",
    "rings",
    "brass",
    "glyphs",
    "arrows",
    "ancient complex",
    "ancient-tech",
    "glowing",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-12-11",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au centre, sous le sol : dessus en y = 0,25 (le monde le pose en y = \u22120,25, au niveau du dessus des dalles)",
  footprint: { radius: 7, height: 0.35 },
  animated: [],
  params: params6,
  variants: [
    { id: "rosette", name: "Rosace (Rotonde)", params: { model: "rosette" } },
    { id: "rosette-worn", name: "Rosace us\xE9e", params: { model: "rosette", wear: "worn" } },
    { id: "annular", name: "Anneaux de l'Oracle", params: { model: "annular", radius: 10.2 } }
  ]
};
function create7(given = {}) {
  const p = resolveParams(meta7.params, given);
  const stone = STONES[p.stone];
  const rng = createRng(p.seed * 7919 + 17);
  const glyphRng = createRng(p.seed * 15485863 + 3);
  const R3 = p.radius;
  const worn = p.wear === "worn";
  const stoneParts = [];
  const metalParts = [];
  const glowParts = [];
  const gap = PX / 2;
  const doorCount = p.model === "rosette" ? p.doors : 0;
  const doors = Array.from({ length: doorCount }, (_, i) => i / doorCount * Math.PI * 2);
  const nearDoor = (az, width) => doors.some((d) => Math.abs(Math.atan2(Math.sin(az - d), Math.cos(az - d))) < width);
  const sector = (r0, r1, b0, b1, tone) => {
    const g = sectorBlock({ r0: r0 + gap, r1: r1 - gap, b0: b0 + gap / r1, b1: b1 - gap / r1, y0: -(THICK - 0.02), y1: 0 });
    stoneParts.push(withTone(g, tone));
  };
  const inner = p.model === "annular" ? 3 : 0;
  const bed = buildLathe([[inner, -THICK], [R3, -THICK], [R3, -0.025], [inner, -0.025]], { segments: 40, facets: true });
  metalParts.push(withTone(bed, -0.15));
  const crack = (r0, r1, b0, b1) => {
    let r = rng.range(r0 + 0.2, r1 - 0.2), b = rng.range(b0 + 0.05, b1 - 0.05);
    for (let k = 0; k < rng.int(2, 3); k++) {
      const len = rng.range(0.25, 0.6);
      const dir = rng.range(-1, 1);
      const x = Math.sin(b) * r, z = Math.cos(b) * r;
      stoneParts.push(withTone(buildBlock([PX * 0.8, 8e-3, len], [x, 4e-3, z], [0, b + dir, 0]), -0.4));
      b += len / r * Math.sin(dir) * 0.8;
      r += len * 0.6 * Math.cos(dir);
      if (r > r1 - 0.1) break;
    }
  };
  if (p.model === "rosette") {
    const rose2 = 2;
    const mid = (rose2 + R3) / 2 + 0.25;
    const ringTone = (az, r0) => rng.range(-0.08, 0.08) + (worn && nearDoor(az, r0 < mid ? 0.32 : 0.16) ? 0.16 : 0);
    const off = doorCount ? Math.PI / 24 : 0;
    for (const [r0, r1, count, shift] of [[rose2 + 0.12, mid, 12, -Math.PI / 12], [mid, R3, 24, -off]]) {
      for (let i = 0; i < count; i++) {
        const b0 = shift + i / count * Math.PI * 2, b1 = shift + (i + 1) / count * Math.PI * 2;
        const center = (b0 + b1) / 2;
        sector(r0, r1, b0, b1, ringTone(center, r0));
        if (rng.chance(worn ? 0.35 : 0.12)) crack(r0, r1, b0, b1);
      }
    }
    const circ = 2 * Math.PI * (rose2 + 0.35);
    const pieces = 12;
    for (let i = 0; i < pieces; i++) {
      const b = i / pieces * Math.PI * 2 + Math.PI / 12;
      const strip = glyphStrip(glyphRng, { length: circ / pieces - 0.25, rows: 2 });
      strip.rotateX(-Math.PI / 2);
      strip.translate(0, 0, rose2 + 0.3);
      strip.rotateY(b);
      glowParts.push(strip);
    }
    const brass2 = 0.12;
    metalParts.push(withTone(buildLathe([[0, -0.03], [rose2, -0.03], [rose2, 0.01], [rose2 - 0.15, 0.02], [0, 0.03]], { segments: 32, facets: true }), (x, y, z) => brass2 + 0.05 * (1 - Math.hypot(x, z) / rose2)));
    for (const [r, t] of [[rose2 - 0.25, -0.35], [rose2 * 0.55, -0.3], [0.32, -0.25]]) {
      metalParts.push(withTone(buildLathe([[r - PX * 0.5, 0.025], [r + PX * 0.5, 0.025], [r + PX * 0.5, 0.034], [r - PX * 0.5, 0.034]], { segments: 32, facets: true }), t));
    }
    for (const d of doors) {
      const s = Math.sin(d), c = Math.cos(d);
      const at = (r, side = 0) => [s * r + c * side, c * r - s * side];
      const line = (a, b, tone = -0.4) => {
        const ax = a[0], az = a[1], bx = b[0], bz = b[1];
        const len = Math.hypot(bx - ax, bz - az);
        metalParts.push(withTone(buildBlock([PX * 0.9, 0.012, len], [(ax + bx) / 2, 0.03, (az + bz) / 2], [0, Math.atan2(bx - ax, bz - az), 0]), tone));
      };
      line(at(0.45), at(rose2 - 0.32));
      line(at(rose2 - 0.32), at(rose2 - 0.62, 0.2));
      line(at(rose2 - 0.32), at(rose2 - 0.62, -0.2));
      line(at(0.55), at(0.42, 0.12), -0.3);
      line(at(0.55), at(0.42, -0.12), -0.3);
    }
    for (let i = 0; i < Math.max(1, doorCount); i++) {
      if (!rng.chance(0.5)) continue;
      const b = (i + 0.5) / Math.max(1, doorCount) * Math.PI * 2;
      const r = rng.range(0.8, 1.4);
      metalParts.push(withTone(buildBlock([PX * 3, 0.01, PX], [Math.sin(b) * r, 0.03, Math.cos(b) * r], [0, b + Math.PI / 2, 0]), -0.35));
    }
    metalParts.push(withTone(buildLathe([[0, 0.02], [0.18, 0.02], [0.18, 0.05], [0.1, 0.07], [0, 0.07]], { segments: 12, facets: true }), 0.2));
  } else {
    const rings = 9;
    const w = (R3 - inner) / rings;
    for (let k = 0; k < rings; k++) {
      const r0 = inner + k * w, r1 = r0 + w;
      const shift = k % 2 ? Math.PI / 24 : 0;
      for (let i = 0; i < 24; i++) {
        const b0 = shift + i / 24 * Math.PI * 2, b1 = b0 + Math.PI / 12;
        const tone = rng.range(-0.07, 0.07) + (worn ? -0.04 * (k / rings) : 0);
        sector(r0, r1, b0, b1, tone);
        if (rng.chance(worn ? 0.12 : 0.04)) crack(r0, r1, b0, b1);
        if (k % 2 === 1 && (i + k) % 4 === 0) {
          const strip = glyphStrip(glyphRng, { length: w - 0.24, rows: 2 });
          strip.rotateX(-Math.PI / 2);
          strip.rotateY(Math.PI / 2);
          strip.translate(0, 0, (r0 + r1) / 2);
          strip.rotateY((b0 + b1) / 2);
          glowParts.push(strip);
        }
      }
    }
    metalParts.push(withTone(buildLathe([[inner - 0.12, -0.2], [inner + 0.02, -0.2], [inner + 0.02, 0.03], [inner - 0.12, 0.03]], { segments: 32, facets: true }), 0.1));
  }
  for (const list of [stoneParts, metalParts, glowParts]) for (const g of list) g.translate(0, THICK, 0);
  const group = new THREE11.Group();
  group.name = meta7.name;
  const stoneMesh = new THREE11.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: rng.int(0, 96), id: 20, grain: 0.06 }));
  stoneMesh.name = "floor";
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  const metal = new THREE11.Mesh(mergeToned(metalParts), metalMaterial(METALS.blackenedBrass, { id: 22, tone: true }));
  metal.name = "brass";
  metal.receiveShadow = true;
  group.add(metal);
  if (glowParts.length) {
    const glyphs = new THREE11.Mesh(mergeToned(glowParts), glowMaterial(p.glow, { level: LEVELS3[p.glyphs], id: 21 }));
    glyphs.name = "glyphs";
    group.add(glyphs);
  }
  group.userData.asset = { id: meta7.id, params: p };
  group.userData.floor = { radius: R3, inner, doors };
  return group;
}

// src/assets/buildings/structure/circular-tiers.js
var circular_tiers_exports = {};
__export(circular_tiers_exports, {
  create: () => create8,
  dispose: () => disposeObject,
  meta: () => meta8,
  setWind: () => setWind,
  tick: () => tick
});
var meta8 = studyMeta(
  "buildings/structure/circular-tiers",
  "Gradins circulaires",
  "Circular tiers",
  10,
  1.36,
  "Trois rangs de pierre \xE0 nez de bronze, interrompus pour l\u2019all\xE9e centrale.",
  { full: "Amphith\xE9\xE2tre", half: "Demi-cercle" },
  "model",
  []
);
function create8(given = {}) {
  const { p, rng, add, complete, tau, brass: brass2 } = workshop(meta8, given);
  for (let i = 0; i < 3; i++) {
    const r = 7.3 + i * 0.9, y = 0.45 * (i + 1), end = p.model === "full" ? tau - 0.19 : Math.PI;
    for (let j = 0; j < 24; j++) {
      const step = (end - 0.19) / 24, b0 = 0.19 + j * step, b1 = b0 + step - 2e-3;
      add("stone", sectorBlock({ r0: r, r1: r + 0.9, b0, b1, y0: 0, y1: y, segments: 2 }), rng.range(-0.2, 0.1));
      add(
        brass2,
        sectorBlock({ r0: r, r1: r + 0.08, b0, b1: b1 - rng.range(0, 0.019), y0: y, y1: y + 0.018, segments: 2 }),
        0.25
      );
    }
  }
  return complete();
}

// src/assets/buildings/structure/grating-walkway.js
var grating_walkway_exports = {};
__export(grating_walkway_exports, {
  create: () => create9,
  dispose: () => disposeObject,
  meta: () => meta9,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE12 from "three";
var MODELS2 = { mezzanine: "Mezzanine (lisse simple, plinthe)", ring: "Anneau (double lisse)" };
var SHAPES2 = { straight: "Droite", arc: "En arc de cercle" };
var BACKS = { wall: "Adoss\xE9e \xE0 un mur (consoles)", free: "Libre (piliers, garde-corps des deux c\xF4t\xE9s)" };
var ENDS = { closed: "Garde-corps aux deux bouts", open: "Bouts ouverts (contre les murs)" };
var OPENINGS = { none: "Aucune", start: "Au d\xE9but", middle: "Au milieu", end: "\xC0 la fin" };
var RAIL_H = 1;
var DECK = 0.06;
var BAR = PX * 2;
var params7 = {
  seed: seedParam("Change la patine barreau par barreau, une plaque remplac\xE9e, un barreau arrach\xE9, un poteau pench\xE9, le profil des consoles."),
  model: choiceParam("Mod\xE8le", MODELS2, "Mezzanine (lisse simple, sous-lisse et plinthe : Archives, \xC9veil) ou anneau (double lisse : salle 6, C\u0153ur)."),
  shape: choiceParam("Trac\xE9", SHAPES2, "Passerelle droite (le long d'un mur) ou en arc de cercle (balcon d'une salle ronde)."),
  back: choiceParam("Appui", BACKS, "Adoss\xE9e \xE0 un mur (c\xF4t\xE9 \u2212z, ou c\xF4t\xE9 ext\xE9rieur de l'arc) sur des consoles de pierre, ou libre sur des piliers."),
  length: numberParam("Longueur", 6, 2, 24, "Passerelle droite : longueur (18 m : mezzanine des Archives ; 12 m : galerie de l'\xC9veil).", { step: 0.5, unit: "m" }),
  width: numberParam("Largeur", 1.2, 0.8, 2, "Largeur du plancher (1,2 m : mezzanine ; 1,5 m : passerelle du C\u0153ur ; 1 m : balcon de la salle 6).", { step: 0.1, unit: "m" }),
  radius: numberParam("Rayon int\xE9rieur", 4.5, 2, 6, "En arc : rayon du bord int\xE9rieur (c\xF4t\xE9 vide).", { step: 0.25, unit: "m" }),
  angle: numberParam("Angle", 150, 30, 180, "En arc : angle couvert, centr\xE9 sur +z (un balcon de 300\xB0 se pose en deux arcs de 150\xB0).", { step: 10, unit: "\xB0" }),
  height: numberParam("Hauteur", 3.4, 1, 6, "Hauteur du dessus du plancher (3,4 m : Archives ; 3 m : \xC9veil ; 4 m : salle 6 et C\u0153ur).", { step: 0.1, unit: "m" }),
  ends: choiceParam("Bouts", ENDS, "Garde-corps en travers des deux bouts, ou bouts ouverts (la passerelle va d'un mur \xE0 l'autre)."),
  opening: choiceParam("Trou\xE9e", OPENINGS, "Une trou\xE9e de 1 m dans le garde-corps c\xF4t\xE9 vide, pour l'arriv\xE9e d'un escalier (le monde peut en donner d'autres : `openings`).")
};
var meta9 = {
  id: "buildings/structure/grating-walkway",
  name: "Passerelle en caillebotis",
  nameEn: "Grating walkway",
  category: "buildings",
  subcategory: "structure",
  description: "Passerelle du Complexe : plancher de bronze perc\xE9 d'un quadrillage d'un pixel (on voit au travers), poutrelles, consoles de pierre ancr\xE9es au mur ou piliers, garde-corps de 1 m \xE0 lisse simple ou double. Droite (mezzanine des Archives, galerie de l'\xC9veil) ou en arc (balcon de la salle 6, anneau du C\u0153ur), trou\xE9es pour les escaliers. Praticable, on passe dessous. Fiches ARC-14, E5-06, E6-04, COE-01.",
  tags: [
    "passerelle",
    "mezzanine",
    "balcon",
    "galerie",
    "caillebotis",
    "quadrillage",
    "garde-corps",
    "lisse",
    "console",
    "poutrelle",
    "bronze",
    "laiton",
    "\xE9tage",
    "le complexe",
    "complexe",
    "ancien-tech",
    "modulaire",
    "praticable",
    "int\xE9rieur",
    "walkway",
    "catwalk",
    "balcony",
    "gallery deck",
    "floor grating",
    "grid",
    "guard rail",
    "handrail",
    "corbel",
    "joist",
    "upper floor",
    "ancient complex",
    "ancient-tech",
    "modular",
    "walkable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-19",
  units: "1 unit\xE9 = 1 m\xE8tre ; droite : origine au sol sous le milieu du plancher, longueur le long de x, c\xF4t\xE9 mur en \u2212z ; en arc : origine au sol au centre du cercle, arc centr\xE9 sur +z, c\xF4t\xE9 mur \xE0 l'ext\xE9rieur",
  footprint: { radius: 5.7, height: 4.45 },
  animated: [],
  params: params7,
  variants: [
    { id: "mezzanine", name: "Mezzanine (droite, au mur)", params: {} },
    { id: "free", name: "Libre, trou\xE9e au milieu", params: { back: "free", opening: "middle", length: 5, height: 3 } },
    { id: "ring", name: "Anneau du C\u0153ur (arc de 150\xB0)", params: { model: "ring", shape: "arc", width: 1.5, radius: 3, height: 3 } }
  ]
};
function create9(given = {}) {
  const p = resolveParams(meta9.params, given);
  const rng = createRng(p.seed * 7919 + 227);
  const top = p.height;
  const W4 = p.width;
  const arc = p.shape === "arc";
  const ring2 = p.model === "ring";
  const free = p.back === "free";
  const closedEnds = p.ends === "closed";
  const bronze = [], brass2 = [], stone = [];
  const patina = () => rng.range(-0.12, 0.06);
  const Ri = p.radius, Ro = p.radius + W4;
  const A = THREE12.MathUtils.degToRad(p.angle);
  const L2 = p.length;
  const u0 = arc ? -A / 2 : -L2 / 2, u1 = -u0;
  const at = arc ? (u, v, y) => new THREE12.Vector3(Math.sin(u) * (Ri + v), y, Math.cos(u) * (Ri + v)) : (u, v, y) => new THREE12.Vector3(u, y, W4 / 2 - v);
  const along = (v) => arc ? Ri + v : 1;
  const pieces = (from, to, v, max = 0.5) => Math.max(1, Math.ceil(Math.abs(to - from) * along(v) / max));
  const strip = (from, to, v, y, w, h, tone, list = bronze, max = 1, make = beam) => {
    const n = arc ? pieces(from, to, v, max) : 1;
    for (let k = 0; k < n; k++) {
      const a = from + (to - from) * k / n, b = from + (to - from) * (k + 1) / n;
      list.push(withTone(make(at(a, v, y), at(b, v, y), w, h), tone));
    }
  };
  let openings = given.openings;
  if (!openings) {
    const span = arc ? 1 / Ri : 1;
    const where = { none: null, start: u0 + span * 0.2, middle: -span / 2, end: u1 - span * 1.2 }[p.opening];
    openings = where === null ? [] : [[where, where + span]];
  }
  const inOpening = (u) => openings.some(([a, b]) => u > a && u < b);
  const f = PX * 1.5;
  strip(u0, u1, f / 2, top - DECK / 2, f, DECK, 0.05);
  strip(u0, u1, W4 - f / 2, top - DECK / 2, f, DECK, -0.05);
  for (const u of [u0, u1]) bronze.push(withTone(beam(at(u, 0, top - DECK / 2), at(u, W4, top - DECK / 2), f, DECK), 0));
  const rows = Math.max(2, Math.round(W4 / BAR));
  for (let j = 1; j < rows; j++) strip(u0, u1, W4 * j / rows, top - DECK * 0.45, PX * 0.5, DECK * 0.9, patina() - 0.05, bronze, 1.2, openBar);
  const patchAt = u0 + (u1 - u0) * rng.range(0.15, 0.75);
  const patchLen = (arc ? 1.5 / Ri : 1.5) * rng.range(0.7, 1.2);
  const crossN = Math.round((u1 - u0) * along(W4 / 2) / BAR);
  const torn = rng.int(2, crossN - 2);
  for (let i = 1; i < crossN; i++) {
    if (i === torn) continue;
    const u = u0 + (u1 - u0) * i / crossN;
    const patched = u > patchAt && u < patchAt + patchLen;
    bronze.push(withTone(openBar(at(u, f, top - DECK * 0.25), at(u, W4 - f, top - DECK * 0.25), PX * 0.5, DECK * 0.5), patina() + (patched ? 0.22 : -0.1)));
  }
  const joistN = Math.max(1, Math.round((u1 - u0) * along(W4 / 2) / 2));
  for (let i = 0; i <= joistN; i++) {
    const u = u0 + (u1 - u0) * i / joistN;
    bronze.push(withTone(beam(at(u, 0.02, top - DECK - 0.09), at(u, W4, top - DECK - 0.09), 0.08, 0.18), (x, y, z, nx, ny) => ny < -0.5 ? -0.3 : -0.12));
  }
  strip(u0, u1, 0.04, top - DECK - 0.09, 0.08, 0.18, -0.15);
  if (!free) {
    const spacing = ring2 ? 1.5 : 3;
    const count = Math.max(2, Math.round((u1 - u0) * along(W4) / spacing));
    const steps = rng.chance(0.5) ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const u = u0 + (u1 - u0) * (i + 0.5) / count;
      for (let s = 0; s < steps; s++) {
        const depth = 0.42 * (1 - s / (steps + 0.5));
        const h = 0.16;
        const y1 = top - DECK - s * h, y0 = y1 - h;
        const c = at(u, W4 - depth / 2, 0);
        const dir = at(u, W4, 0).sub(at(u, 0, 0)).normalize();
        const side = new THREE12.Vector3(dir.z, 0, -dir.x);
        const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c.x + side.x * a * 0.15 + dir.x * b * depth / 2, c.z + side.z * a * 0.15 + dir.z * b * depth / 2]);
        stone.push(withTone(buildPrism(pts, y0, () => y1), (x, y, z, nx, ny) => ny > 0.5 ? 0.05 : -0.08 * s));
      }
    }
  } else {
    const count = Math.max(2, Math.round((u1 - u0) * along(W4 / 2) / 3) + 1);
    for (let i = 0; i < count; i++) {
      const u = u0 + (u1 - u0) * i / (count - 1) + (i === 0 ? 0.15 / along(0) : i === count - 1 ? -0.15 / along(0) : 0);
      for (const v of [0.06, W4 - 0.06]) {
        const pillar = at(u, v, 0);
        bronze.push(withTone(buildBlock([0.1, top - DECK, 0.1], [pillar.x, (top - DECK) / 2, pillar.z]), (x, y, z, nx) => (Math.abs(nx) > 0.5 ? -0.05 : 0.05) - 0.12 * (1 - THREE12.MathUtils.smoothstep(y, 0, 1))));
        bronze.push(withTone(buildBlock([0.18, 0.08, 0.18], [pillar.x, 0.04, pillar.z]), -0.2));
      }
    }
  }
  const postEvery = ring2 ? 1.5 : 1;
  const bent = rng.int(1, 6);
  const railLine = (from, to, v, withPosts = true) => {
    if (to - from < 1e-3) return;
    const y = top + RAIL_H;
    strip(from, to, v, y, 0.05, 0.045, (x, py, z, nx, ny) => ny > 0.5 ? 0.2 : -0.1, brass2);
    if (ring2) strip(from, to, v, top + RAIL_H * 0.55, 0.045, 0.04, 0.05, brass2);
    else {
      strip(from, to, v, top + RAIL_H * 0.5, PX, PX, -0.05);
      strip(from, to, v, top + 0.05, PX * 0.6, 0.1, -0.1);
    }
    if (!withPosts) return;
    const n = Math.max(1, Math.round((to - from) * along(v) / postEvery));
    for (let i = 0; i <= n; i++) {
      const u = from + (to - from) * i / n;
      const lean = i === bent ? 0.04 : 0;
      const a = at(u, v, top), b = at(u, v + lean, top + RAIL_H);
      bronze.push(withTone(beam(a, b, PX * 1.4, PX * 1.4), i === bent ? -0.1 : 0.02));
    }
  };
  const railV = 0.03;
  const cuts = [u0, ...openings.flat().filter((u) => u > u0 && u < u1).sort((a, b) => a - b), u1];
  for (let k = 0; k + 1 < cuts.length; k += 2) railLine(cuts[k], cuts[k + 1], railV);
  if (free) railLine(u0, u1, W4 - railV);
  if (closedEnds) {
    for (const u of [u0 + 0.02 / along(0), u1 - 0.02 / along(0)]) {
      const y = top + RAIL_H;
      brass2.push(withTone(beam(at(u, railV, y), at(u, W4 - railV, y), 0.05, 0.045), 0.15));
      bronze.push(withTone(beam(at(u, railV, top + RAIL_H * 0.5), at(u, W4 - railV, top + RAIL_H * 0.5), PX, PX), -0.05));
      bronze.push(withTone(beam(at(u, W4 - railV, top), at(u, W4 - railV, top + RAIL_H), PX * 1.4, PX * 1.4), 0.02));
    }
  }
  const group = new THREE12.Group();
  group.name = meta9.name;
  const meshes = [
    ["bronze", bronze, metalMaterial(METALS.patinatedBronze, { id: 30, tone: true })],
    ["brass", brass2, metalMaterial(METALS.blackenedBrass, { id: 31, tone: true })],
    ["consoles", stone, stoneMaterial(STONES.smoked, { seed: p.seed, id: 20 })]
  ];
  for (const [name, parts, material] of meshes) {
    if (!parts.length) {
      material.dispose();
      continue;
    }
    const mesh = new THREE12.Mesh(mergeToned(parts), material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const toUV = (x, z) => {
    if (!arc) return [x, W4 / 2 - z];
    return [Math.atan2(x, z), Math.hypot(x, z) - Ri];
  };
  const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;
  const walk = {
    heightAt(x, z, y, up = 0.4) {
      const [u, v] = toUV(x, z);
      return u >= u0 && u <= u1 && v >= 0 && v <= W4 && top <= y + up ? top : -Infinity;
    },
    occupied(x, z, radius, y0, y1) {
      const [u, v] = toUV(x, z);
      const du = radius / along(Math.max(0, v));
      if (u < u0 - du || u > u1 + du || v < -radius || v > W4 + radius) return false;
      if (overlaps(y0, y1, top - 0.5, top)) return true;
      const rail = overlaps(y0, y1, top, top + RAIL_H);
      if (rail && Math.abs(v - railV) < radius && !inOpening(u)) return true;
      if (rail && free && Math.abs(v - (W4 - railV)) < radius) return true;
      if (rail && closedEnds && ((u - u0) * along(v) < radius || (u1 - u) * along(v) < radius)) return true;
      if (free && overlaps(y0, y1, 0, top)) {
        const count = Math.max(2, Math.round((u1 - u0) * along(W4 / 2) / 3) + 1);
        for (let i = 0; i < count; i++) {
          const pu = u0 + (u1 - u0) * i / (count - 1);
          if (Math.abs(u - pu) * along(v) < radius + 0.2 && (Math.abs(v - 0.06) < radius + 0.05 || Math.abs(v - (W4 - 0.06)) < radius + 0.05)) return true;
        }
      }
      return false;
    }
  };
  group.userData.walk = walk;
  group.userData.walkway = { top, shape: p.shape, width: W4, length: arc ? null : L2, radius: arc ? Ri : null, angle: arc ? A : null, openings };
  group.userData.asset = { id: meta9.id, params: p };
  return group;
}

// src/assets/buildings/structure/wall-panel.js
var wall_panel_exports = {};
__export(wall_panel_exports, {
  create: () => create10,
  dispose: () => disposeObject,
  meta: () => meta10,
  setWind: () => setWind,
  tick: () => tick
});
var meta10 = studyMeta(
  "buildings/structure/wall-panel",
  "Panneau mural",
  "Wall panel",
  1.55,
  4,
  "Cadre de bronze, feutre pliss\xE9, lattes acoustiques ou frise de pierre.",
  { felt: "Feutre", wood: "Absorption", relief: "Bas-relief" },
  "model",
  []
);
function create10(given = {}) {
  const { p, rng, box: box3, complete, sides, brass: brass2 } = workshop(meta10, given);
  const relief = p.model === "relief", w = relief ? 3 : 2, h = relief ? 4 : 3, m = p.model === "wood" ? "wood" : "stone";
  box3(m, [w, 0.99 * h, 0.09], [0, h / 2, 0], -0.38);
  for (const s of sides) {
    box3(brass2, [0.065, h, 0.13], [s * (w / 2 - 0.034), h / 2, 0]);
    box3(brass2, [w, 0.065, 0.13], [0, h / 2 + s * (h / 2 - 0.034), 0], 0.18);
  }
  for (let i = 0; i < 16; i++) {
    const x = (i - 7.5) * w / 17, b = relief ? rng.range(0.65, 2.7) : h - rng.range(0.15, 0.23);
    box3(m, [w / 21, b, 0.075], [x, 0.09 + b / 2, 0.058], rng.range(-0.16, 0.22) - (p.model === "felt" ? 0.35 : 0));
    if (relief) box3(brass2, [0.08, 0.38, 0.04], [x, b + 0.1, 0.11], 0.2);
  }
  return complete();
}

// src/assets/buildings/structure/mirror-basin.js
var mirror_basin_exports = {};
__export(mirror_basin_exports, {
  create: () => create11,
  dispose: () => disposeObject,
  meta: () => meta11,
  setWind: () => setWind,
  tick: () => tick
});
var meta11 = studyMeta(
  "buildings/structure/mirror-basin",
  "Bassin-miroir",
  "Mirror basin",
  3,
  0.4,
  "Margelle de basalte et miroir noir ponctu\xE9 des orbites du d\xF4me.",
  { sky: "Reflet", dry: "Ass\xE9ch\xE9" },
  "model",
  ["rotation"]
);
function create11(given = {}) {
  const { p, rng, box: box3, complete, radial, drum: drum2, hoop, gem, tau, brass: brass2 } = workshop(meta11, given);
  hoop("stone", 3, 0.3, 0.4, 0.2, 0.13, 255, 40);
  drum2("stone", 2.71, 0.31, 0, -0.63, 255, 40);
  hoop(brass2, 2.77, 0.035, 0.02, 0.4, 0.22, 255, 40);
  if (p.model === "sky") {
    for (let i = 0; i < 4; i++) {
      hoop("silver", 1 + i * 0.49, 0.025, 8e-3, 0.319, -0.24, i, 32);
      gem("silver", 1 + i * 0.49, 0.322, 0, 0.088, 0.1, i, 0.03);
    }
    gem(brass2, 0, 0.327, 0, 0.25, 0.3, 255, 0.04);
  }
  radial(29, (a, x, z) => {
    const r = rng.range(0.2, 2.65);
    box3("silver", [0.025, 7e-3, 0.025], [x * r, 0.313, z * r]);
  });
  return complete(4, (ms, t) => {
    for (let i = 0; i < 4; i++) ms[i].makeRotationY((3 - 0.8 * i) * t * tau / 60);
  });
}

// src/assets/buildings/structure/processional-path.js
var processional_path_exports = {};
__export(processional_path_exports, {
  create: () => create12,
  dispose: () => disposeObject,
  meta: () => meta12,
  setWind: () => setWind,
  tick: () => tick
});
var meta12 = studyMeta(
  "buildings/structure/processional-path",
  "All\xE9e processionnelle",
  "Processional path",
  3.75,
  0.95,
  "Huit dalles et double filet grav\xE9, en all\xE9e plane ou rampe vers le seuil.",
  { oracle: "All\xE9e", gate: "Rampe" },
  "model",
  []
);
function create12(given = {}) {
  const { p, rng, box: box3, complete, sides, brass: brass2 } = workshop(meta12, given);
  const gate = p.model === "gate", w = gate ? 3 : 2.4, length = gate ? 6 : 7, angle = gate ? Math.atan(0.15) : 0;
  for (let i = 0; i < 8; i++) {
    const z = length * ((i + 0.5) / 8 - 0.5), y = gate ? 0.45 - 0.15 * z : 0.06;
    box3("stone", [w, 0.06, length / 8 - 4e-3], [0, y - 0.03, z], rng.range(-0.17, 0.16), 255, [angle, 0, 0]);
    for (const s of sides) {
      box3(brass2, [0.11, 0.05, length / 8], [s * (w / 2 - 0.085), y, z], 0.18, 255, [angle, 0, 0]);
      box3("cyan", [0.045, 0.014, length / 8], [s * 0.17, y + 8e-3, z], 0, 255, [angle, 0, 0]);
      box3(brass2, [rng.range(0.18, 0.29), 0.012, 0.06], [s * 0.34, y + 9e-3, z], 0.2, 255, [angle, 0, 0]);
    }
  }
  return complete();
}

// src/assets/buildings/structure/control-cabin.js
var control_cabin_exports = {};
__export(control_cabin_exports, {
  create: () => create13,
  dispose: () => disposeObject,
  meta: () => meta13,
  setWind: () => setWind,
  tick: () => tick
});
var meta13 = studyMeta(
  "buildings/structure/control-cabin",
  "Cabine de contr\xF4le",
  "Control cabin",
  3.65,
  6.5,
  "Poste sur quatre consoles, fen\xEAtres panoramiques \xE0 meneaux et toit amovible.",
  { cut: "Coupe", full: "Toiture" },
  "model",
  []
);
function create13(given = {}) {
  const { p, rng, box: box3, complete, rod, sides, brass: brass2 } = workshop(meta13, given);
  box3("stone", [6, 0.27, 4], [0, 3.365, 0]);
  for (const x of [-2.84, -1, 1, 2.84]) {
    rod(brass2, [x, 0.04, -1.92], [x, 3.29, 1.8], 0.22);
    box3(brass2, [0.12, 3, 0.12], [x, 5, 1.9]);
  }
  for (const s of sides) {
    box3("stone", [0.17, 2.95, s > 0 ? 2.36 : 4], [s * 2.9, 4.96, s > 0 ? 0.82 : 0]);
    box3(brass2, [6, 0.13, 0.15], [0, 6.32, s * 1.9], 0.21);
  }
  box3("stone", [6, 0.86, 0.18], [0, 3.93, 1.89]);
  box3("stone", [6, 2.9, 0.13], [0, 4.95, -1.9]);
  for (let i = 0; i < 31; i++)
    box3(brass2, [0.06, 0.08, 0.08], [(i - 15) * 0.18, 4.18, 1.99 + rng.range(0, 0.026)], 0.31);
  if (p.model === "full") box3("stone", [6, 0.16, 4], [0, 6.42, 0]);
  return complete();
}

// src/assets/buildings/structure/brass-floor-ring.js
var brass_floor_ring_exports = {};
__export(brass_floor_ring_exports, {
  create: () => create14,
  dispose: () => disposeObject,
  meta: () => meta14,
  setWind: () => setWind,
  tick: () => tick
});
var params8 = {
  seed: seedParam("Varie la patine et les raccords du laiton."),
  model: choiceParam(
    "Forme",
    { measure: "Mesure", rail: "Rail", meridian: "M\xE9ridien", sound: "Acoustique", boundary: "P\xE9rim\xE8tre" },
    "Incrustations de laiton au sol, rail ou m\xE9ridien. E1-02, E6-02, E9-04, E4 et ETU-15."
  ),
  radius: numberParam("Rayon du p\xE9rim\xE8tre", 2, 1, 6, "Seulement pour le p\xE9rim\xE8tre.", { step: 0.25, unit: "m" })
};
var meta14 = {
  id: "buildings/structure/brass-floor-ring",
  name: "Cercle de mesure",
  nameEn: "Brass floor ring",
  category: "buildings",
  subcategory: "structure",
  version: 1,
  added: "2026-12-12",
  description: "Incrustations de laiton au sol, rail ou m\xE9ridien. E1-02, E6-02, E9-04, E4 et ETU-15.",
  tags: [
    "cercle",
    "mesure",
    "laiton",
    "rail",
    "m\xE9ridien",
    "p\xE9rim\xE8tre",
    "brass",
    "ring",
    "railway",
    "meridian",
    "complexe",
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au centre de la base, face vers +z",
  footprint: { radius: 6.15, height: 0.16 },
  animated: [],
  params: params8,
  variants: variantsOf("model", params8.model)
};
function create14(given = {}) {
  const { p, group, rng, box: box3, add, finish: finish2 } = instrument(meta14, given);
  const r = { measure: 1.2, rail: 3.5, meridian: 6, sound: 3, boundary: p.radius }[p.model], rail = p.model === "rail";
  const w = rail ? 0.1 : 0.0625, h = rail ? 0.1 : 0.014;
  for (const radius of p.model === "sound" ? [1, 2, 3] : [r]) {
    const phase = rng.range(0, 6.28);
    for (let i = 0; i < 4; i++) {
      const a = phase + i * Math.PI / 2;
      box3(brass, [0.085, h + 6e-3, w + 0.025], [radius * Math.sin(a), h / 2 + 3e-3, radius * Math.cos(a)], -0.12, 255, [
        0,
        a,
        0
      ]);
    }
    add(
      brass,
      ring({ radius: radius - w / 2, thickness: w, height: h, segments: Math.ceil(radius * 12) * 4 }),
      (x, y, z) => 0.16 + 0.14 * Math.sin(Math.atan2(z, x) * 5 + phase)
    );
  }
  const n = rail ? 24 : ["measure", "meridian"].includes(p.model) ? 36 : 0;
  for (let i = 0; i < n; i++) {
    const a = i * 2 * Math.PI / n, l = rail ? 0.16 : i % 9 === 0 ? 0.27 : 0.115;
    const d = rail ? r - 0.105 : r - l / 2;
    box3(
      brass,
      [rail ? 0.12 : 0.048, rail ? 0.15 : 0.018, l],
      [d * Math.sin(a), rail ? 0.075 : 9e-3, d * Math.cos(a)],
      rng.range(0.1, 0.38),
      255,
      [0, a, 0]
    );
  }
  if (p.model === "meridian") {
    box3(brass, [0.062, 0.015, 12], [0, 75e-4, 0], 0.25);
    for (const z of [-4, -2, 2, 4]) box3(brass, [2 * Math.sqrt(36 - z * z), 0.016, 0.062], [0, 8e-3, z], 0.18);
  }
  finish2();
  group.userData.radius = r;
  return group;
}

// src/assets/buildings/structure/glyph-column.js
var glyph_column_exports = {};
__export(glyph_column_exports, {
  create: () => create15,
  dispose: () => disposeObject,
  meta: () => meta15,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE13 from "three";
var SHAPES3 = { square: "Pilier carr\xE9 \xE0 chanfreins", fluted: "Colonne cannel\xE9e", engaged: "Demi-colonne engag\xE9e", pilaster: "Pilastre" };
var FIBERS = { none: "Sans fibre", cyan: "Fibre cyan" };
var GLYPHS4 = { lit: "Allum\xE9s", dim: "En veille", off: "\xC9teints" };
var LEVELS4 = { lit: 2, dim: 1, off: 0 };
var BASE = 0.4;
var CAPITAL = 0.5;
var params9 = {
  seed: seedParam("Change les glyphes du chapiteau, les tons et les \xE9caillures, la hauteur exacte des bagues, l'usure du pied."),
  shape: choiceParam("Forme", SHAPES3, "Pilier carr\xE9 (Sas), colonne ronde cannel\xE9e (Archives, Rotonde), demi-colonne engag\xE9e dans un mur, ou pilastre."),
  height: numberParam("Hauteur", 5, 3, 14, "Du sol au-dessus du chapiteau (5 m au Sas, 7 m aux Archives, 10 m \xE0 l'Oracle).", { step: 0.5, unit: "m" }),
  diameter: numberParam("Largeur", 0.9, 0.6, 1.2, "Largeur du f\xFBt (diam\xE8tre, ou c\xF4t\xE9 du pilier carr\xE9).", { step: 0.05, unit: "m" }),
  flutes: { type: "int", default: 16, min: 8, max: 24, label: "Cannelures", description: "Nombre de cannelures d'une colonne ronde (16 aux Archives, 12 \xE0 la Rotonde, 20 \xE0 l'Oracle)." },
  fiber: choiceParam("Fibre", FIBERS, "Une rainure verticale d'un pixel o\xF9 court une fibre de lumi\xE8re cyan (Oracle)."),
  glyphs: choiceParam("Glyphes", GLYPHS4, "La couronne de glyphes du chapiteau : allum\xE9e, en veille ou \xE9teinte."),
  glow: glowParam("Couleur des glyphes."),
  stone: stoneParam("Pierre de la colonne.", { only: ["smoked", "blackBasalt"] })
};
var meta15 = {
  id: "buildings/structure/glyph-column",
  name: "Colonne \xE0 glyphes",
  nameEn: "Glyph column",
  category: "buildings",
  subcategory: "structure",
  description: "Colonne du Complexe : base moulur\xE9e, f\xFBt de pierre fum\xE9e, deux bagues de bronze, chapiteau ceint d'une couronne de glyphes ambre. Pilier carr\xE9 \xE0 chanfreins, colonne cannel\xE9e, demi-colonne engag\xE9e ou pilastre ; de 3 \xE0 14 m ; fibre de lumi\xE8re cyan en option. Fiches SAS-03, ARC-09, GAL-11, ORA-06.",
  tags: [
    "colonne",
    "pilier",
    "pilastre",
    "demi-colonne",
    "cannelures",
    "chapiteau",
    "glyphes",
    "bronze",
    "fibre",
    "le complexe",
    "complexe",
    "ancien-tech",
    "architecture",
    "lumineux",
    "int\xE9rieur",
    "column",
    "pillar",
    "pilaster",
    "engaged column",
    "flutes",
    "capital",
    "glyphs",
    "fiber",
    "ancient complex",
    "ancient-tech",
    "architectural",
    "glowing",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-17",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre du f\xFBt (pilier, colonne) ou au nu du mur (demi-colonne, pilastre : le mur est en z \u2264 0, la colonne avance vers +z)",
  footprint: { radius: 0.85, height: 5 },
  animated: [],
  params: params9,
  variants: variantsOf("shape", params9.shape)
};
function create15(given = {}) {
  const p = resolveParams(meta15.params, given);
  const stone = STONES[p.stone];
  const shape = createRng(p.seed * 7919 + 17);
  const glyphRng = createRng(p.seed * 104729 + 71);
  const H2 = p.height;
  const D2 = p.shape === "pilaster" ? Math.min(p.diameter, 0.7) : p.diameter;
  const r = D2 / 2;
  const shaft0 = BASE, shaft1 = H2 - CAPITAL;
  const sootAt = soot(H2 * 0.5, H2, -0.24);
  const foot = (x, y) => y < 0.6 ? -0.1 * (1 - y / 0.6) : 0;
  const baseTone = shape.range(-0.06, 0.04);
  const toneAt = (x, y) => baseTone + sootAt(x, y) + foot(x, y);
  const stoneParts = [];
  const bronzeParts = [];
  const glowParts = [];
  const addStone = (g, extra = 0) => stoneParts.push(withTone(g, (x, y) => toneAt(x, y) + extra));
  const ringYs = [H2 * shape.range(0.23, 0.26), H2 * shape.range(0.7, 0.74)];
  const level = LEVELS4[p.glyphs];
  const glyphY = shaft1 + 0.12;
  const flatGlyphs = (length, x, z, rotY) => {
    const strip = glyphStrip(glyphRng, { length, rows: 2 });
    strip.rotateY(rotY);
    strip.translate(x, glyphY, z);
    glowParts.push(withShade(strip, 0));
  };
  if (p.shape === "square") {
    const c = PX * 1.5;
    const outline = [[-r + c, -r], [r - c, -r], [r, -r + c], [r, r - c], [r - c, r], [-r + c, r], [-r, r - c], [-r, -r + c]];
    addStone(buildPrism(outline, shaft0, () => shaft1));
    addStone(buildBlock([D2 + 0.24, 0.26, D2 + 0.24], [0, 0.13, 0]), -0.04);
    addStone(buildBlock([D2 + 0.12, BASE - 0.26, D2 + 0.12], [0, 0.26 + (BASE - 0.26) / 2, 0]));
    addStone(buildBlock([D2 + 0.04, 0.28, D2 + 0.04], [0, shaft1 + 0.14, 0]), -0.06);
    addStone(buildBlock([D2 + 0.3, CAPITAL - 0.28, D2 + 0.3], [0, shaft1 + 0.28 + (CAPITAL - 0.28) / 2, 0]));
    const half2 = (D2 + 0.04) / 2;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      flatGlyphs(D2 - 0.12, Math.sin(a) * half2, Math.cos(a) * half2, a);
    }
    for (const y of ringYs) bronzeParts.push(squareRing({ size: D2, y: y - PX, height: PX * 2, thickness: PX * 0.8 }));
  } else if (p.shape === "fluted") {
    addStone(fluteShaft({ radius: r, flutes: p.flutes, depth: PX * 1.2, y0: shaft0, y1: shaft1 }));
    const sides = Math.max(12, p.flutes);
    addStone(buildBlock([D2 + 0.24, 0.24, D2 + 0.24], [0, 0.12, 0]), -0.04);
    addStone(buildLathe([[0, 0.24], [r + 0.08, 0.24], [r + 0.1, 0.3], [r + 0.05, BASE - 0.04], [r + 0.02, BASE], [0, BASE]], { segments: sides, facets: true }));
    addStone(buildLathe([[0, shaft1], [r + 0.01, shaft1], [r + 0.01, shaft1 + 0.28], [0, shaft1 + 0.28]], { segments: sides, facets: true }), -0.06);
    addStone(buildLathe([[0, shaft1 + 0.28], [r + 0.08, shaft1 + 0.28], [r + 0.16, H2 - 0.06], [r + 0.16, H2], [0, H2]], { segments: sides, facets: true }));
    const strip = glyphStrip(glyphRng, { length: 2 * Math.PI * (r + 0.01) - PX * 2, rows: 2 });
    strip.translate(0, glyphY, 0);
    glowParts.push(withShade(bendAroundY(strip, r + 0.01, { concave: false }), 0));
    for (const y of ringYs) bronzeParts.push(ring({ radius: r - PX * 0.5, y: y - PX, height: PX * 2, thickness: PX * 1.2, segments: sides }));
  } else if (p.shape === "engaged") {
    addStone(fluteShaft({ radius: r, flutes: p.flutes, depth: PX * 1.2, y0: shaft0, y1: shaft1, arc: [-Math.PI / 2, Math.PI / 2] }));
    addStone(buildBlock([D2 + 0.24, 0.24, r + 0.12], [0, 0.12, (r + 0.12) / 2]), -0.04);
    addStone(buildBlock([D2 + 0.12, BASE - 0.24, r + 0.06], [0, 0.24 + (BASE - 0.24) / 2, (r + 0.06) / 2]));
    addStone(buildBlock([D2 + 0.04, 0.28, r + 0.02], [0, shaft1 + 0.14, (r + 0.02) / 2]), -0.06);
    addStone(buildBlock([D2 + 0.3, CAPITAL - 0.28, r + 0.15], [0, shaft1 + 0.28 + (CAPITAL - 0.28) / 2, (r + 0.15) / 2]));
    flatGlyphs(D2 - 0.1, 0, r + 0.02, 0);
    for (const y of ringYs) {
      const band = buildBlock([Math.PI * (r + PX * 0.3), PX * 2, PX], [0, y, PX * 0.5]);
      bronzeParts.push(bendAroundY(band, r - PX * 0.4, { concave: false }));
    }
  } else {
    const depth = 0.4;
    addStone(buildBlock([D2, shaft1 - shaft0, depth], [0, (shaft0 + shaft1) / 2, depth / 2]));
    addStone(buildBlock([D2 + 0.2, BASE, depth + 0.1], [0, BASE / 2, (depth + 0.1) / 2]), -0.04);
    addStone(buildBlock([D2 + 0.04, 0.28, depth + 0.02], [0, shaft1 + 0.14, (depth + 0.02) / 2]), -0.06);
    addStone(buildBlock([D2 + 0.24, CAPITAL - 0.28, depth + 0.12], [0, shaft1 + 0.28 + (CAPITAL - 0.28) / 2, (depth + 0.12) / 2]));
    flatGlyphs(D2 - 0.1, 0, depth + 0.02, 0);
    addStone(buildBlock([D2 - 0.2, shaft1 - shaft0 - 0.5, PX * 0.5], [0, (shaft0 + shaft1) / 2, depth + PX * 0.25]), -0.12);
    for (const y of ringYs) {
      bronzeParts.push(buildBlock([D2 + PX * 1.6, PX * 2, PX * 0.8], [0, y, depth + PX * 0.4]));
      for (const s of [-1, 1]) bronzeParts.push(buildBlock([PX * 0.8, PX * 2, depth], [s * (D2 / 2 + PX * 0.4), y, depth / 2]));
    }
  }
  const front = p.shape === "engaged" || p.shape === "pilaster";
  for (let i = 0; i < 5; i++) {
    const y = shape.range(shaft0 + 0.3, shaft1 - 0.3);
    const a = front ? shape.range(-1.2, 1.2) : shape.range(0, Math.PI * 2);
    const rr = p.shape === "pilaster" ? 0 : r - PX * 0.2;
    const x = p.shape === "pilaster" ? shape.range(-D2 / 2 + 0.1, D2 / 2 - 0.1) : Math.sin(a) * rr;
    const z = p.shape === "pilaster" ? 0.4 : Math.cos(a) * rr;
    const chip = buildBlock([PX * shape.int(1, 2), PX * shape.int(1, 3), PX * 0.6], [x, y, z], [0, a, 0]);
    stoneParts.push(withTone(chip, 0.3));
  }
  if (p.fiber === "cyan") {
    const z = p.shape === "pilaster" ? 0.4 + PX * 0.5 : p.shape === "square" ? r : r - PX * 0.6;
    const a = p.shape === "fluted" || p.shape === "engaged" ? Math.PI / p.flutes : 0;
    const fiber = buildBlock([PX, shaft1 - shaft0 - 0.1, PX * 0.6], [0, (shaft0 + shaft1) / 2, z]);
    fiber.rotateY(a);
    glowParts.push(withShade(fiber, 1));
  }
  const group = new THREE13.Group();
  group.name = meta15.name;
  const stoneMesh = new THREE13.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: shape.int(0, 96), id: 20, grain: 0.06 }));
  stoneMesh.name = "column";
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  const bronze = new THREE13.Mesh(mergeToned(bronzeParts), metalMaterial(METALS.patinatedBronze, { id: 21 }));
  bronze.name = "rings";
  bronze.castShadow = true;
  group.add(bronze);
  const glow2 = new THREE13.Mesh(mergeToned(glowParts), glowMixMaterial([[p.glow, level], ["cyan", 2]], { id: 22 }));
  glow2.name = "glyphs";
  group.add(glow2);
  group.userData.asset = { id: meta15.id, params: p };
  return group;
}

// src/assets/buildings/structure/energy-pit.js
var energy_pit_exports = {};
__export(energy_pit_exports, {
  create: () => create16,
  dispose: () => disposeObject,
  meta: () => meta16,
  setWind: () => setWind,
  tick: () => tick
});
var meta16 = studyMeta(
  "buildings/structure/energy-pit",
  "Fosse du C\u0153ur",
  "Energy pit",
  3.28,
  4,
  "Puits profond \xE0 grille de fond, seize montants de protection et \xE9vents lumineux.",
  { hot: "Sous tension", cold: "Repos" },
  "state",
  ["steam"]
);
function create16(given = {}) {
  const { p, rng, box: box3, complete, radial, drum: drum2, hoop, gem, brass: brass2 } = workshop(meta16, given);
  hoop("stone", 3.13, 0.14, 3, 1.5, -0.17, 255, 32);
  drum2("stone", 3, 0.12, 0, -0.52, 255, 32);
  for (let i = -9; i <= 9; i++) {
    const l = 2 * Math.sqrt(9 - i * i * 0.09);
    box3(brass2, [l, 0.05, 0.056], [0, 0.18, i * 0.3]);
    box3(brass2, [0.056, 0.05, l], [i * 0.3, 0.18, 0]);
  }
  radial(16, (a, x, z) => {
    box3(brass2, [0.08, 1.06, 0.08], [x * 3.18, 3.52, z * 3.18]);
    gem(p.state === "hot" ? "cyan" : brass2, x * 2.35, 0.24, z * 2.35, rng.range(0.06, 0.14));
  });
  for (const y of [3, 3.49, 3.97]) hoop(brass2, 3.23, 0.1, 0.074, y, 0.19, 255, 16);
  if (p.state === "cold") return complete();
  radial(16, (a, x, z, i) => {
    for (let j = 0; j < 4; j++)
      box3(
        "cyan",
        [0.045, 0.04, 0.055],
        [x * 2.35 + rng.range(-0.16, 0.16), 0.32 + j * 0.108, z * 2.35 + rng.range(-0.16, 0.16)],
        0,
        i % 4
      );
  });
  return complete(4, (ms, t) => {
    for (let i = 0; i < 4; i++) {
      const phase = (t * 0.36 + i * 0.25) % 1;
      const k = 1 - phase ** 5;
      ms[i].makeScale(k, k, k).setPosition(0.08 * Math.sin(t + i), phase * 3.4, 0);
    }
  });
}

// src/assets/buildings/structure/straight-stair.js
var straight_stair_exports = {};
__export(straight_stair_exports, {
  create: () => create17,
  dispose: () => disposeObject,
  meta: () => meta17,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE14 from "three";
var MODELS3 = { grating: "Caillebotis (galeries)", stone: "Pierre (gradins)", service: "Service (fonte, raide)" };
var RAILS = { both: "Des deux c\xF4t\xE9s", left: "\xC0 gauche", right: "\xC0 droite", none: "Aucune (entre deux murs)" };
var RISE = 0.18;
var GOING = { grating: 0.28, stone: 0.3, service: 0.22 };
var RAIL_H2 = 0.9;
var params10 = {
  seed: seedParam("Change les tons des marches, une plaque de marche remplac\xE9e, le pas des barreaux, un barreau tordu, l'usure des nez du bas."),
  model: choiceParam("Mod\xE8le", MODELS3, "Caillebotis de bronze sur limons rivet\xE9s (galeries de E5, cabine de E10), marches pleines de pierre fum\xE9e, ou escalier de service de fonte, \xE9troit et raide (E7)."),
  height: numberParam("Hauteur", 3, 1, 6, "Hauteur d'arriv\xE9e (3 m : galerie de l'\xC9veil, 17 marches ; 3,5 m : cabine de la Porte, 20 marches).", { step: 0.1, unit: "m" }),
  width: numberParam("Largeur", 1, 0.8, 1.6, "Largeur des marches (le service est r\xE9duit \xE0 0,9 m au plus).", { step: 0.05, unit: "m" }),
  rails: choiceParam("Rampes", RAILS, "C\xF4t\xE9s qui ont une rampe (vu du bas, en montant) ; c\xF4t\xE9 mur, pas de rampe.", "both"),
  landing: numberParam("Palier", 0, 0, 2, "Longueur du palier en haut (0 : la derni\xE8re marche arrive sur la galerie).", { step: 0.1, unit: "m" })
};
var meta17 = {
  id: "buildings/structure/straight-stair",
  name: "Escalier droit",
  nameEn: "Straight staircase",
  category: "buildings",
  subcategory: "structure",
  description: "Escalier droit du Complexe, marches de 0,18 m : caillebotis de bronze sur limons rivet\xE9s, gradins de pierre fum\xE9e, ou escalier de service de fonte, \xE9troit et raide. Nez de laiton, rampes d'un c\xF4t\xE9, des deux ou d'aucun, palier en option. Praticable. Escaliers de E5-06, E10-04 et de E7.",
  tags: [
    "escalier",
    "escalier droit",
    "marches",
    "limon",
    "rampe",
    "palier",
    "rivets",
    "caillebotis",
    "fonte",
    "bronze",
    "laiton",
    "pierre fum\xE9e",
    "galerie",
    "le complexe",
    "complexe",
    "ancien-tech",
    "praticable",
    "int\xE9rieur",
    "staircase",
    "straight stair",
    "steps",
    "stringer",
    "handrail",
    "landing",
    "riveted",
    "grating",
    "cast iron",
    "brass",
    "smoked stone",
    "service stair",
    "ancient complex",
    "ancient-tech",
    "walkable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-19",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol au milieu de l'emprise (le nez de la 1re marche est en z = +longueur / 2) ; l'escalier monte vers \u2212z",
  footprint: { radius: 2.4, height: 3.95 },
  animated: [],
  params: params10,
  variants: variantsOf("model", params10.model)
};
function create17(given = {}) {
  const p = resolveParams(meta17.params, given);
  const rng = createRng(p.seed * 7919 + 223);
  const model = p.model;
  const H2 = p.height;
  const W4 = model === "service" ? Math.min(0.9, p.width) : p.width;
  const n = Math.max(2, Math.round(H2 / RISE));
  const rise = H2 / n;
  const g = GOING[model];
  const run = (n - 1) * g;
  const L2 = p.landing;
  const treads = [];
  for (let k = 1; k < n; k++) treads.push({ z0: -(k - 1) * g, z1: -k * g, top: k * rise });
  const lineAt = (z) => THREE14.MathUtils.clamp(rise * (-z / g + 0.5), rise, H2);
  const left = p.rails === "both" || p.rails === "left";
  const right = p.rails === "both" || p.rails === "right";
  const steps = [], frame = [], brass2 = [];
  const patched = rng.int(2, n - 2);
  const stringerW = model === "service" ? 0.04 : 0.05;
  const SX = W4 / 2 + stringerW / 2;
  const tread = (z0, z1, top, k, depth = z0 - z1) => {
    const zc = (z0 + z1) / 2;
    const base = rng.range(-0.08, 0.06) + (k === patched ? 0.22 : 0);
    if (model === "stone") {
      steps.push(withTone(buildBlock([W4, top, depth + 0.01], [0, top / 2, zc]), (x, y, z, nx, ny) => ny > 0.5 ? base : base - 0.2 - (y > top - 0.04 ? 0 : 0.05)));
    } else if (model === "grating") {
      const T2 = 0.05;
      const tone = (extra) => (x, y, z, nx, ny) => base + extra - 0.12 + (ny > 0.5 ? 0 : -0.12);
      steps.push(withTone(buildBlock([W4, T2, PX * 1.4], [0, top - T2 / 2, z0 - PX * 0.7]), tone(0.1)));
      steps.push(withTone(buildBlock([W4, T2, PX], [0, top - T2 / 2, z1 + PX / 2]), tone(0)));
      const bars = Math.max(3, Math.round(W4 / (PX * 2.2)));
      for (let i = 1; i < bars; i++) {
        const x = -W4 / 2 + W4 * i / bars;
        steps.push(withTone(buildBlock([PX * 0.5, T2 * 0.8, depth - PX * 2.2], [x, top - T2 * 0.4, zc]), tone(-0.05)));
      }
      steps.push(withTone(buildBlock([W4, T2 * 0.4, PX * 0.5], [0, top - T2 * 0.2, zc]), tone(-0.15)));
    } else {
      steps.push(withTone(buildBlock([W4, 0.04, depth], [0, top - 0.02, zc]), (x, y, z, nx, ny) => ny > 0.5 ? base : base - 0.15));
      for (const f of [0.3, 0.65]) steps.push(withTone(buildBlock([W4 - 0.08, 6e-3, PX * 0.5], [0, top + 3e-3, z0 - depth * f]), base + 0.25));
    }
    if (model !== "service") brass2.push(withTone(buildBlock([W4 - 0.02, PX * 0.6, PX * 0.9], [0, top - PX * 0.3 + 2e-3, z0 - PX * 0.45]), k <= 3 ? 0.3 : 0.1));
  };
  treads.forEach((tr, i) => tread(tr.z0, tr.z1, tr.top, i + 1));
  if (L2 > 0) {
    if (model === "stone") steps.push(withTone(buildBlock([W4, H2, L2], [0, H2 / 2, -run - L2 / 2]), (x, y, z, nx, ny) => ny > 0.5 ? -0.02 : -0.22));
    else {
      steps.push(withTone(buildBlock([W4, 0.06, L2], [0, H2 - 0.03, -run - L2 / 2]), (x, y, z, nx, ny) => ny > 0.5 ? 0 : -0.15));
      for (const s of [-1, 1]) frame.push(withTone(buildBlock([0.08, H2 - 0.06, 0.08], [s * (W4 / 2 - 0.04), (H2 - 0.06) / 2, -run - L2 + 0.06]), -0.1));
    }
  }
  if (model !== "stone") {
    const depthS = model === "service" ? 0.22 : 0.3;
    for (const s of [-1, 1]) {
      const a = new THREE14.Vector3(s * SX, depthS / 2 - 0.02, 0.05);
      const b = new THREE14.Vector3(s * SX, H2 - depthS / 2 + 0.04, -run + 0.05);
      frame.push(withTone(beam(a, b, depthS, stringerW, 0, new THREE14.Vector3(1, 0, 0)), (x, y, z, nx, ny) => Math.abs(nx) > 0.5 ? -0.04 : ny > 0.3 ? 0.1 : -0.2));
      if (L2 > 0) frame.push(withTone(buildBlock([stringerW, depthS * 0.7, L2], [s * SX, H2 - depthS * 0.35, -run - L2 / 2]), -0.02));
      const off = new THREE14.Vector3(s * (stringerW / 2 + 2e-3), 0, 0);
      const r0 = a.clone().add(off).setY(a.y + depthS * 0.28), r1 = b.clone().add(off).setY(b.y + depthS * 0.28);
      frame.push(withTone(rivetRow(r0, r1, { spacing: 0.22, normal: [s, 0, 0] }), 0.15));
      frame.push(withTone(buildBlock([stringerW + 0.03, 0.06, 0.16], [s * SX, 0.03, 0.02]), -0.2));
    }
  }
  const every = rng.chance(0.5) ? 2 : 3;
  const posts = Math.max(1, Math.floor((n - 2) / every));
  const bent = every * rng.int(1, posts);
  const missing = rng.chance(0.5) ? every * rng.int(1, posts) : -1;
  const railX = model === "stone" ? W4 / 2 - 0.04 : SX;
  for (const [s, on] of [[-1, left], [1, right]]) {
    if (!on) continue;
    const x = s * railX;
    const foot = 0.12;
    const post2 = (z, y0, y1) => frame.push(withTone(buildBlock([PX * 1.6, y1 - y0, PX * 1.6], [x, (y0 + y1) / 2, z]), 0.05));
    post2(-foot, 0, lineAt(-foot) + RAIL_H2 + 0.05);
    treads.forEach((tr, i) => {
      if (i === 0 || i % every !== 0 || i === missing && s > 0) return;
      const z = (tr.z0 + tr.z1) / 2;
      const lean = i === bent ? rng.range(0.03, 0.07) : 0;
      frame.push(withTone(beam([x, tr.top, z], [x + lean * s, lineAt(z) + RAIL_H2, z - lean], PX, PX), i === bent ? -0.12 : 0));
    });
    const zEnd = -run - (L2 > 0 ? L2 - 0.06 : 0);
    post2(zEnd, H2, H2 + RAIL_H2 + 0.05);
    brass2.push(withTone(beam([x, lineAt(-foot) + RAIL_H2, -foot], [x, H2 + RAIL_H2, -run], 0.05, 0.045), (px, py, pz, nx, ny) => ny > 0.5 ? 0.2 : -0.1));
    if (L2 > 0) brass2.push(withTone(beam([x, H2 + RAIL_H2, -run], [x, H2 + RAIL_H2, zEnd], 0.05, 0.045), 0.15));
    if (model === "service") frame.push(withTone(beam([x, lineAt(-foot) + RAIL_H2 * 0.5, -foot], [x, H2 + RAIL_H2 * 0.5, -run], PX, PX), 0));
  }
  const group = new THREE14.Group();
  group.name = meta17.name;
  const Z0 = (run + L2) / 2;
  const stepMaterial = model === "stone" ? stoneMaterial(STONES.smoked, { seed: p.seed, id: 20 }) : metalMaterial(model === "service" ? METALS.castIron : METALS.patinatedBronze, { id: 32, tone: true });
  const frameMaterial = metalMaterial(model === "service" ? METALS.castIron : METALS.patinatedBronze, { id: 30, tone: true });
  const meshes = [["steps", steps, stepMaterial], ["frame", frame, frameMaterial], ["brass", brass2, metalMaterial(METALS.blackenedBrass, { id: 31, tone: true })]];
  for (const [name, parts, material] of meshes) {
    if (!parts.length) continue;
    const geometry = mergeToned(parts);
    geometry.translate(0, 0, Z0);
    const mesh = new THREE14.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const zMin = -run - L2;
  const treadAt = (z) => {
    if (z > 0 || z < zMin) return null;
    if (z < -run) return H2;
    return Math.min(n - 1, Math.floor(-z / g) + 1) * rise;
  };
  const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;
  const thick = model === "stone" ? Infinity : model === "service" ? 0.05 : 0.06;
  const walk = {
    heightAt(x, z, y, up = 0.4) {
      z -= Z0;
      if (Math.abs(x) > W4 / 2) return -Infinity;
      const h = treadAt(z);
      return h !== null && h <= y + up ? h : -Infinity;
    },
    occupied(x, z, radius, y0, y1) {
      z -= Z0;
      if (z - radius > 0 || z + radius < zMin || Math.abs(x) - radius > SX + 0.05) return false;
      if (Math.abs(x) - radius < W4 / 2) {
        for (const dz of [-radius, 0, radius]) {
          const h = treadAt(z + dz);
          if (h !== null && overlaps(y0, y1, Math.max(0, h - thick), h)) return true;
        }
      }
      for (const [s, on] of [[-1, left], [1, right]]) {
        if (Math.abs(x - s * railX) >= radius) continue;
        const h = treadAt(THREE14.MathUtils.clamp(z, zMin, 0)) ?? 0;
        if (on && overlaps(y0, y1, h, h + RAIL_H2)) return true;
        if (model !== "stone" && overlaps(y0, y1, Math.max(0, h - 0.35), h)) return true;
      }
      return false;
    }
  };
  group.userData.walk = walk;
  group.userData.stair = {
    height: H2,
    rise,
    going: g,
    width: W4,
    run: run + L2,
    foot: new THREE14.Vector3(0, 0, Z0 + 0.3),
    top: new THREE14.Vector3(0, H2, Z0 - run - Math.max(L2, 0.3)),
    treads: treads.map((t) => ({ z0: t.z0 + Z0, z1: t.z1 + Z0, top: t.top }))
  };
  group.userData.asset = { id: meta17.id, params: p };
  return group;
}

// src/assets/buildings/structure/glyph-floor-slab.js
var glyph_floor_slab_exports = {};
__export(glyph_floor_slab_exports, {
  create: () => create18,
  dispose: () => disposeObject,
  meta: () => meta18,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE15 from "three";
var SIZE = 2;
var THICK2 = 0.2;
var VARIANTS2 = { intact: "Intacte", cracked: "Fissur\xE9e", worn: "Us\xE9e", trapdoor: "\xC0 trappe", stained: "Tach\xE9e (huile, limaille)" };
var GROOVES = { dark: "Trait sombre", amber: "Lueur ambre tr\xE8s faible" };
var params11 = {
  seed: seedParam("Change les glyphes de la rainure, le ton de la dalle, le trac\xE9 de la fissure, la place de la trappe, les taches."),
  variant: choiceParam("\xC9tat", VARIANTS2, "Intacte, fissur\xE9e, us\xE9e au centre (passage), \xE0 trappe de 0,6 m, ou tach\xE9e (Atelier)."),
  stone: stoneParam("Pierre de la dalle.", { only: ["blackBasalt", "smoked"] }),
  groove: choiceParam("Rainure", GROOVES, "La rainure de glyphes : un trait sombre, ou une lueur ambre \xE0 peine allum\xE9e.")
};
var meta18 = {
  id: "buildings/structure/glyph-floor-slab",
  name: "Dalle de sol \xE0 glyphes",
  nameEn: "Glyph floor slab",
  category: "buildings",
  subcategory: "structure",
  description: "Dalle de basalte de 2 \xD7 2 m du Complexe, pos\xE9e sur la grille de 2 m : une rainure de glyphes \xE0 traits droits court le long du bord et en diagonale (vers la porte, une fois tourn\xE9e). Intacte, fissur\xE9e, us\xE9e, \xE0 trappe de bronze ou tach\xE9e d'huile et de limaille. Fiche SAS-01.",
  tags: [
    "dalle",
    "sol",
    "carrelage",
    "basalte",
    "glyphes",
    "rainure",
    "trappe",
    "fissure",
    "le complexe",
    "complexe",
    "ancien-tech",
    "modulaire",
    "grille de 2 m",
    "int\xE9rieur",
    "floor slab",
    "floor",
    "tile",
    "basalt",
    "glyphs",
    "groove",
    "trapdoor",
    "crack",
    "ancient complex",
    "ancient-tech",
    "modular",
    "2 m grid",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-17",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol (dessous de la dalle), au centre ; dessus \xE0 0,20 m (le monde la pose \xE0 y = \u22120,20) ; la diagonale va de (\u2212x, \u2212z) vers (+x, +z)",
  footprint: { radius: 1.42, height: 0.24 },
  animated: [],
  params: params11,
  variants: variantsOf("variant", params11.variant)
};
function create18(given = {}) {
  const p = resolveParams(meta18.params, given);
  const stone = STONES[p.stone];
  const glyphRng = createRng(p.seed * 7919 + 17);
  const shape = createRng(p.seed * 104729 + 71);
  const noise = createNoise3(p.seed + 5);
  const half2 = (SIZE - PX) / 2;
  const top = THICK2;
  const trap = p.variant === "trapdoor" ? { x: Math.round(shape.range(-0.3, 0.3) / PX) * PX, z: Math.round(shape.range(-0.3, 0.3) / PX) * PX, s: 0.6 } : null;
  const inTrap = (x, z, margin = 0) => trap && Math.abs(x - trap.x) < trap.s / 2 + margin && Math.abs(z - trap.z) < trap.s / 2 + margin;
  const baseTone = -0.17 + shape.range(-0.05, 0.05);
  const stain = (x, z) => noise(x * 1.4 + 3, 0.5, z * 1.4);
  const tone = (x, y2, z) => {
    if (y2 < top - 0.01) return baseTone + 0.07;
    let t = baseTone;
    if (p.variant === "worn") t += 0.5 * Math.max(0, 1 - Math.hypot(x * 1.2, z) / 1.15) ** 0.9;
    if (p.variant === "stained") t -= 0.4 * THREE15.MathUtils.smoothstep(stain(x, z), 0.56, 0.66);
    return t;
  };
  const body = withTone(buildBlock([half2 * 2, THICK2 - 4e-3, half2 * 2], [0, (THICK2 - 4e-3) / 2, 0]), tone);
  const surface = new THREE15.PlaneGeometry(half2 * 2, half2 * 2, 12, 12);
  surface.deleteAttribute("uv");
  surface.rotateX(-Math.PI / 2);
  surface.translate(0, top, 0);
  withTone(surface, tone);
  const stoneParts = [body, surface];
  if (p.variant === "cracked") {
    const side = shape.int(0, 3);
    const t0 = shape.range(-0.6, 0.6);
    const start = [[t0, -half2], [half2, t0], [t0, half2], [-half2, t0]][side];
    const inward = [[0, 1], [-1, 0], [0, -1], [1, 0]][side];
    let [x, z] = start;
    let [dx, dz] = inward;
    const points = [[x, z]];
    const steps = shape.int(5, 8);
    for (let i = 0; i < steps; i++) {
      const a = shape.range(-0.7, 0.7);
      const c = Math.cos(a), s = Math.sin(a);
      [dx, dz] = [dx * c - dz * s, dx * s + dz * c];
      const len = shape.range(0.15, 0.32);
      x = THREE15.MathUtils.clamp(x + dx * len, -half2 + 0.05, half2 - 0.05);
      z = THREE15.MathUtils.clamp(z + dz * len, -half2 + 0.05, half2 - 0.05);
      points.push([x, z]);
    }
    const crackLine = (pts) => {
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx2, bz2] = pts[i];
        stoneParts.push(withTone(beam([ax, top + 3e-3, az], [bx2, top + 3e-3, bz2], PX, 6e-3), -1.2));
      }
    };
    crackLine(points);
    const from = points[shape.int(2, points.length - 2)];
    const branch = [from];
    let [bx, bz] = from;
    const ba = shape.range(0.8, 1.6) * (shape.chance(0.5) ? 1 : -1);
    for (let i = 0; i < 3; i++) {
      bx += (dx * Math.cos(ba) - dz * Math.sin(ba)) * 0.16;
      bz += (dx * Math.sin(ba) + dz * Math.cos(ba)) * 0.16;
      branch.push([THREE15.MathUtils.clamp(bx, -half2, half2), THREE15.MathUtils.clamp(bz, -half2, half2)]);
    }
    crackLine(branch);
  }
  if (p.variant === "stained") {
    for (let i = 0; i < 26; i++) {
      const x = shape.range(-half2 + 0.1, half2 - 0.1), z = shape.range(-half2 + 0.1, half2 - 0.1);
      if (stain(x, z) < 0.5 && !shape.chance(0.25)) continue;
      stoneParts.push(withTone(buildBlock([PX * 0.7, 6e-3, PX * 0.7], [x, top + 3e-3, z], [0, shape.range(0, 1.5), 0]), 0.6));
    }
  }
  const group = new THREE15.Group();
  group.name = meta18.name;
  const stoneMesh = new THREE15.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: shape.int(0, 96), id: 20, grain: 0.07 }));
  stoneMesh.name = "slab";
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  const grooveParts = [];
  const inset = 0.25;
  const edge = half2 - inset;
  const y = top + 2e-3;
  const dash = (ax, az, bx, bz) => {
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if (inTrap(mx, mz, 0.05)) return;
    grooveParts.push(beam([ax, y, az], [bx, y, bz], PX, 4e-3));
  };
  const runLine = (ax, az, bx, bz) => {
    const length = Math.hypot(bx - ax, bz - az);
    const columns = Math.floor(length / PX);
    for (const [c, , n] of straightGlyphRuns(glyphRng, columns, 1)) {
      const t0 = c / columns, t1 = (c + n) / columns;
      dash(ax + (bx - ax) * t0, az + (bz - az) * t0, ax + (bx - ax) * t1, az + (bz - az) * t1);
    }
  };
  const corners = [[-edge, -edge], [edge, -edge], [edge, edge], [-edge, edge]];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = corners[i], [bx, bz] = corners[(i + 1) % 4];
    dash(ax, az, bx, bz);
    const length = Math.hypot(bx - ax, bz - az);
    const columns = Math.floor(length / PX);
    const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
    const [nx, nz] = [-uz, ux];
    for (const [c, , n] of straightGlyphRuns(glyphRng, columns, 1)) {
      if (n < 2 || !glyphRng.chance(0.35)) continue;
      const cx = ax + ux * (c + 0.5) * PX, cz = az + uz * (c + 0.5) * PX;
      dash(cx, cz, cx + nx * PX * 2, cz + nz * PX * 2);
    }
  }
  runLine(-edge + 0.1, -edge + 0.1, edge - 0.1, edge - 0.1);
  const grooveMaterial = p.groove === "amber" ? glowMaterial("amber", { level: 1, id: 21 }) : createToonMaterial({ ramp: [stone.ink, stone.ink], steps: [0.5], unlit: true, outline: false, glow: false, id: 21 });
  const groove = new THREE15.Mesh(mergeGeometries(grooveParts), grooveMaterial);
  groove.name = "groove";
  group.add(groove);
  if (trap) {
    const { x, z, s } = trap;
    const h = 0.03;
    const w = PX;
    const bronzeParts = [
      buildBlock([s + w * 2, h, w], [x, top + h / 2, z - s / 2 - w / 2]),
      buildBlock([s + w * 2, h, w], [x, top + h / 2, z + s / 2 + w / 2]),
      buildBlock([w, h, s], [x - s / 2 - w / 2, top + h / 2, z]),
      buildBlock([w, h, s], [x + s / 2 + w / 2, top + h / 2, z]),
      withTone(buildBlock([s, 0.012, s], [x, top + 6e-3, z]), -0.62),
      buildBlock([PX * 2, 0.02, PX], [x - s / 4, top + 0.022, z - s / 2 + PX * 0.5]),
      buildBlock([PX * 2, 0.02, PX], [x + s / 4, top + 0.022, z - s / 2 + PX * 0.5])
    ];
    const handle = ring({ radius: 0.05, height: 0.012, thickness: PX * 0.7, segments: 8, y: top + 0.012 });
    handle.translate(x, 0, z + s / 2 - 0.12);
    bronzeParts.push(handle);
    const bronze = new THREE15.Mesh(mergeToned(bronzeParts), metalMaterial(METALS.patinatedBronze, { id: 22, tone: true }));
    bronze.name = "trapdoor";
    bronze.castShadow = true;
    bronze.receiveShadow = true;
    group.add(bronze);
  }
  group.userData.asset = { id: meta18.id, params: p };
  return group;
}

// src/assets/buildings/structure/scaffold.js
var scaffold_exports = {};
__export(scaffold_exports, {
  create: () => create19,
  dispose: () => disposeObject,
  meta: () => meta19,
  setWind: () => setWind,
  tick: () => tick
});
var meta19 = studyMeta(
  "buildings/structure/scaffold",
  "\xC9chafaudage d\u2019acc\xE8s",
  "Scaffold",
  1.36,
  2.6,
  "Platelage de bois sur tubes crois\xE9s \xE0 manchons et \xE9chelle lat\xE9rale.",
  { full: "Garde-corps", low: "Sans lisse" },
  "model",
  []
);
function create19(given = {}) {
  const { p, rng, box: box3, complete, rod, sides, brass: brass2 } = workshop(meta19, given);
  for (const s of sides) {
    for (const v of sides) {
      box3(brass2, [0.075, 2.6, 0.075], [s * 1.14, 1.3, v * 0.54]);
      for (const y of [0.08, 0.87, 1.9]) box3(brass2, [0.12, 0.1, 0.12], [s * 1.14, y, v * 0.54], 0.26);
    }
    rod(brass2, [-1.14, 0, 0.54 * s], [1.14, 0.86, 0.54 * s], 0.05);
    if (p.model === "full") box3(brass2, [2.35, 0.065, 0.065], [0, 1.9, s * 0.54]);
  }
  for (let i = 0; i < 7; i++)
    box3("wood", [0.33, 0.08, rng.range(1.13, 1.2)], [(i - 3) * 0.338, 0.86, 0], rng.range(-0.14, 0.21));
  for (let i = 0; i < 4; i++) box3(brass2, [0.06, 0.06, 1.08], [1.14, 0.2 + i * 0.215, 0], 0.15);
  return complete();
}

// src/assets/buildings/structure/spiral-stair.js
var spiral_stair_exports = {};
__export(spiral_stair_exports, {
  create: () => create20,
  dispose: () => disposeObject,
  meta: () => meta20,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE16 from "three";
var MODELS4 = { stone: "Pierre (Archives)", grating: "Caillebotis (salle 6, C\u0153ur)" };
var TURNS = { left: "Monte vers la gauche", right: "Monte vers la droite" };
var R = 1.1;
var CORE = 0.15;
var RISE2 = 0.18;
var LANDING = THREE16.MathUtils.degToRad(64);
var MAX_STEP = THREE16.MathUtils.degToRad(18);
var RAIL_R = R - 0.05;
var RAIL_H3 = 0.95;
var GAP = THREE16.MathUtils.degToRad(26);
var params12 = {
  seed: seedParam("Change les tons des marches, une marche \xE9corn\xE9e, le pas des barreaux (2 ou 3 marches), un barreau tordu ou manquant, les bagues du noyau et son pommeau."),
  model: choiceParam("Mod\xE8le", MODELS4, "Marches de pierre fum\xE9e \xE0 nez de laiton (Archives), ou marches en caillebotis de bronze (salle 6, C\u0153ur)."),
  height: numberParam("Hauteur", 3.4, 2, 6, "Hauteur du palier (3,4 m : mezzanine des Archives ; 4 m : balcons de la salle 6 et du C\u0153ur). Le nombre de marches en d\xE9coule (19 pour 3,4 m, 22 pour 4 m).", { step: 0.1, unit: "m" }),
  turn: choiceParam("Sens", TURNS, "En montant, l'escalier tourne vers la gauche (sens trigonom\xE9trique vu de dessus) ou vers la droite.")
};
var meta20 = {
  id: "buildings/structure/spiral-stair",
  name: "Escalier \xE0 vis",
  nameEn: "Spiral staircase",
  category: "buildings",
  subcategory: "structure",
  description: "Escalier \xE0 vis du Complexe, \xD8 2,2 m : marches de 0,18 m en \xE9ventail autour d'un noyau de bronze, limon qui suit l'h\xE9lice, rampe de laiton sur barreaux d'un pixel, palier ouvert face \xE0 +z. Marches de pierre fum\xE9e \xE0 nez de laiton ou en caillebotis de bronze ; hauteur de 2 \xE0 6 m, sens au choix. Praticable (on y monte marche par marche). Fiches ARC-13, E6-05, COE-02.",
  tags: [
    "escalier",
    "escalier \xE0 vis",
    "colima\xE7on",
    "marches",
    "noyau",
    "rampe",
    "limon",
    "palier",
    "mezzanine",
    "bronze",
    "laiton",
    "pierre fum\xE9e",
    "caillebotis",
    "le complexe",
    "complexe",
    "ancien-tech",
    "praticable",
    "int\xE9rieur",
    "staircase",
    "spiral staircase",
    "winding stair",
    "steps",
    "newel",
    "handrail",
    "stringer",
    "landing",
    "brass",
    "smoked stone",
    "grating",
    "ancient complex",
    "ancient-tech",
    "walkable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-19",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol sur l'axe du noyau ; le palier est en haut (`height`), ouvert vers +z",
  footprint: { radius: 1.15, height: 4.5 },
  animated: [],
  params: params12,
  variants: [
    ...variantsOf("model", params12.model),
    { id: "tall", name: "Haute (4 m, vers la droite)", params: { height: 4, turn: "right" } }
  ]
};
function create20(given = {}) {
  const p = resolveParams(meta20.params, given);
  const rng = createRng(p.seed * 7919 + 211);
  const H2 = p.height;
  const n = Math.max(4, Math.round(H2 / RISE2));
  const rise = H2 / n;
  const step = Math.min(MAX_STEP, (Math.PI * 2 - LANDING) / (n - 1));
  const dir = p.turn === "left" ? 1 : -1;
  const t0 = -LANDING / 2 - (n - 1) * step;
  const at = (r, t, y) => new THREE16.Vector3(Math.sin(dir * t) * r, y, Math.cos(dir * t) * r);
  const xz = (r, t) => [Math.sin(dir * t) * r, Math.cos(dir * t) * r];
  const treads = [];
  for (let k = 1; k < n; k++) treads.push({ a0: t0 + (k - 1) * step, a1: t0 + k * step, top: k * rise });
  const landing = { a0: -LANDING / 2, a1: LANDING / 2, top: H2 };
  const lineAt = (t) => Math.min(H2, rise * ((t - t0) / step + 0.5));
  const treadParts = [], bronze = [], brass2 = [];
  const grating = p.model === "grating";
  const chipped = rng.int(2, n - 2);
  const wedge = (r0, r1, a0, a1) => {
    const segs = Math.max(1, Math.ceil((a1 - a0) / THREE16.MathUtils.degToRad(9)));
    const pts = [xz(r0, a0)];
    for (let s = 0; s <= segs; s++) pts.push(xz(r1, a0 + (a1 - a0) * s / segs));
    pts.push(xz(r0, a1));
    return pts;
  };
  const slab = (a0, a1, top2, k) => {
    if (!grating) {
      const g = buildPrism(wedge(CORE * 0.9, R, a0 - THREE16.MathUtils.degToRad(2.5), a1), top2 - 0.14, () => top2);
      const base = rng.range(-0.08, 0.06) + (k === chipped ? -0.18 : 0);
      treadParts.push(withTone(g, (x, y, z, nx, ny) => ny > 0.5 ? base : base - 0.2));
      brass2.push(withTone(beam(at(CORE + 0.03, a0, top2 - PX * 0.3), at(R - 0.03, a0, top2 - PX * 0.3), PX * 0.9, PX * 0.6), k === chipped ? -0.1 : 0.15));
    } else {
      const T2 = 0.05;
      const tone = rng.range(-0.08, 0.06);
      const edge = (u, v, w, h, extra = 0) => treadParts.push(withTone(beam(u, v, w, h), tone + extra));
      edge(at(CORE, a0, top2 - T2 / 2), at(R, a0, top2 - T2 / 2), PX * 1.4, T2, 0.1);
      edge(at(CORE, a1, top2 - T2 / 2), at(R, a1, top2 - T2 / 2), PX, T2);
      const segs = Math.max(2, Math.ceil((a1 - a0) / THREE16.MathUtils.degToRad(9)));
      for (let s = 0; s < segs; s++) {
        const b0 = a0 + (a1 - a0) * s / segs, b1 = a0 + (a1 - a0) * (s + 1) / segs;
        edge(at(R - PX / 2, b0, top2 - T2 / 2), at(R - PX / 2, b1, top2 - T2 / 2), PX, T2);
      }
      const bars = Math.max(2, Math.round((a1 - a0) * R / (PX * 2.2)));
      for (let i = 1; i < bars; i++) {
        const b = a0 + (a1 - a0) * i / bars;
        edge(at(CORE + 0.02, b, top2 - T2 * 0.4), at(R - PX, b, top2 - T2 * 0.4), PX * 0.5, T2 * 0.8, -0.05);
      }
      for (const r of [0.45, 0.8]) edge(at(r, a0, top2 - T2 * 0.2), at(r, a1, top2 - T2 * 0.2), PX * 0.5, T2 * 0.4, -0.15);
      brass2.push(withTone(beam(at(CORE + 0.03, a0, top2 + 4e-3), at(R - 0.03, a0, top2 + 4e-3), PX * 0.9, PX * 0.3), 0.1));
    }
  };
  treads.forEach((tr, i) => slab(tr.a0, tr.a1, tr.top, i + 1));
  slab(landing.a0, landing.a1, H2, n);
  if (!grating) {
    const g = buildPrism(wedge(CORE, R * 0.7, -LANDING / 4, LANDING / 4), H2 - 0.4, () => H2 - 0.14);
    treadParts.push(withTone(g, -0.3));
  }
  const top = H2 + RAIL_H3 + 0.1;
  const core = plain(new THREE16.CylinderGeometry(CORE, CORE, top, 8));
  core.translate(0, top / 2, 0);
  bronze.push(withTone(core, (x, y, z, nx) => (Math.abs(nx) > 0.7 ? -0.05 : 0.05) - 0.1 * THREE16.MathUtils.smoothstep(y, 0, 1)));
  const plinth = plain(new THREE16.CylinderGeometry(CORE + 0.07, CORE + 0.09, 0.2, 8));
  plinth.translate(0, 0.1, 0);
  bronze.push(withTone(plinth, -0.15));
  const bands = rng.int(2, 4);
  for (let b = 0; b < bands; b++) {
    const y = 0.4 + (top - 0.6) * (b + rng.range(0.3, 0.7)) / bands;
    brass2.push(withTone(ring({ radius: CORE, height: PX * 1.5, y, thickness: PX * 0.8, segments: 8 }), 0.2));
  }
  if (rng.chance(0.5)) {
    const knob = plain(new THREE16.SphereGeometry(CORE * 1.1, 8, 5));
    knob.translate(0, top + CORE * 0.8, 0);
    brass2.push(withTone(knob, 0.15));
  } else {
    const cone = plain(new THREE16.ConeGeometry(CORE * 1.2, 0.3, 8));
    cone.translate(0, top + 0.15, 0);
    brass2.push(withTone(cone, 0.1));
  }
  const tEnd = landing.a1;
  const pieces = Math.ceil((tEnd - t0) / THREE16.MathUtils.degToRad(8));
  for (let s = 0; s < pieces; s++) {
    const u = t0 + (tEnd - t0) * s / pieces, v = t0 + (tEnd - t0) * (s + 1) / pieces;
    const yu = Math.max(0.12, lineAt(u) - rise * 0.5 - 0.1), yv = Math.max(0.12, lineAt(v) - rise * 0.5 - 0.1);
    bronze.push(withTone(beam(at(R + 0.015, u, yu), at(R + 0.015, v, yv), 0.035, 0.24), (x, y, z, nx, ny) => ny > 0.5 ? 0.12 : -0.05));
  }
  const every = rng.chance(0.5) ? 2 : 3;
  const bent = rng.int(1, n - 2);
  const missing = rng.chance(0.4) ? rng.int(2, n - 2) : -1;
  const baluster = (t, foot, head, k) => {
    if (k === missing) return;
    const lean = k === bent ? 0.05 : 0;
    const a = at(RAIL_R, t, foot);
    const b = at(RAIL_R - lean, t + lean, head);
    bronze.push(withTone(beam(a, b, PX, PX), k === bent ? -0.1 : 0));
  };
  treads.forEach((tr, i) => {
    if (i % every === 0) baluster((tr.a0 + tr.a1) / 2, tr.top, lineAt((tr.a0 + tr.a1) / 2) + RAIL_H3, i);
  });
  const railTo = landing.a0 + (LANDING / 2 - GAP);
  const railPieces = Math.ceil((railTo - t0) / THREE16.MathUtils.degToRad(8));
  const handrail = (u, v, yu, yv) => brass2.push(withTone(beam(at(RAIL_R, u, yu), at(RAIL_R, v, yv), 0.05, 0.045), (x, y, z, nx, ny) => ny > 0.5 ? 0.2 : -0.1));
  for (let s = 0; s < railPieces; s++) {
    const u = t0 + (railTo - t0) * s / railPieces, v = t0 + (railTo - t0) * (s + 1) / railPieces;
    handrail(u, v, lineAt(u) + RAIL_H3, lineAt(v) + RAIL_H3);
  }
  const post2 = (t, y, height) => bronze.push(withTone(beam(at(RAIL_R, t, y), at(RAIL_R, t, y + height), PX * 1.6, PX * 1.6), 0.05));
  post2(t0 + step * 0.15, 0, lineAt(t0 + step * 0.15) + RAIL_H3);
  post2(railTo, H2, RAIL_H3 + 0.05);
  const railFrom = landing.a1 - (LANDING / 2 - GAP);
  post2(railFrom, H2, RAIL_H3 + 0.05);
  handrail(railFrom, landing.a1, H2 + RAIL_H3, H2 + RAIL_H3);
  const edgeT = landing.a1 - 0.01;
  brass2.push(withTone(beam(at(CORE, edgeT, H2 + RAIL_H3), at(RAIL_R, edgeT, H2 + RAIL_H3), 0.045, 0.045), 0.1));
  for (const r of [0.45, 0.75]) bronze.push(withTone(beam(at(r, edgeT, H2), at(r, edgeT, H2 + RAIL_H3), PX, PX), 0));
  baluster(landing.a1, H2, H2 + RAIL_H3, -2);
  for (let t = landing.a0 + step; t < railTo - 0.05; t += step * every) baluster(t, H2, H2 + RAIL_H3, -3);
  const group = new THREE16.Group();
  group.name = meta20.name;
  const treadMaterial = grating ? metalMaterial(METALS.patinatedBronze, { id: 32, tone: true }) : stoneMaterial(STONES.smoked, { seed: p.seed, id: 20 });
  const meshes = [
    ["treads", treadParts, treadMaterial],
    ["bronze", bronze, metalMaterial(METALS.patinatedBronze, { id: 30, tone: true })],
    ["brass", brass2, metalMaterial(METALS.blackenedBrass, { id: 31, tone: true })]
  ];
  for (const [name, parts, material] of meshes) {
    const mesh = new THREE16.Mesh(mergeToned(parts), material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const angleOf = (x, z) => {
    let t = Math.atan2(dir * x, z);
    while (t < t0) t += Math.PI * 2;
    while (t >= t0 + Math.PI * 2) t -= Math.PI * 2;
    return t;
  };
  const treadAt = (t) => {
    if (t >= landing.a0 && t < landing.a1) return H2;
    const k = Math.floor((t - t0) / step);
    return k >= 0 && k < n - 1 ? (k + 1) * rise : null;
  };
  const railAt = (t) => {
    if (t >= railTo && t < railFrom) return null;
    if (t >= landing.a1) return null;
    return lineAt(t);
  };
  const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;
  const walk = {
    heightAt(x, z, y, up = 0.4) {
      const r = Math.hypot(x, z);
      if (r < CORE || r > R) return -Infinity;
      const h = treadAt(angleOf(x, z));
      return h !== null && h <= y + up ? h : -Infinity;
    },
    occupied(x, z, radius, y0, y1) {
      const r = Math.hypot(x, z);
      if (r - radius > R + 0.05) return false;
      if (r < CORE + radius * 0.7) return overlaps(y0, y1, 0, top);
      const t = angleOf(x, z);
      const span = Math.asin(Math.min(1, radius * 0.5 / Math.max(r, radius)));
      for (let s = -2; s <= 2; s++) {
        const u = t + span * s / 2;
        const h = treadAt(u);
        if (h !== null && r - radius < R && overlaps(y0, y1, h - (grating ? 0.06 : 0.14), h)) return true;
        const rail = railAt(u);
        if (rail !== null && Math.abs(r - RAIL_R) < radius * 0.6 && overlaps(y0, y1, rail - RAIL_H3, rail + 0.05)) return true;
      }
      const off = Math.atan2(Math.sin(t - landing.a1), Math.cos(t - landing.a1));
      if (Math.abs(off) * r < radius * 0.6 && overlaps(y0, y1, H2, H2 + RAIL_H3)) return true;
      return false;
    }
  };
  group.userData.walk = walk;
  group.userData.stair = { height: H2, rise, radius: R, treads, landing, turn: p.turn };
  group.userData.asset = { id: meta20.id, params: p };
  return group;
}

// src/assets/furniture/seating/stone-bench.js
var stone_bench_exports = {};
__export(stone_bench_exports, {
  create: () => create21,
  dispose: () => disposeObject,
  meta: () => meta21,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE17 from "three";
var MODELS5 = {
  sas: "Sas (2,2 m, accoudoirs, dossier sangl\xE9)",
  gallery: "Galerie (1,2 m, pieds de bronze)",
  meditation: "M\xE9ditation (1,6 m, coussin de cuir)",
  maintenance: "Maintenance (1,2 m, anneaux, huile)"
};
var SIZES = { sas: [2.2, 0.55, 0.45], gallery: [1.2, 0.4, 0.45], meditation: [1.6, 0.45, 0.4], maintenance: [1.2, 0.6, 0.45] };
var params13 = {
  seed: seedParam("Change le d\xE9coupage de l'assise en blocs, l'angle \xE9corn\xE9, la place de l'usure, de la sangle et des taches."),
  model: choiceParam("Mod\xE8le", MODELS5, "Banc du Sas, de galerie, de m\xE9ditation (Oracle) ou de maintenance (salle de l'\xC9veil)."),
  stone: stoneParam("Pierre du banc.", { only: ["smoked", "blackBasalt"] })
};
var meta21 = {
  id: "furniture/seating/stone-bench",
  name: "Banc de pierre",
  nameEn: "Stone bench",
  category: "furniture",
  subcategory: "seating",
  description: "Banc du Complexe taill\xE9 dans la pierre fum\xE9e, ar\xEAtes us\xE9es et assise polie au centre. Quatre mod\xE8les : le banc du Sas (accoudoirs de bronze, dossier bas sangl\xE9 de cuir), le banc de galerie sur pieds de bronze, le banc de m\xE9ditation \xE0 coussin de cuir noir, le banc de maintenance \xE0 anneaux d'attache et taches d'huile. Fiches SAS-06, GAL-07, ORA-10, E5-02.",
  tags: [
    "banc",
    "assise",
    "si\xE8ge",
    "pierre fum\xE9e",
    "bronze",
    "cuir",
    "accoudoirs",
    "coussin",
    "usure",
    "le complexe",
    "complexe",
    "ancien-tech",
    "mobilier",
    "s'asseoir",
    "int\xE9rieur",
    "bench",
    "seat",
    "smoked stone",
    "armrests",
    "cushion",
    "wear",
    "ancient complex",
    "ancient-tech",
    "furniture",
    "sit",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre ; le banc est le long de x, on s'y assoit face \xE0 +z (dossier c\xF4t\xE9 \u2212z)",
  footprint: { radius: 1.2, height: 0.72 },
  animated: [],
  params: params13,
  variants: variantsOf("model", params13.model)
};
function create21(given = {}) {
  const p = resolveParams(meta21.params, given);
  const stone = STONES[p.stone];
  const rng = createRng(p.seed * 7919 + 31);
  const noise = createNoise3(p.seed + 11);
  const [L2, D2, H2] = SIZES[p.model];
  const stoneParts = [];
  const bronzeParts = [];
  const leatherParts = [];
  const seatThick = p.model === "gallery" ? 0.14 : p.model === "meditation" ? H2 - 0.04 - 0.07 : H2 - 0.06;
  const seatTop = p.model === "meditation" ? H2 - 0.07 : H2;
  const seatBottom = seatTop - seatThick;
  const count = p.model === "sas" ? rng.int(1, 3) : p.model === "gallery" ? 1 : rng.int(1, 2);
  const cuts = [-L2 / 2];
  for (let i = 1; i < count; i++) cuts.push(-L2 / 2 + L2 * i / count + rng.range(-0.12, 0.12));
  cuts.push(L2 / 2);
  const wearX = rng.range(-0.2, 0.2) * L2;
  const wearForce = p.model === "gallery" ? 0.55 : p.model === "meditation" ? 0 : 0.4;
  const oily = p.model === "maintenance";
  const chipCorner = rng.int(0, 3);
  for (let i = 0; i < count; i++) {
    const x0 = cuts[i] + (i ? PX / 2 : 0), x1 = cuts[i + 1] - (i < count - 1 ? PX / 2 : 0);
    const lift = rng.int(-1, 1) * PX / 4;
    const blockTone = rng.range(-0.07, 0.07);
    const top = seatTop + lift;
    const tone = (x, y, z) => {
      let t = blockTone;
      if (y > top - 0.01) {
        t -= 0.17;
        const u = (x - wearX) / (L2 * 0.32), v = (z - D2 * 0.05) / (D2 * 0.45);
        t += wearForce * Math.max(0, 1 - Math.hypot(u, v)) ** 0.8;
      } else if (y < seatBottom + 0.05) t -= 0.12;
      if (oily) t -= 0.35 * THREE17.MathUtils.smoothstep(noise(x * 2.6, y * 2.6 + 4, z * 2.6), 0.64, 0.72);
      return t;
    };
    stoneParts.push(withTone(gridBlock([x1 - x0, seatThick + lift, D2], [(x0 + x1) / 2, seatBottom + (seatThick + lift) / 2, 0], { cell: 0.11 }), tone));
  }
  if (count > 1) stoneParts.push(withTone(buildBlock([L2 - 0.04, seatThick - 0.03, D2 - 0.04], [0, seatBottom + (seatThick - 0.03) / 2, 0]), -0.55));
  {
    const sx = chipCorner === 1 || chipCorner === 2 ? 1 : -1;
    const sz = chipCorner < 2 ? 1 : -1;
    const w = rng.range(0.08, 0.16), d = rng.range(0.06, 0.12);
    stoneParts.push(withTone(buildBlock([w, PX * 0.6, d], [sx * (L2 / 2 - w / 2 + 4e-3), seatTop + 2e-3, sz * (D2 / 2 - d / 2 + 4e-3)]), 0.35));
  }
  if (p.model !== "gallery") {
    const plinth = p.model === "meditation" ? 0 : 0.06;
    if (plinth > 0) stoneParts.push(withTone(buildBlock([L2 - 0.08, plinth, D2 - 0.08], [0, plinth / 2, 0]), -0.4));
  }
  if (p.model === "sas") {
    const backD = 0.12;
    const zb = -D2 / 2 + backD / 2;
    stoneParts.push(withTone(gridBlock([L2 - 0.24, 0.25, backD], [0, seatTop + 0.125, zb], { cell: 0.12 }), (x, y) => y > seatTop + 0.24 ? 0.12 : -0.05));
    const strapX = rng.range(-0.35, 0.35) * L2;
    const strapW = 0.07;
    leatherParts.push(buildBlock([strapW, 0.26, backD + 0.02], [strapX, seatTop + 0.125, zb]));
    leatherParts.push(buildBlock([strapW, 0.02, backD + 0.02], [strapX, seatTop + 0.255, zb]));
    bronzeParts.push(withTone(buildBlock([strapW + 0.02, 0.05, PX * 0.4], [strapX, seatTop + 0.15, zb + backD / 2 + 0.012]), 0.3));
    for (const s of [-1, 1]) {
      const x = s * (L2 / 2 - 0.06);
      bronzeParts.push(withTone(buildBlock([0.08, 0.2, D2 - 0.08], [x, seatTop + 0.1, 0.02]), -0.05));
      bronzeParts.push(withTone(buildBlock([0.1, 0.04, D2 - 0.04], [x, seatTop + 0.22, 0.02]), 0.15));
      const scroll = plain(new THREE17.CylinderGeometry(0.06, 0.06, 0.1, 8));
      bronzeParts.push(orient(scroll, [x, seatTop + 0.19, D2 / 2 - 0.02], [1, 0, 0]));
      bronzeParts.push(withTone(buildBlock([0.1, PX, PX * 0.5], [x, seatTop + 0.1, D2 / 2 - 0.02]), -0.6));
    }
  } else if (p.model === "gallery") {
    const legH = seatBottom;
    for (const s of [-1, 1]) {
      const x = s * (L2 / 2 - 0.2) + rng.range(-0.02, 0.02);
      bronzeParts.push(buildBlock([0.08, legH, D2 - 0.12], [x, legH / 2, 0], [0, 0, 0], { taper: -0.25 }));
      bronzeParts.push(withTone(buildBlock([0.14, 0.04, D2 - 0.06], [x, 0.02, 0]), -0.1));
      bronzeParts.push(withTone(buildBlock([0.12, PX * 0.6, D2 - 0.04], [x, legH - PX * 0.3, 0]), 0.15));
    }
  } else if (p.model === "meditation") {
    for (const s of [-1, 1]) {
      bronzeParts.push(withTone(buildBlock([0.1, 0.04, D2 - 0.06], [s * (L2 / 2 - 0.12), 0.02, 0]), 0.05));
    }
    const cw = L2 - 0.16 - rng.range(0, 0.1), cd = D2 - 0.06;
    const cx = rng.range(-0.04, 0.04);
    leatherParts.push(withTone(gridBlock([cw, 0.05, cd], [cx, seatTop + 0.025, 0], { cell: 0.1 }), (x, y) => y > seatTop + 0.04 ? 0.15 : -0.1));
    leatherParts.push(withTone(buildBlock([cw - PX * 2, 0.025, cd - PX * 2], [cx, seatTop + 0.06, 0]), 0.2));
    const buttons = Math.round(cw / 0.3);
    for (let i = 0; i < buttons; i++) {
      const x = cx - cw / 2 + (i + 0.5) * cw / buttons;
      leatherParts.push(withTone(buildBlock([PX * 0.7, 6e-3, PX * 0.7], [x, seatTop + 0.074, 0]), -0.9));
    }
  } else {
    for (const s of [-1, 1]) {
      const x = s * (L2 / 2 - 0.22) + rng.range(-0.04, 0.04);
      const y = seatTop - 0.16;
      bronzeParts.push(withTone(buildBlock([0.1, 0.08, PX * 0.4], [x, y, D2 / 2 + PX * 0.2]), -0.05));
      const r = ring({ radius: 0.05, height: PX * 0.8, thickness: PX * 0.8, segments: 8 });
      bronzeParts.push(withTone(orient(r, [x, y - 0.06, D2 / 2 + PX * 0.6], [0, 0, 1]), 0.15));
    }
    const ox = rng.range(-0.3, 0.3) * L2;
    leatherParts.push(withTone(buildBlock([PX, seatTop * 0.6, 4e-3], [ox, seatTop * 0.62, D2 / 2 + 2e-3]), -0.2));
    leatherParts.push(withTone(buildBlock([0.22, 3e-3, 0.1], [ox + 0.04, 15e-4, D2 / 2 + 0.06], [0, rng.range(-0.4, 0.4), 0]), -0.2));
  }
  const group = new THREE17.Group();
  group.name = meta21.name;
  const stoneMesh = new THREE17.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: rng.int(0, 96), id: 20, grain: 0.07 }));
  stoneMesh.name = "stone";
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  if (bronzeParts.length) {
    const bronze = new THREE17.Mesh(mergeToned(bronzeParts), metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
    bronze.name = "bronze";
    bronze.castShadow = true;
    bronze.receiveShadow = true;
    group.add(bronze);
  }
  if (leatherParts.length) {
    const leather = new THREE17.Mesh(
      mergeToned(leatherParts),
      createToonMaterial({ ramp: FABRICS.tarredLeather.ramp, ink: FABRICS.tarredLeather.ink, steps: [0.3, 0.55, 0.8], tone: true, crease: true, id: 31 })
    );
    leather.name = "leather";
    leather.castShadow = true;
    leather.receiveShadow = true;
    group.add(leather);
  }
  const seatY = p.model === "meditation" ? seatTop + 0.07 : seatTop;
  const places = Math.max(1, Math.floor((L2 - 0.2) / 0.6));
  group.userData.seats = Array.from({ length: places }, (_, i) => ({
    position: new THREE17.Vector3(-L2 / 2 + (i + 0.5) * L2 / places, seatY, 0.05),
    facing: new THREE17.Vector3(0, 0, 1)
  }));
  group.userData.asset = { id: meta21.id, params: p };
  return group;
}

// src/assets/furniture/seating/operator-chair.js
var operator_chair_exports = {};
__export(operator_chair_exports, {
  create: () => create22,
  dispose: () => disposeObject,
  meta: () => meta22,
  setWind: () => setWind,
  tick: () => tick
});
var meta22 = studyMeta(
  "furniture/seating/operator-chair",
  "Si\xE8ge d\u2019op\xE9rateur",
  "Operator chair",
  0.43,
  0.95,
  "Fauteuil de cuir sur pivot \xE0 quatre patins et dossier rivet\xE9.",
  { wood: "Cuir brun", stone: "Cuir noir" },
  "model",
  []
);
function create22(given = {}) {
  const { p, box: box3, complete, radial, rod, drum: drum2, gem, sides, wear, brass: brass2 } = workshop(meta22, given);
  drum2(brass2, 0.073, 0.42, 0);
  radial(4, (a, x, z) => rod(brass2, [0, 0.12, 0], [x * 0.33, 0.025, z * 0.33], 0.055));
  box3(p.model, [0.55, 0.105, 0.55], [0, 0.444, 0]);
  box3(p.model, [0.52, 0.38, 0.09], [0, 0.75, -0.24], 0.1, 255, [-0.14, 0, 0]);
  for (const s of sides) {
    box3(brass2, [0.046, 0.6, 0.046], [s * 0.21, 0.64, -0.29]);
    for (let i = 0; i < 4; i++) gem(brass2, s * 0.21, 0.61 * wear + i * 0.094, -0.18, 0.021 * wear, 0.28);
  }
  return complete();
}

// src/assets/furniture/lighting/filament-lamp.js
var filament_lamp_exports = {};
__export(filament_lamp_exports, {
  create: () => create23,
  dispose: () => disposeObject,
  meta: () => meta23,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE18 from "three";
var MOUNTS = { hanging: "Suspendue (cha\xEEne)", wall: "Applique murale" };
var STATES = { lit: "Allum\xE9e", dim: "En veille", off: "\xC9teinte" };
var HALOS = { off: "Sans halo", on: "\xC9claire le d\xE9cor (dans le noir)" };
var BASE2 = { lit: 2, dim: 1, off: 0 };
var params14 = {
  seed: seedParam("Change le galbe de la cage, un barreau tordu ou manquant, le ton du bronze, le rythme du scintillement."),
  mount: choiceParam("Pose", MOUNTS, "Suspendue \xE0 une cha\xEEne (Sas), ou applique sur une console murale (Galerie, une par trav\xE9e)."),
  state: choiceParam("\xC9tat", STATES, "Allum\xE9e (scintillement lent), en veille (lueur faible) ou \xE9teinte (verre ambre sombre)."),
  glow: glowParam("Couleur du filament."),
  halo: choiceParam("Halo", HALOS, "\xC9claire le d\xE9cor autour d'elle dans le noir (lumi\xE8re de halo : 12 pour toute la sc\xE8ne)."),
  height: numberParam("Hauteur", 2.6, 1.2, 12, "Hauteur de l'ampoule au-dessus du sol (2,6 m pour une applique de Galerie).", { step: 0.1, unit: "m" }),
  chain: numberParam("Cha\xEEne", 1.2, 0.2, 4, "Longueur de la cha\xEEne au-dessus de la cage (lampe suspendue).", { step: 0.1, unit: "m" })
};
var meta23 = {
  id: "furniture/lighting/filament-lamp",
  name: "Lampe \xE0 filament",
  nameEn: "Filament cage lamp",
  category: "furniture",
  subcategory: "lighting",
  description: "Lampe du Complexe : une ampoule ronde ambre dans une cage de huit barreaux de bronze, au chapeau conique ; suspendue \xE0 une cha\xEEne ou en applique sur une console murale. Le filament scintille lentement par paliers ; allum\xE9e, en veille ou \xE9teinte ; peut \xE9clairer le d\xE9cor dans le noir. Fiches SAS-05, GAL-05.",
  tags: [
    "lampe",
    "ampoule",
    "filament",
    "cage",
    "applique",
    "suspension",
    "cha\xEEne",
    "bronze",
    "ambre",
    "scintillement",
    "le complexe",
    "complexe",
    "ancien-tech",
    "\xE9clairage",
    "lumineux",
    "anim\xE9",
    "int\xE9rieur",
    "lamp",
    "light bulb",
    "cage lamp",
    "wall sconce",
    "pendant lamp",
    "amber",
    "flicker",
    "ancient complex",
    "ancient-tech",
    "lighting",
    "glowing",
    "animated",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-17",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, \xE0 l'aplomb de l'ampoule (suspendue) ou au pied du mur (applique : le mur est en z = 0, la lampe avance vers +z) ; `height` = hauteur de l'ampoule",
  footprint: { radius: 0.5, height: 4.2 },
  animated: ["flicker", "glow"],
  params: params14,
  variants: variantsOf("mount", params14.mount)
};
function create23(given = {}) {
  const p = resolveParams(meta23.params, given);
  const shape = createRng(p.seed * 7919 + 17);
  const wall = p.mount === "wall";
  const c = new THREE18.Vector3(0, p.height, wall ? 0.32 : 0);
  const bronzeParts = [];
  const bars = 8;
  const bulge = shape.range(0.14, 0.17);
  const r0 = 0.09, y0 = c.y - 0.2, y1 = c.y + 0.18;
  const bent = shape.int(0, bars - 1);
  const missing = shape.chance(0.3) ? (bent + shape.int(2, 5)) % bars : -1;
  const spin = shape.range(0, Math.PI / bars);
  for (let i = 0; i < bars; i++) {
    if (i === missing) continue;
    const a = spin + i / bars * Math.PI * 2;
    const dx = Math.cos(a), dz = Math.sin(a);
    const kink = i === bent ? shape.range(0.02, 0.04) : 0;
    const pts = [[r0, y0], [bulge + kink, c.y - 0.06], [bulge, c.y + 0.06], [r0 + 0.02, y1]];
    for (let k = 0; k < pts.length - 1; k++) {
      const [ra, ya] = pts[k], [rb, yb] = pts[k + 1];
      bronzeParts.push(beam([c.x + dx * ra, ya, c.z + dz * ra], [c.x + dx * rb, yb, c.z + dz * rb], PX * 0.6, PX * 0.6));
    }
  }
  bronzeParts.push(withTone(ring({ radius: r0 - PX * 0.6, y: y0 - PX, height: PX * 1.4, thickness: PX, segments: 8 }).translate(c.x, 0, c.z), 0.1));
  bronzeParts.push(buildLathe([[0, y0 - 0.1], [0.03, y0 - 0.03], [0.03, y0], [0, y0]], { segments: 6, facets: true }).translate(c.x, 0, c.z));
  bronzeParts.push(withTone(buildLathe([[0, y1], [0.17, y1], [0.17, y1 + 0.03], [0.06, y1 + 0.11], [0, y1 + 0.11]], { segments: 10, facets: true }).translate(c.x, 0, c.z), 0.05));
  bronzeParts.push(withTone(buildLathe([[0, c.y + 0.06], [0.04, c.y + 0.06], [0.04, y1], [0, y1]], { segments: 6, facets: true }).translate(c.x, 0, c.z), -0.2));
  const eye = ring({ radius: 0.025, height: PX * 0.7, thickness: PX * 0.7, segments: 6 });
  eye.rotateX(Math.PI / 2);
  eye.translate(c.x, y1 + 0.15, c.z);
  bronzeParts.push(eye);
  const top = y1 + 0.18;
  if (wall) {
    const armY = top + 0.08;
    bronzeParts.push(withTone(buildBlock([0.14, 0.24, PX], [0, armY - 0.04, PX / 2]), 0.1));
    bronzeParts.push(beam([0, armY, PX], [0, armY, c.z + 0.02], PX * 1.2, PX * 1.4));
    bronzeParts.push(beam([0, armY - 0.18, PX], [0, armY - 0.02, c.z * 0.55], PX, PX));
    bronzeParts.push(beam([0, armY, c.z], [0, top - 0.02, c.z], PX * 0.8, PX * 0.8));
  } else {
    const end = top + p.chain;
    bronzeParts.push(chain([c.x, top, c.z], [c.x, end, c.z], { sag: 0, link: 0.07 }));
    bronzeParts.push(withTone(buildLathe([[0, end], [0.09, end], [0.09, end + 0.03], [0, end + 0.05]], { segments: 8, facets: true }), 0.1));
  }
  const group = new THREE18.Group();
  group.name = meta23.name;
  const bronze = new THREE18.Mesh(mergeToned(bronzeParts), metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  bronze.name = "cage";
  bronze.castShadow = true;
  group.add(bronze);
  const glass = withShade(bulb({ radius: PX * 1.35, position: c, segments: 6 }), BASE2[p.state], 4);
  const glowMaterial2 = glowMixMaterial(glowLevels(p.glow), { id: 31 });
  const light = new THREE18.Mesh(glass, glowMaterial2);
  light.name = "bulb";
  group.add(light);
  const flicker = createFlicker(glass, [{ start: 0, count: glass.attributes.position.count, base: BASE2[p.state], phase: shape.next() }]);
  const halo = p.halo === "on" && p.state !== "off" ? createGlowLight() : null;
  if (halo) glowMaterial2.addEventListener("dispose", () => halo.release());
  const haloColor = rgb(GLOWS[p.glow].light);
  const haloAt = new THREE18.Vector3();
  const reach = p.state === "lit" ? 3 : 1.8;
  const baseUpdate = group.updateMatrixWorld.bind(group);
  let lastTime = -1;
  group.updateMatrixWorld = (force) => {
    const time = sharedUniforms.uTime.value;
    if (time !== lastTime) {
      lastTime = time;
      flicker(time);
    }
    baseUpdate(force);
    if (halo) {
      const level = glass.attributes.aShade.array[0] * 4 - 0.5;
      halo.set(group.localToWorld(haloAt.copy(c)), haloColor, reach * (0.85 + 0.08 * level), 1.1 + 0.15 * level);
    }
  };
  group.userData.asset = { id: meta23.id, params: p };
  group.userData.lightPoint = c.clone();
  return group;
}

// src/assets/furniture/lighting/brazier.js
var brazier_exports = {};
__export(brazier_exports, {
  create: () => create24,
  dispose: () => disposeObject,
  meta: () => meta24,
  setWind: () => setWind,
  tick: () => tick
});
var meta24 = studyMeta(
  "furniture/lighting/brazier",
  "Vasque-br\xFBleur",
  "Brazier",
  0.32,
  1.75,
  "Coupe \xE0 trois pieds et langues de flamme d\u2019ambre vacillantes.",
  { lit: "Allum\xE9e", off: "\xC9teinte" },
  "state",
  ["rotation"]
);
function create24(given = {}) {
  const { p, rng, complete, radial, rod, lathe, hoop, gem, brass: brass2, dark: dark2 } = workshop(meta24, given);
  radial(3, (a, x, z) => rod(brass2, [x * 0.26, 0.02, z * 0.26], [x * 0.086, 1.15, z * 0.086], 0.065));
  hoop(brass2, 0.18, 0.04, 0.05, 0.63, 0.24);
  lathe(
    brass2,
    [
      [0.09, 1.05],
      [0.25, 1.29],
      [0.26, 1.35],
      [0.2, 1.35],
      [0, 1.14]
    ],
    void 0,
    0.21
  );
  radial(
    7,
    (a, x, z, i) => gem(
      p.state === "lit" ? "amber" : dark2,
      0.125 * x,
      p.state === "lit" ? 1.39 : 1.28,
      0.125 * z,
      0.072,
      0.16,
      0,
      rng.range(0.15, 0.55)
    )
  );
  return complete(1, ([m], t) => m.makeTranslation(0, p.state === "lit" ? 0.05 * Math.sin(t * 8) : 0, 0));
}

// src/assets/props/machines/hoist-gantry.js
var hoist_gantry_exports = {};
__export(hoist_gantry_exports, {
  create: () => create25,
  dispose: () => disposeObject,
  meta: () => meta25,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE19 from "three";
var MODELS6 = { gantry: "Portique roulant (3,2 m)", "beam-hoist": "Palan sur poutre-rail", crane: "Pont roulant" };
var LOADS = { none: "Rien", crate: "Caisse", ingots: "Lingots de cuivre", gear: "\xC9bauche de roue dent\xE9e" };
var STATES2 = { idle: "Immobile", loop: "En boucle (le crochet monte, attend, redescend)" };
var RAILS2 = { on: "Avec (tron\xE7on de poutre ou de rails)", off: "Sans (pos\xE9 sous ceux du monde)" };
var params15 = {
  seed: seedParam("Change l'usure, la place de repos du chariot et du crochet (un peu autour des r\xE9glages), la plaque de charge, la boucle de la cha\xEEne de commande."),
  model: choiceParam("Mod\xE8le", MODELS6, "Portique de l'Atelier sur roulettes, palan qui roule sous une poutre-rail, ou pont roulant sur deux rails (salle de la Porte)."),
  load: choiceParam("Charge", LOADS, "Ce qui pend au crochet.", "crate"),
  lift: numberParam("Crochet", 0.4, 0, 1, "Hauteur du crochet : 0 en bas (la charge fr\xF4le le sol), 1 tout en haut. Pilotable : userData.hoist.setLift(v), liftTo(v).", { step: 0.05 }),
  trolley: numberParam("Chariot", 0.5, 0, 1, "Place du chariot le long de la poutre (0 \xE0 1). Pilotable : setTrolley(v), trolleyTo(v).", { step: 0.05 }),
  state: choiceParam("\xC9tat", STATES2, "Immobile, ou en boucle : le crochet monte en 4 s, attend 2 s, redescend en 4 s."),
  span: numberParam("Port\xE9e", 10, 6, 18, "Pont roulant : \xE9cart entre les deux rails (17,4 m dans la salle de la Porte).", { step: 0.2, unit: "m" }),
  railHeight: numberParam("Hauteur du rail", 5, 2.5, 14, "Palan sur poutre : dessus de l'aile basse de la poutre-rail (poutre rivet\xE9e \xE0 5,0 m : 5,07) ; pont roulant : dessus des rails (10 m dans la salle de la Porte). Le portique a sa propre hauteur (3,8 m).", { step: 0.1, unit: "m" }),
  rails: choiceParam("Poutre ou rails", RAILS2, "Palan sur poutre et pont roulant : dessiner le tron\xE7on de poutre-rail ou les rails (vitrine), ou non (le monde pose les siens).")
};
var meta25 = {
  id: "props/machines/hoist-gantry",
  name: "Portique et pont roulant",
  nameEn: "Hoist gantry and overhead crane",
  category: "props",
  subcategory: "machines",
  description: "Levage du Complexe : portique roulant de bronze \xE0 chevalets en A sur roulettes, palan \xE0 cha\xEEne sous une poutre-rail, ou pont roulant \xE0 poutres rivet\xE9es jumelles sur rails de laiton. Cha\xEEne en pointill\xE9, volant de man\u0153uvre, moufle et crochet qui montent et descendent avec leur charge (caisse, lingots, roue dent\xE9e). Fiches ATE-12, E10-05.",
  tags: [
    "portique",
    "palan",
    "pont roulant",
    "levage",
    "crochet",
    "cha\xEEne",
    "moufle",
    "volant",
    "chariot",
    "roulettes",
    "poutre-rail",
    "treuil",
    "caisse",
    "lingots",
    "roue dent\xE9e",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "anim\xE9",
    "pilotable",
    "int\xE9rieur",
    "gantry",
    "chain hoist",
    "overhead crane",
    "lifting",
    "hook",
    "load chain",
    "hook block",
    "hand wheel",
    "trolley",
    "casters",
    "runway beam",
    "winch",
    "crate",
    "copper ingots",
    "gear blank",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "animated",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol sous le milieu de la poutre (portique, palan) ou du pont, qui suit x ; le pont roule le long de z sur des rails en x = \xB1port\xE9e/2",
  footprint: { radius: 5.3, height: 6.5 },
  animated: ["hook"],
  params: params15,
  variants: [
    { id: "gantry", name: "Portique, caisse", params: {} },
    { id: "gantry-gear", name: "Portique, roue dent\xE9e", params: { load: "gear", lift: 0.6 } },
    { id: "beam-hoist", name: "Palan sur poutre", params: { model: "beam-hoist", load: "ingots", railHeight: 4 } },
    { id: "crane", name: "Pont roulant", params: { model: "crane", span: 8, railHeight: 5, load: "none", lift: 0.3 } }
  ]
};
var TROLLEY = 0;
var HOOK = 1;
var WHEEL = 2;
var ROLLERS = 3;
var LINKS = 7;
var FIXED2 = 255;
function link(a, b, w, k) {
  const g = beam(a, b, w, w * 0.5, k % 2 ? Math.PI / 4 : -Math.PI / 4);
  g.setIndex(Array.from(g.index.array.slice(0, 24)));
  return g;
}
function chainLinks(from, to, pitch = 0.085, w = PX * 0.75) {
  const a = new THREE19.Vector3(...from), b = new THREE19.Vector3(...to);
  const n = Math.max(1, Math.round(a.distanceTo(b) / pitch));
  const out = [];
  for (let i = 0; i < n; i++) out.push(link(a.clone().lerp(b, i / n), a.clone().lerp(b, (i + 1) / n), w, i));
  return out;
}
function iProfile(out, rivets, x0, x1, y0, { H: H2 = 0.4, W: W4 = 0.2, Wb = W4, tf = 0.06, tb = tf, tw = 0.05, tone = 0, stiff = 0.8, z = 0 } = {}) {
  const l = x1 - x0, cx = (x0 + x1) / 2, top = y0 + H2;
  const first = out.length;
  out.push(withTone(buildBlock([l, tf, W4], [cx, top - tf / 2, 0]), (x, y, z2, nx, ny) => tone + (ny > 0.5 ? -0.17 : 0.08)));
  out.push(withTone(buildBlock([l, H2 - tf - tb, tw], [cx, y0 + tb + (H2 - tf - tb) / 2, 0]), tone - 0.3));
  out.push(withTone(buildBlock([l, tb, Wb], [cx, y0 + tb / 2, 0]), (x, y, z2, nx, ny) => tone + (ny > 0.5 ? 0.3 : 0.05)));
  const webH = H2 - tf - tb, webY = y0 + tb + webH / 2;
  const n = Math.max(1, Math.round(l / stiff));
  for (let i = 1; i < n; i++) {
    const x = x0 + i * l / n;
    for (const s of [-1, 1]) out.push(withTone(buildBlock([0.025, webH, (W4 - tw) / 2 - 0.01], [x, webY, s * (tw / 2 + (W4 - tw) / 4)]), tone + 0.12));
  }
  for (let x = x0 + 0.125; x < x1 - 0.05; x += 0.25) {
    for (const s of [-1, 1]) rivets.push({ position: [x + s * 0.06, top + 2e-3, z + s * W4 * 0.27], size: [PX * 0.9, PX * 0.9], normal: [0, 1, 0], tone: tone + 0.3 });
  }
  if (z) for (let i = first; i < out.length; i++) out[i].translate(0, 0, z);
  return top;
}
function create25(given = {}) {
  const p = resolveParams(meta25.params, given);
  const rng = createRng(p.seed * 5521 + 77);
  const crane = p.model === "crane", gantry = p.model === "gantry";
  const showRails = p.rails === "on";
  const bronze = [];
  const iron = [];
  const load = [];
  const rivets = [];
  const add = (list, g, part = FIXED2) => list.push([g, part]);
  const fixedBronze = [], fixedIron = [];
  const wear = rng.range(-0.06, 0.06);
  let running, travel, chainTopOffset, wheelR = 0, feet = [];
  const rollers = [];
  if (gantry) {
    running = 3.55 + 0.05;
    iProfile(fixedBronze, rivets, -1.6, 1.6, 3.55, { H: 0.25, W: 0.2, Wb: 0.22, tf: 0.045, tb: 0.05, tw: 0.045, tone: wear, stiff: 0.55 });
    travel = 1.05;
    for (const sx of [-1, 1]) {
      const x = sx * 1.42;
      const foot = 1.1, sill = 0.3;
      for (const sz of [-1, 1]) {
        fixedBronze.push(withTone(beam([x, sill + 0.07, sz * foot], [x, 3.5, sz * 0.13], 0.15, 0.13), wear + 0.02));
        feet.push([x, sz * foot, 0.22]);
      }
      fixedBronze.push(withTone(buildBlock([0.17, 0.14, 2 * foot + 0.3], [x, sill, 0]), wear - 0.05));
      fixedBronze.push(withTone(buildBlock([0.13, 0.11, 1.15], [x, 1.85, 0]), wear));
      fixedBronze.push(withTone(buildBlock([0.3, 0.05, 0.42], [x, 3.525, 0]), wear + 0.1));
      for (const sz of [-1, 1]) {
        fixedBronze.push(withTone(beam([x, 3.47, sz * 0.18], [x, 3.12, sz * 0.32], 0.02, 0.26), wear + 0.15));
        fixedBronze.push(withTone(beam([x, sill + 0.12, sz * (foot - 0.15)], [x, sill + 0.36, sz * (foot - 0.33)], 0.02, 0.22), wear + 0.15));
        for (const [y, z] of [[3.36, 0.24], [3.2, 0.28], [0.52, foot - 0.3], [0.62, foot - 0.36]]) {
          for (const s of [-1, 1]) rivets.push({ position: [x + s * 0.012, y, sz * z], size: [PX, PX], normal: [s, 0, 0], tone: 0.45 });
        }
      }
      for (const sz of [-1, 1]) {
        const z = sz * foot;
        fixedIron.push(withTone(buildBlock([0.2, 0.025, 0.2], [x, sill - 0.08, z]), 0.05));
        for (const s of [-1, 1]) fixedIron.push(withTone(buildBlock([0.02, 0.13, 0.12], [x + s * 0.06, 0.15, z]), -0.05));
        rollers.push({ center: [x, 0.1, z], axis: "x", r: 0.1, width: 0.07, part: ROLLERS + rollers.length });
      }
    }
    plate(rivets, rng, [rng.range(-0.8, 0.8), 3.69, 0.0235], [0, 0, 1]);
    chainTopOffset = -0.62;
  } else if (!crane) {
    running = p.railHeight;
    if (showRails) {
      iProfile(fixedBronze, rivets, -1.2, 1.2, running - 0.07, { H: 0.4, W: 0.2, Wb: 0.28, tf: 0.06, tb: 0.07, tw: 0.05, tone: wear, stiff: 1.2 });
      for (const s of [-1, 1]) fixedBronze.push(withTone(buildBlock([2.4, 4e-3, 0.05], [0, running + 2e-3, s * 0.07]), 0.55));
      plate(rivets, rng, [rng.range(-0.6, 0.6), running + 0.17, 0.0285], [0, 0, 1]);
    }
    travel = 0.9;
    chainTopOffset = -0.62;
  } else {
    const H2 = p.railHeight, half2 = p.span / 2;
    wheelR = 0.12;
    for (const sx of [-1, 1]) {
      const x = sx * half2;
      fixedBronze.push(withTone(buildBlock([0.34, 0.36, 2.4], [x, H2 + 0.3, 0]), wear - 0.04));
      fixedBronze.push(withTone(buildBlock([0.36, 0.03, 2.44], [x, H2 + 0.495, 0]), wear + 0.1));
      for (const sz of [-1, 1]) {
        rollers.push({ center: [x, H2 + wheelR, sz * 0.8], axis: "x", r: wheelR, width: 0.36, part: ROLLERS + rollers.length });
        fixedIron.push(withTone(buildBlock([0.2, 0.16, 0.08], [x, H2 + 0.3, sz * 1.24]), -0.1));
      }
      for (let k2 = -4; k2 <= 4; k2++) for (const s of [-1, 1]) {
        rivets.push({ position: [x + s * 0.172, H2 + 0.42, k2 * 0.25], size: [PX, PX], normal: [s, 0, 0], tone: 0.4 });
      }
      if (showRails) {
        fixedBronze.push(withTone(buildBlock([0.12, 0.02, 3], [x, H2 - 0.11, 0]), 0.2));
        fixedBronze.push(withTone(buildBlock([0.03, 0.05, 3], [x, H2 - 0.075, 0]), -0.1));
        fixedBronze.push(withTone(buildBlock([0.07, 0.05, 3], [x, H2 - 0.025, 0]), (xx, y, z, nx, ny) => ny > 0.5 ? 0.6 : 0.25));
      }
    }
    for (const sz of [-1, 1]) {
      iProfile(fixedBronze, rivets, -half2 + 0.17, half2 - 0.17, H2 + 0.2, { H: 0.7, W: 0.22, tf: 0.07, tw: 0.05, tone: wear + sz * 0.03, stiff: 1, z: sz * 0.45 });
      fixedBronze.push(withTone(buildBlock([2 * half2 - 0.4, 6e-3, 0.05], [0, H2 + 0.903, sz * 0.45]), 0.6));
    }
    plate(rivets, rng, [rng.range(-half2 * 0.5, half2 * 0.5), H2 + 0.6, 0.45 + 0.111], [0, 0, 1]);
    running = H2 + 0.9;
    travel = half2 - 1;
    chainTopOffset = 0.05;
  }
  let chainTop;
  let wheelCenter = null, wheelRadius = 0;
  if (!crane) {
    const fw = gantry ? 0.11 : 0.14;
    for (const s of [-1, 1]) {
      add(bronze, withTone(buildBlock([0.3, 0.2, 0.02], [0, running - 0.02, s * (fw + 0.04)]), wear + 0.05), TROLLEY);
      for (const dx of [-0.08, 0.08]) {
        add(iron, withTone(plain(new THREE19.CylinderGeometry(0.035, 0.035, 0.03, 8)).rotateX(Math.PI / 2).translate(dx, running + 0.035, s * (fw - 0.01)), 0.1), TROLLEY);
      }
    }
    add(bronze, withTone(buildBlock([0.12, 0.05, 2 * fw + 0.1], [0, running - 0.14, 0]), wear), TROLLEY);
    const yb = running - 0.17;
    add(iron, withTone(buildBlock([0.05, 0.08, 0.05], [0, yb - 0.04, 0]), 0.1), TROLLEY);
    add(iron, withTone(plain(new THREE19.CylinderGeometry(0.13, 0.13, 0.2, 10)).rotateX(Math.PI / 2).translate(0, yb - 0.22, 0), (x, y, z, nx, ny) => ny > 0.5 ? 0.15 : -0.05), TROLLEY);
    add(iron, withTone(buildBlock([0.2, 0.12, 0.2], [0, yb - 0.36, 0]), -0.1), TROLLEY);
    add(bronze, withTone(plain(new THREE19.CylinderGeometry(0.09, 0.09, 0.03, 10)).rotateX(Math.PI / 2).translate(0, yb - 0.22, -0.115), 0.2), TROLLEY);
    wheelCenter = new THREE19.Vector3(0, yb - 0.22, 0.17);
    wheelRadius = 0.16;
    add(bronze, withTone(plain(new THREE19.TorusGeometry(wheelRadius, 0.016, 4, 14)).translate(wheelCenter.x, wheelCenter.y, wheelCenter.z), 0.25), WHEEL);
    for (let k2 = 0; k2 < 4; k2++) {
      const a = k2 / 4 * Math.PI * 2 + 0.4;
      add(bronze, withTone(beam(wheelCenter, wheelCenter.clone().add(new THREE19.Vector3(Math.cos(a) * wheelRadius, Math.sin(a) * wheelRadius, 0)), 0.025, 0.02), 0.05), WHEEL);
    }
    add(iron, withTone(buildBlock([0.05, 0.05, 0.05], wheelCenter.toArray()), 0.2), WHEEL);
    const bottom = rng.range(0.95, 1.25);
    const sway = rng.range(-0.06, 0.06);
    for (const s of [-1, 1]) {
      for (const g of chainLinks([s * wheelRadius, wheelCenter.y, wheelCenter.z], [s * 0.05 + sway, bottom + 0.06, wheelCenter.z + 0.02], 0.09)) add(iron, withTone(g, (x, y) => Math.round(y / 0.09) % 2 ? 0.1 : -0.15), TROLLEY);
    }
    for (const g of chainLinks([-0.05 + sway, bottom + 0.06, wheelCenter.z + 0.02], [0.05 + sway, bottom + 0.06, wheelCenter.z + 0.02], 0.05)) add(iron, g, TROLLEY);
    chainTop = yb - 0.42;
  } else {
    const y = running;
    add(bronze, withTone(buildBlock([1, 0.1, 1.15], [0, y + 0.13, 0]), wear + 0.08), TROLLEY);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      add(iron, withTone(plain(new THREE19.CylinderGeometry(0.07, 0.07, 0.06, 10)).rotateX(Math.PI / 2).translate(sx * 0.38, y + 0.07, sz * 0.45), 0.1), TROLLEY);
    }
    add(bronze, withTone(buildBlock([0.24, 0.012, 0.24], [0, y + 0.185, 0]), -0.9), TROLLEY);
    add(iron, withTone(plain(new THREE19.CylinderGeometry(0.2, 0.2, 0.62, 12)).rotateX(Math.PI / 2).translate(0.2, y + 0.42, 0), (x, yy, z, nx, ny) => ny > 0.4 ? 0.15 : -0.1), TROLLEY);
    for (let k2 = -3; k2 <= 3; k2++) add(iron, withTone(plain(new THREE19.TorusGeometry(0.2, 0.012, 3, 12)).translate(0.2, y + 0.42, k2 * 0.08), 0.35), TROLLEY);
    for (const s of [-1, 1]) add(bronze, withTone(buildBlock([0.12, 0.3, 0.06], [0.2, y + 0.33, s * 0.36]), wear), TROLLEY);
    add(bronze, withTone(buildBlock([0.34, 0.3, 0.42], [-0.3, y + 0.33, 0]), wear - 0.08), TROLLEY);
    for (let k2 = 0; k2 < 5; k2++) add(bronze, withTone(plain(new THREE19.CylinderGeometry(0.15, 0.15, 0.045, 12)).rotateZ(Math.PI / 2).translate(-0.42 + k2 * 0.06, y + 0.37, 0), k2 % 2 ? 0.55 : 0.35), TROLLEY);
    add(iron, withTone(buildBlock([0.3, 0.06, 0.06], [-0.05, y + 0.42, 0]), 0), TROLLEY);
    chainTop = y + chainTopOffset;
  }
  const k = crane ? 1.45 : 1;
  const hook = [];
  hook.push([iron, withTone(buildBlock([0.06 * k, 0.07 * k, 0.06 * k], [0, -0.035 * k, 0]), 0.1)]);
  hook.push([bronze, withTone(buildBlock([0.15 * k, 0.16 * k, 0.1 * k], [0, -0.15 * k, 0]), (x, y, z, nx, ny) => wear + (ny > 0.5 ? 0.25 : 0.05))]);
  hook.push([iron, withTone(plain(new THREE19.CylinderGeometry(0.055 * k, 0.055 * k, 0.11 * k, 8)).rotateX(Math.PI / 2).translate(0, -0.15 * k, 0), 0.25)]);
  hook.push([iron, withTone(buildBlock([0.04 * k, 0.07 * k, 0.04 * k], [0, -0.265 * k, 0]), 0)]);
  const c = new THREE19.Vector3(0.05 * k, -0.37 * k, 0), r = 0.055 * k;
  const arc = [];
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI + i / 6 * (Math.PI + 0.9);
    arc.push(c.clone().add(new THREE19.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)));
  }
  hook.push([iron, withTone(beam([0, -0.3 * k, 0], arc[0], 0.045 * k, 0.04 * k), 0.3)]);
  for (let i = 0; i < 6; i++) hook.push([iron, withTone(beam(arc[i], arc[i + 1], 0.045 * k, 0.04 * k), i < 3 ? 0.35 : 0.5)]);
  const bite = new THREE19.Vector3(c.x, c.y - r + 0.02 * k, 0);
  let drop = -bite.y + 0.02;
  const slings = (corners) => {
    for (const q of corners) for (const g of chainLinks(bite.toArray(), q, 0.08, PX * 0.6)) hook.push([iron, withTone(g, -0.05)]);
  };
  if (p.load === "crate") {
    const s = crane ? 0.9 : 0.62, h = crane ? 0.7 : 0.48, y1 = bite.y - (crane ? 0.75 : 0.45);
    const top = y1 - 0.02;
    hook.push([load, withTone(buildBlock([s, h, s * 0.85], [bite.x, top - h / 2, 0]), 0)]);
    const planks = [];
    for (let i = 1; i < 4; i++) {
      for (const sz of [-1, 1]) planks.push({ position: [bite.x, top - i * h / 4, sz * (s * 0.425 + 2e-3)], size: [s - 0.02, PX * 0.5], normal: [0, 0, sz], tone: -0.7 });
      for (const sx of [-1, 1]) planks.push({ position: [bite.x + sx * (s / 2 + 2e-3), top - i * h / 4, 0], size: [s * 0.85 - 0.02, PX * 0.5], normal: [sx, 0, 0], tone: -0.7 });
    }
    for (let i = 1; i < 4; i++) planks.push({ position: [bite.x - s / 2 + i * s / 4, top + 2e-3, 0], size: [PX * 0.5, s * 0.85 - 0.02], normal: [0, 1, 0], tone: -0.6 });
    hook.push([load, buildQuads(planks)]);
    for (const yy of [top - h * 0.2, top - h * 0.8]) hook.push([iron, withTone(buildBlock([s + 0.02, 0.05, s * 0.85 + 0.02], [bite.x, yy, 0]), -0.05)]);
    slings([[bite.x - s * 0.42, top, -s * 0.36], [bite.x + s * 0.42, top, -s * 0.36], [bite.x - s * 0.42, top, s * 0.36], [bite.x + s * 0.42, top, s * 0.36]]);
    drop = -(top - h) + 0.02;
  } else if (p.load === "ingots") {
    const top = bite.y - 0.4;
    for (const sz of [-1, 1]) hook.push([iron, withTone(buildBlock([0.5, 0.04, 0.04], [bite.x, top - 0.02, sz * 0.16]), -0.05)]);
    for (let i = 0; i < 3; i++) {
      hook.push([load, withTone(buildBlock([0.4, 0.07, 0.1], [bite.x, top - 0.075, (i - 1) * 0.115], [0, 0, 0], { taper: 0.15 }), rng.range(-0.1, 0.1))]);
      hook.push([load, withTone(buildBlock([0.1, 0.07, 0.3], [bite.x + (i - 1) * 0.13, top - 0.145, 0], [0, 0, 0], { taper: 0.15 }), rng.range(-0.1, 0.1))]);
    }
    hook.push([iron, withTone(buildBlock([0.48, 0.03, 0.34], [bite.x, top - 0.195, 0]), -0.1)]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) hook.push([iron, withTone(buildBlock([0.025, 0.2, 0.025], [bite.x + sx * 0.23, top - 0.1, sz * 0.16]), 0)]);
    slings([[bite.x - 0.23, top, -0.16], [bite.x + 0.23, top, -0.16], [bite.x - 0.23, top, 0.16], [bite.x + 0.23, top, 0.16]]);
    drop = -(top - 0.21) + 0.02;
  } else if (p.load === "gear") {
    const g = gearWheel({ teeth: 18, module: 0.036, depth: 0.08, spokes: 5, hub: 0.25 });
    const R3 = g.userData.radius + 0.036;
    const cy = bite.y - 0.22 - R3;
    g.translate(bite.x, cy, -0.04);
    hook.push([bronze, withTone(g, (x, y, z, nx, ny, nz) => wear + (Math.abs(nz) > 0.5 ? 0.15 : -0.1))]);
    hook.push([iron, withTone(buildBlock([0.05, 0.05, 0.16], [bite.x, cy, 0]), 0.1)]);
    slings([[bite.x - 0.03, cy + 0.02, -0.06], [bite.x + 0.03, cy + 0.02, 0.06]]);
    drop = -(cy - R3) + 0.02;
  } else {
    drop = -(c.y - r) + 0.02;
  }
  const low = drop + 0.06;
  const high = chainTop - 0.08;
  const pitch = crane ? 0.095 : 0.075;
  const nLinks = Math.min(240, Math.ceil((high - low) / pitch) + 1);
  const lift0 = THREE19.MathUtils.clamp(p.lift + rng.range(-0.06, 0.06), 0, 1);
  const trolley0 = THREE19.MathUtils.clamp(p.trolley + rng.range(-0.08, 0.08), 0, 1);
  const buildY = low;
  for (const [list, g] of hook) {
    g.translate(0, buildY, 0);
    add(list, g, HOOK);
  }
  const chainW = crane ? PX * 1.05 : PX * 0.85;
  for (let i = 0; i < nLinks; i++) {
    const g = link([0, buildY + i * pitch, 0], [0, buildY + (i + 1) * pitch, 0], chainW, i);
    add(iron, withTone(g, i % 2 ? 0.15 : -0.1), LINKS + i);
  }
  for (const w of rollers) {
    const [x, y, z] = w.center;
    const geo = plain(new THREE19.CylinderGeometry(w.r, w.r, w.width, 10)).rotateZ(Math.PI / 2).translate(x, y, z);
    add(iron, withTone(geo, (xx, yy, zz, nx) => Math.abs(nx) > 0.5 ? -0.1 : 0.1), w.part);
    for (const s of [-1, 1]) add(iron, withTone(buildBlock([0.012, w.r * 0.35, w.r * 0.35], [x + s * (w.width / 2 + 6e-3), y + w.r * 0.45, z]), 0.4), w.part);
  }
  if (rivets.length) fixedBronze.push(buildQuads(rivets));
  const order = (fixed, list) => [...fixed.map((g) => [g, FIXED2]), ...list.slice().sort((a, b) => a[1] - b[1])];
  const count = LINKS + nLinks;
  const group = new THREE19.Group();
  group.name = meta25.name;
  const rigs = [];
  const make = (name, entries, material) => {
    if (!entries.length) return;
    const parts = mergeParts(entries);
    const mesh = new THREE19.Mesh(parts.geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    rigs.push(createRigidParts(mesh.geometry, parts.partOf, count));
  };
  make("bronze", order(fixedBronze, bronze), metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  make("iron", order(fixedIron, iron), metalMaterial(METALS.castIron, { id: 31, tone: true }));
  if (load.length) {
    const material = p.load === "crate" ? createToonMaterial({ ramp: WOODS.oak.ramp, ink: WOODS.oak.ink, steps: [0.26, 0.48, 0.74], tone: true, crease: true, id: 21 }) : metalMaterial(METALS.copper, { id: 32, tone: true, steps: [0.28, 0.46, 0.68, 0.95] });
    make("load", order([], load), material);
  }
  const M = Array.from({ length: count }, () => new THREE19.Matrix4());
  const tmp = new THREE19.Matrix4();
  const back = new THREE19.Matrix4();
  const hide = new THREE19.Matrix4();
  const hookPoint = new THREE19.Vector3();
  const hoist = {
    model: p.model,
    lift: lift0,
    trolley: trolley0,
    distance: 0,
    loop: p.state === "loop",
    hook: hookPoint,
    feet,
    targetLift: null,
    targetTrolley: null
  };
  const pose = () => {
    const tx = (hoist.trolley * 2 - 1) * travel;
    const hookY = THREE19.MathUtils.lerp(low, high, hoist.lift);
    M[TROLLEY].makeTranslation(tx, 0, 0);
    M[HOOK].makeTranslation(tx, hookY - buildY, 0);
    if (wheelCenter) {
      const a = -hookY * Math.PI * 2;
      M[WHEEL].makeTranslation(tx + wheelCenter.x, wheelCenter.y, wheelCenter.z).multiply(tmp.makeRotationZ(a)).multiply(back.makeTranslation(-wheelCenter.x, -wheelCenter.y, -wheelCenter.z));
    }
    for (const w of rollers) {
      const [x, y, z] = w.center;
      M[w.part].makeTranslation(x, y, z).multiply(tmp.makeRotationX(hoist.distance / w.r)).multiply(back.makeTranslation(-x, -y, -z));
    }
    hide.makeScale(0, 0, 0).setPosition(tx, chainTop, 0);
    for (let i = 0; i < nLinks; i++) {
      const top = hookY + (i + 1) * pitch;
      M[LINKS + i].copy(top <= chainTop + 0.01 ? M[HOOK] : hide);
    }
    hookPoint.set(tx + bite.x, hookY + bite.y, 0);
    hoist.bottom = hookY - drop + 0.02;
    for (const rig of rigs) {
      for (let j = 0; j < count; j++) rig.matrices[j].copy(M[j]);
      rig.apply();
    }
  };
  hoist.setLift = (v) => {
    hoist.lift = THREE19.MathUtils.clamp(v, 0, 1);
    hoist.targetLift = null;
    pose();
  };
  hoist.setTrolley = (v) => {
    hoist.trolley = THREE19.MathUtils.clamp(v, 0, 1);
    hoist.targetTrolley = null;
    pose();
  };
  hoist.liftTo = (v) => {
    hoist.targetLift = THREE19.MathUtils.clamp(v, 0, 1);
    hoist.loop = false;
  };
  hoist.trolleyTo = (v) => {
    hoist.targetTrolley = THREE19.MathUtils.clamp(v, 0, 1);
  };
  hoist.roll = (d) => {
    hoist.distance += d;
    pose();
  };
  pose();
  const baseUpdate = group.updateMatrixWorld.bind(group);
  let last = -1;
  const liftSpeed = crane ? 0.12 : 0.2, trolleySpeed = 0.15;
  const loopPhase = rng.range(0, 12);
  group.updateMatrixWorld = (force) => {
    const time = Math.floor(sharedUniforms.uTime.value * 12) / 12;
    if (time !== last) {
      const dt = last < 0 ? 0 : Math.min(0.25, time - last);
      last = time;
      let moved = false;
      if (hoist.loop) {
        const t = (time + loopPhase) % 12;
        const s = t < 2 ? 0 : t < 6 ? (t - 2) / 4 : t < 8 ? 1 : 1 - (t - 8) / 4;
        const v = THREE19.MathUtils.lerp(0.1, 0.85, THREE19.MathUtils.smoothstep(s, 0, 1));
        if (Math.abs(v - hoist.lift) > 1e-4) {
          hoist.lift = v;
          moved = true;
        }
      }
      for (const [key, target, speed] of [["lift", "targetLift", liftSpeed], ["trolley", "targetTrolley", trolleySpeed]]) {
        if (hoist[target] === null || !dt) continue;
        const d = hoist[target] - hoist[key];
        const step = Math.sign(d) * Math.min(Math.abs(d), speed * dt);
        hoist[key] += step;
        moved = true;
        if (Math.abs(d) < 1e-4) hoist[target] = null;
      }
      if (moved) pose();
    }
    baseUpdate(force);
  };
  group.userData.hoist = hoist;
  group.userData.asset = { id: meta25.id, params: p };
  return group;
}
function plate(rivets, rng, [x, y, z], normal) {
  rivets.push({ position: [x, y, z], size: [0.26, 0.12], normal, tone: 0.5 });
  const n = rng.int(3, 5);
  for (let i = 0; i < n; i++) {
    const h = rng.next() < 0.5 ? 0.06 : 0.035;
    rivets.push({ position: [x - 0.08 + i * (0.16 / (n - 1)), y + (0.06 - h) / 2 - 5e-3, z + 2e-3], size: [PX * 0.6, h], normal, tone: -0.6 });
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) rivets.push({ position: [x + sx * 0.11, y + sy * 0.045, z + 2e-3], size: [PX * 0.5, PX * 0.5], normal, tone: 0.1 });
}

// src/assets/props/machines/projection-screen.js
var projection_screen_exports = {};
__export(projection_screen_exports, {
  create: () => create26,
  dispose: () => disposeObject,
  meta: () => meta26,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE20 from "three";
var params16 = {
  seed: seedParam("Taches au bas de la toile."),
  model: choiceParam(
    "Forme",
    { map: "Plan du site", blank: "Toile vierge", analysis: "Analyse sur rails" },
    "Toile tendue \xE0 douze \u0153illets avec plan ambre progressif ou \xE9cran d\u2019analyse mobile. E2-03 et E3-04."
  )
};
var meta26 = {
  id: "props/machines/projection-screen",
  name: "\xC9cran de projection",
  nameEn: "Projection screen",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Toile tendue \xE0 douze \u0153illets avec plan ambre progressif ou \xE9cran d\u2019analyse mobile. E2-03 et E3-04.",
  tags: [
    "\xE9cran",
    "projection",
    "toile",
    "plan",
    "prisme",
    "screen",
    "canvas",
    "spectrum",
    "complexe",
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au centre de la base, face vers +z",
  footprint: { radius: 1.57, height: 2.1 },
  animated: ["projection"],
  params: params16,
  variants: variantsOf("model", params16.model)
};
function create26(given = {}) {
  const { p, group, rng, box: box3, finish: finish2 } = instrument(meta26, given);
  const mobile = p.model === "analysis", w = mobile ? 2 : 3, h = mobile ? 1.6 : 2, y = mobile ? 0.26 : 0;
  box3(dark, [w - 0.08, h - 0.08, 0.045], [0, y + h / 2, 0], 0.09);
  for (const s of [-1, 1]) {
    box3(brass, [w, 0.06, 0.085], [0, y + h / 2 + s * (h / 2 - 0.03), 0]);
    box3(brass, [0.06, h, 0.085], [s * (w / 2 - 0.03), y + h / 2, 0]);
    for (let i = 0; i < 6; i++)
      box3(brass, [0.05, 0.05, 0.028], [(i - 2.5) * w / 6, y + h / 2 + s * (h / 2 - 0.087), 0.022], -0.27);
    if (mobile) {
      box3(brass, [0.08, 0.06, 1.42], [s * 0.86, 0.03, 0]);
      box3(brass, [0.12, 0.28, 0.18], [s * 0.86, 0.15, 0], -0.15);
    }
  }
  for (let i = 0; i < 8; i++)
    box3(dark, [rng.range(0.045, 0.15), rng.range(0.044, 0.17), 7e-3], [rng.range(-w * 0.4, w * 0.4), y + 0.14, 0.02], -0.24);
  if (mobile) {
    for (let i = 0; i < 6; i++) box3("amber", [0.24, 0.15, 0.02], [(i - 2.5) * 0.27, 0.55, 0.033]);
  } else {
    const line = (x, y2, w2, h2) => box3("amber", [w2, h2, 0.015], [x, y2, 0.043]);
    const room = (x, y2, w2, h2) => {
      for (const s of [-1, 1]) {
        line(x + s * w2 / 2, y2, 0.045, h2);
        line(x, y2 + s * h2 / 2, w2, 0.045);
      }
    };
    room(-0.89, 0.44, 0.52, 0.33);
    line(-0.89, 0.71, 0.038, 0.2);
    room(-0.89, 1.12, 0.63, 0.64);
    line(-0.38, 1.12, 0.4, 0.04);
    room(0.04, 1.12, 0.45, 0.46);
    line(0.37, 1.12, 0.22, 0.04);
    line(0.48, 1, 0.04, 1.43);
    for (let i = 0; i < 5; i++) {
      const s = i % 2 ? 1 : -1, v = 0.36 + i * 0.31;
      line(0.48 + s * 0.18, v, 0.36, 0.04);
      room(0.48 + s * 0.56, v, 0.4, 0.265);
    }
  }
  finish2();
  const surface = group.getObjectByName(dark);
  surface.material.dispose();
  surface.material = createToonMaterial({
    ramp: mobile ? ["#584937", "#9f9072", "#d7c8a9", "#f6ebce"] : ["#392c26", "#554139", "#735a49", "#88755f"],
    steps: [0.3, 0.52, 0.83],
    tone: true,
    outline: false,
    id: 31
  });
  const image = group.getObjectByName("amber");
  if (mobile) {
    const colors = ["#dc5551", "#f19449", "#f5da56", "#68c878", "#60acdd", "#ab7acf"];
    const attr = new Float32Array(144);
    for (let i = 0; i < 6; i++) attr.fill((i + 0.5) / 6, 24 * i, 24 * (i + 1));
    image.geometry.setAttribute("aShade", new THREE20.BufferAttribute(attr, 1));
    image.material.dispose();
    image.material = createToonMaterial({
      ramp: colors,
      steps: [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6],
      shade: true,
      unlit: true,
      outline: false,
      id: 32
    });
  } else {
    let project = function(t) {
      image.geometry.setDrawRange(0, active ? Math.min(image.geometry.index.count, 36 * Math.max(0, Math.floor(t * 10))) : 0);
    };
    let active = p.model === "map", start = -5;
    project(6);
    animate(group, (t) => project((t - start) % 9));
    group.userData.screen = {
      setReading(on, time = 0) {
        active = on;
        start = time;
        project(0);
      }
    };
  }
  return group;
}

// src/assets/props/machines/extractor-fan.js
var extractor_fan_exports = {};
__export(extractor_fan_exports, {
  create: () => create27,
  dispose: () => disposeObject,
  meta: () => meta27,
  setWind: () => setWind,
  tick: () => tick
});
var meta27 = studyMeta(
  "props/machines/extractor-fan",
  "Ventilateur extracteur",
  "Extractor fan",
  1.04,
  2,
  "Six pales profil\xE9es sous grille concentrique et moyeu \xE0 bobines.",
  { running: "Extraction", off: "Arr\xEAt" },
  "state",
  ["rotation"]
);
function create27(given = {}) {
  const { p, box: box3, complete, radial, rod, hoop, gem, wear, brass: brass2 } = workshop(meta27, given);
  for (const r of [0.36, 0.61, 0.8, 1])
    hoop(brass2, r, r === 1 ? 0.1 : 0.027, r === 1 ? 0.46 : 0.03, 1, 0.12, 255, 24, Math.PI / 2, 0, r === 1 ? 0 : 0.22);
  radial(6, (a, x, y) => {
    rod(brass2, [0, 1, 0.238], [x, 1 + y, 0.238], 0.036);
    box3("stone", [0.27, 0.74, 0.075], [x * 0.5, 1 + y * 0.5, 0], 0.18, 0, [0, 0.32, -a]);
  });
  gem(brass2, 0, 1, 0, 0.24 * wear, 0.27);
  return complete(1, ([m], t) => {
    const a = p.state === "running" ? t * 2 : 0;
    m.makeRotationZ(a).setPosition(Math.sin(a), 1 - Math.cos(a), 0);
  });
}

// src/assets/props/machines/sand-table.js
var sand_table_exports = {};
__export(sand_table_exports, {
  create: () => create28,
  dispose: () => disposeObject,
  meta: () => meta28,
  setWind: () => setWind,
  tick: () => tick
});
var meta28 = studyMeta(
  "props/machines/sand-table",
  "Bac de sable vibrant",
  "Sand table",
  1.42,
  0.31,
  "Sable noir en caisse de bois, lignes nodales de Chladni \xE0 chaque impact.",
  { wave: "Ondes", rest: "Sable" },
  "state",
  ["glow"]
);
function create28(given = {}) {
  const { p, rng, box: box3, complete, sides, tau } = workshop(meta28, given);
  box3("stone", [2, 0.17, 2], [0, 0.2, 0], -0.38);
  for (const s of sides) {
    box3("wood", [2, 0.19, 0.075], [0, 0.215, s * 0.96]);
    box3("wood", [0.075, 0.19, 2], [s * 0.96, 0.215, 0]);
    for (const v of sides) box3("wood", [0.16, 0.14, 0.16], [s * 0.86, 0.07, v * 0.86]);
  }
  for (let i = 0; i < 180; i++) {
    const a = rng.range(0, tau), r = p.state === "wave" ? 0.65 + 0.21 * Math.cos(4 * a) + rng.range(-0.035, 0.035) : rng.range(0.1, 0.88);
    box3("ivory", [0.035, 0.018, 0.035], [r * Math.cos(a), 0.292, r * Math.sin(a)], 0, 0);
  }
  return complete(1, ([m], t) => m.makeTranslation(0, p.state === "wave" ? -0.035 * Math.min(1, t % 2) : 0, 0));
}

// src/assets/props/machines/wall-gauge.js
var wall_gauge_exports = {};
__export(wall_gauge_exports, {
  create: () => create29,
  dispose: () => disposeObject,
  meta: () => meta29,
  setWind: () => setWind,
  tick: () => tick
});
var meta29 = studyMeta(
  "props/machines/wall-gauge",
  "Jauge de pression",
  "Wall gauge",
  0.39,
  0.71,
  "Cadran cercl\xE9 de bronze \xE0 aiguille oscillante et secteur de surpression.",
  { normal: "Nominale", alarm: "Alerte" },
  "state",
  ["rotation"]
);
function create29(given = {}) {
  const { p, box: box3, complete, rod, lathe, hoop, gem, wear, brass: brass2 } = workshop(meta29, given);
  lathe(
    "ivory",
    [
      [0, 0],
      [0.33, 0],
      [0.33, 0.11],
      [0, 0.11]
    ],
    [0, 0.35, -0.06],
    0.14,
    255,
    24,
    Math.PI / 2
  );
  hoop(brass2, 0.35, 0.048, 0.15, 0.35, 0.17, 255, 24, Math.PI / 2);
  for (let i = -10; i <= 10; i++) {
    const a = i * 0.225;
    box3(
      i > 6 ? "alarm" : brass2,
      [0.018, i % 5 ? 0.038 : 0.073, 0.02],
      [0.26 * Math.sin(a), 0.35 + 0.26 * Math.cos(a), 0.067],
      -0.35,
      255,
      [0, 0, -a]
    );
  }
  rod(brass2, [0, 0.35, 0.088], [0, 0.585, 0.088], 0.027, -0.43, 0);
  gem(brass2, 0, 0.35, 0.09, 0.047 * wear, 0.18);
  return complete(1, ([m], t) => {
    const a = (p.state === "alarm" ? -1.65 : 0.46) + 0.17 * Math.sin(3 * t);
    m.makeRotationZ(a).setPosition(0.35 * Math.sin(a), 0.35 * (1 - Math.cos(a)), 0);
  });
}

// src/assets/props/machines/optical-bench.js
var optical_bench_exports = {};
__export(optical_bench_exports, {
  create: () => create30,
  dispose: () => disposeObject,
  meta: () => meta30,
  setWind: () => setWind,
  tick: () => tick
});
var meta30 = studyMeta(
  "props/machines/optical-bench",
  "Banc d\u2019optique",
  "Optical bench",
  2.55,
  1.32,
  "Deux rails gradu\xE9s en V, montures ajour\xE9es et platine \xE0 trois griffes.",
  { study: "Mont\xE9", bare: "Rails nus" },
  "model",
  []
);
function create30(given = {}) {
  const { p, box: box3, complete, radial, rod, drum: drum2, hoop, sides, wear, brass: brass2, dark: dark2 } = workshop(meta30, given);
  for (const s of sides) {
    box3(brass2, [0.09, 0.12, 5], [s * 0.105, 0.94, 0], 0.18, 255, [0, 0, s * 0.35]);
    for (const z of [-2, 2]) {
      box3(dark2, [0.105, 0.94, 0.13], [s * 0.14, 0.47, z * wear]);
      box3(brass2, [0.2, 0.09, 0.26], [s * 0.14, 0.05, z], 0.18);
    }
  }
  for (let i = 0; i < 99; i++) box3(dark2, [i % 5 ? 0.038 : 0.09, 0.013, 0.018 * wear], [0.113, 1.011, i * 0.05 - 2.45]);
  if (p.model === "study") {
    for (const [i, z] of [-2, -1.45, -0.76, 0.75, 1.4, 2].entries()) {
      box3(dark2, [0.28, 0.05, 0.12], [0, 1.03, z]);
      box3(brass2, [0.05, 0.14, 0.05], [0, 1.11, z]);
      hoop(brass2, 0.117, i % 2 ? 0.055 : 0.023, 0.048, 1.2, 0.18, 255, 12, Math.PI / 2, 0, z);
      if (i % 2) box3(dark2, [0.015, 0.14, 0.02], [0, 1.2, z]);
    }
    drum2(brass2, 0.13, 0.08, 1.02, 0.22);
    radial(3, (a, x, z) => rod(brass2, [x * 0.1, 1.1, z * 0.1], [x * 0.06, 1.23, z * 0.06], 0.025));
  }
  return complete();
}

// src/assets/props/machines/insulator-column.js
var insulator_column_exports = {};
__export(insulator_column_exports, {
  create: () => create31,
  dispose: () => disposeObject,
  meta: () => meta31,
  setWind: () => setWind,
  tick: () => tick
});
var meta31 = studyMeta(
  "props/machines/insulator-column",
  "Colonne isolante",
  "Insulator column",
  0.23,
  1.4,
  "Douze jupes de porcelaine empil\xE9es et bornes de cuivre massif.",
  { jade: "Porcelaine verte", ivory: "Porcelaine claire" },
  "model",
  []
);
function create31(given = {}) {
  const { p, rng, complete, lathe, drum: drum2, brass: brass2 } = workshop(meta31, given);
  drum2(brass2, 0.087, 1.4, 0, 0.15);
  for (let i = 0; i < 12; i++)
    lathe(
      p.model,
      [
        [0.064, 0],
        [rng.range(0.18, 0.206), 0.018],
        [0.16, 0.061],
        [0.081, 0.087]
      ],
      [0, 0.12 + i * 0.096, 0],
      i % 2 ? 0.1 : -0.09
    );
  for (const y of [0, 1.29]) drum2(brass2, 0.165, 0.11, y, 0.25);
  return complete();
}

// src/assets/props/machines/measuring-frame.js
var measuring_frame_exports = {};
__export(measuring_frame_exports, {
  create: () => create32,
  dispose: () => disposeObject,
  meta: () => meta32,
  setWind: () => setWind,
  tick: () => tick
});
var meta32 = studyMeta(
  "props/machines/measuring-frame",
  "Portique de mesure",
  "Measuring frame",
  4.1,
  7,
  "Poutres rivet\xE9es et vingt-quatre sondes orient\xE9es vers le passage.",
  { on: "Mesure", off: "Repos" },
  "state",
  []
);
function create32(given = {}) {
  const { p, rng, box: box3, complete, rod, gem, sides, brass: brass2 } = workshop(meta32, given);
  for (const s of sides) {
    box3(brass2, [0.25, 7, 0.25], [s * 3.8, 3.5, 0]);
    box3("stone", [0.55, 0.29, 1], [s * 3.8, 0.15, 0]);
    for (let i = 0; i < 12; i++) {
      const y = 0.83 + i * 0.5, x = rng.range(3.21, 3.55) * s;
      rod(brass2, [s * 3.8, y, 0], [x, y, 0], 0.082, 0.27);
      gem(p.state === "on" ? "cyan" : "stone", x, y, 0, 0.085);
    }
  }
  box3(brass2, [7.8, 0.25, 0.25], [0, 6.85, 0], 0.13);
  return complete();
}

// src/assets/props/machines/wake-harness.js
var wake_harness_exports = {};
__export(wake_harness_exports, {
  create: () => create33,
  dispose: () => disposeObject,
  meta: () => meta33,
  setWind: () => setWind,
  tick: () => tick
});
var meta33 = studyMeta(
  "props/machines/wake-harness",
  "Harnais d\u2019\xE9veil",
  "Wake harness",
  0.58,
  3.65,
  "Bretelles en cuir \xE0 boucles carr\xE9es, cha\xEEne altern\xE9e et palan double.",
  { taut: "Tendu", loose: "D\xE9tendu" },
  "model",
  []
);
function create33(given = {}) {
  const { p, rng, box: box3, complete, rod, hoop, sides, brass: brass2 } = workshop(meta33, given);
  for (const s of sides) {
    const x = p.model === "taut" ? 0.34 : 0.46;
    rod("wood", [s * x, 0.08, 0], [s * 0.14, 0.81, 0], 0.08);
    box3(brass2, [0.13, 0.09, 0.1], [s * (x + 0.14) / 2, 0.445, 0], 0.3);
    rod("wood", [s * x, 0.08, 0], [s * 0.27, 0.02, 0.18], 0.08);
  }
  box3(brass2, [0.44, 0.09, 0.1], [0, 0.8, 0]);
  for (let i = 0; i < 33; i++)
    hoop(
      brass2,
      rng.range(0.056, 0.067),
      0.015,
      0.025,
      0.885 + 0.083 * i,
      rng.range(-0.1, 0.2),
      255,
      8,
      i % 2 ? Math.PI / 2 : 0
    );
  return complete();
}

// src/assets/props/machines/zenith-telescope.js
var zenith_telescope_exports = {};
__export(zenith_telescope_exports, {
  create: () => create34,
  dispose: () => disposeObject,
  meta: () => meta34,
  setWind: () => setWind,
  tick: () => tick
});
var meta34 = studyMeta(
  "props/machines/zenith-telescope",
  "Lunette z\xE9nithale",
  "Zenith telescope",
  0.62,
  3.64,
  "Tube vertical \xE0 contrepoids ou th\xE9odolite \xE0 deux cercles gradu\xE9s.",
  { zenith: "Lunette", theodolite: "Th\xE9odolite" },
  "model",
  []
);
function create34(given = {}) {
  const { p, rng, box: box3, complete, radial, rod, drum: drum2, hoop, brass: brass2 } = workshop(meta34, given);
  if (p.model === "zenith") {
    drum2("stone", 0.22, 1.2, 0);
    drum2(brass2, 0.15, 2.4, 1.2, 0.12);
    for (const y of [1.22, 1.68, 3.32, 3.53]) hoop(brass2, 0.18, 0.045, 0.086, y, 0.32);
    drum2("cyan", 0.13, 0.02, 3.6);
    rod(brass2, [-0.44, 1.48, 0], [0.45, 1.48, 0], 0.067);
    drum2("stone", 0.136, 0.32, 1.31, -0.13, 255, 12, -0.43);
  } else {
    radial(3, (a, x, z) => rod("stone", [0.46 * x, 0, 0.46 * z], [0, 1.18, 0], 0.08));
    hoop(brass2, 0.3, 0.05, 0.07, 1.19);
    hoop(brass2, 0.25, 0.045, 0.06, 1.46, 0.21, 255, 24, Math.PI / 2);
    rod(brass2, [0, 1.47, -0.4], [0, 1.47, 0.4], 0.132, 0.16);
  }
  radial(24, (a, x, z) => {
    const r = p.model === "zenith" ? 0.18 : 0.3;
    box3("stone", [0.016, rng.range(0.023, 0.055), 0.016], [r * x, 1.21, r * z]);
  });
  return complete();
}

// src/assets/props/machines/sensor-tripod.js
var sensor_tripod_exports = {};
__export(sensor_tripod_exports, {
  create: () => create35,
  dispose: () => disposeObject,
  meta: () => meta35,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE21 from "three";
var params17 = {
  seed: seedParam("Disposition des pieds et mou du c\xE2ble."),
  model: choiceParam(
    "T\xEAte",
    { probe: "Sonde", horn: "Cornet", mic: "Microphone", camera: "Cam\xE9ra", stand: "Pied seul" },
    "Instrument \xE0 fixer sur la rotule."
  ),
  height: numberParam("Hauteur", 1.4, 1.2, 1.8, "Hauteur de la rotule, sauf pied court du cornet.", { step: 0.1, unit: "m" }),
  pitch: numberParam("Inclinaison", 10, -35, 45, "Angle au-dessus de l\u2019horizontale.", { step: 5, unit: "\xB0" })
};
var meta35 = {
  id: "props/machines/sensor-tripod",
  name: "Tr\xE9pied de capteur",
  nameEn: "Sensor tripod",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Pieds de laiton, sonde \xE0 lentille cyan, pavillon \xE0 bobine ou cam\xE9ra \xE0 soufflet. ETU-01 \xE0 03, E4-05, E7.",
  tags: [
    "tr\xE9pied",
    "sonde",
    "cornet",
    "microphone",
    "cam\xE9ra",
    "capteur",
    "tripod",
    "sensor",
    "horn",
    "camera",
    "complexe",
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au sol au centre, face vers +z",
  footprint: { radius: 0.8, height: 2.4 },
  animated: [],
  params: params17,
  variants: variantsOf("model", params17.model)
};
function create35(given = {}) {
  const kit = instrument(meta35, given);
  const { p, rng, box: box3, add, finish: finish2, group } = kit;
  const h = p.model === "horn" ? 0.6 : p.height;
  tripod(kit, h);
  box3(brass, [0.15, 0.15, 0.15], [0, h, 0], 0.24);
  if (p.model === "probe") probe(kit, 0);
  if (p.model === "camera") {
    box3(dark, [0.4, 0.33, 0.25], [0, 0.1, -0.07], -0.2, 0);
    for (let i = 0; i < 7; i++) {
      const w = 0.36 - i * 0.02;
      box3(i === 0 || i === 6 ? brass : dark, [w, w, 0.045], [0, 0.1, 0.065 + i * 0.043], i % 2 ? -0.55 : 0.14, 0);
    }
    add(
      brass,
      barrel(
        [
          [0, 0.34],
          [0.09, 0.34],
          [0.09, 0.45],
          [0, 0.45]
        ],
        [0, 0.1, 0]
      ),
      0.2,
      0
    );
    add(
      "cyan",
      barrel(
        [
          [0, 0.45],
          [0.067, 0.45],
          [0, 0.47]
        ],
        [0, 0.1, 0]
      ),
      0,
      0
    );
  }
  if (p.model === "horn" || p.model === "mic") {
    const s = p.model === "horn" ? 1 : 0.7;
    const shell = barrel([
      [0.06, -0.1],
      [0.12, 0.2],
      [0.25, 0.46],
      [0.26, 0.5],
      [0.225, 0.5],
      [0.08, 0.19],
      [0.04, -0.1]
    ]);
    add(brass, shell.scale(s, s, s), (x, y, z, nx) => z > 0.45 * s ? 0.28 : 0.14 * Math.sign(nx * x), 0);
    for (let i = 0; i < 4; i++)
      add(
        "copper",
        barrel(
          [
            [0, 0],
            [0.077, 0],
            [0.077, 0.03],
            [0, 0.03]
          ],
          [0, 0, i * 0.04]
        ),
        i % 2 ? 0.2 : -0.15,
        0
      );
    box3(dark, [0.15, 0.15, 0.2], [0, 0, -0.09], -0.2, 0);
  }
  if (["camera", "mic", "horn"].includes(p.model)) {
    add(
      dark,
      cable(
        [
          [0, 0, -0.16],
          [0, -0.1, -0.32],
          [0, -rng.range(0.23, 0.36), -0.18],
          [0, 0, 0]
        ],
        { segments: 10 }
      ),
      -0.2,
      0
    );
  }
  const apply = finish2(1);
  const angles = new THREE21.Euler(0, 0, 0, "YXZ");
  function aim(yaw, pitch) {
    angles.set(-pitch, yaw, 0);
    apply(([head]) => head.makeRotationFromEuler(angles).setPosition(0, h, 0));
  }
  aim(0, THREE21.MathUtils.degToRad(p.pitch));
  group.userData.sensor = { aim, height: h };
  return group;
}

// src/assets/props/machines/strike-arm.js
var strike_arm_exports = {};
__export(strike_arm_exports, {
  create: () => create36,
  dispose: () => disposeObject,
  meta: () => meta36,
  setWind: () => setWind,
  tick: () => tick
});
var meta36 = studyMeta(
  "props/machines/strike-arm",
  "Bras de frappe",
  "Strike arm",
  1,
  2.4,
  "Portique rivet\xE9, balancier \xE0 contrepoids et pince articul\xE9e.",
  { running: "Frappe", rest: "Arr\xEAt" },
  "state",
  ["rotation"]
);
function create36(given = {}) {
  const { p, rng, box: box3, complete, sides, brass: brass2, dark: dark2 } = workshop(meta36, given);
  for (const s of sides) {
    box3(dark2, [0.18, 2.4, 0.2], [s * 0.7, 1.2, 0]);
    box3(brass2, [0.35, 0.17, 1], [s * 0.7, 0.09, 0]);
    for (let i = 0; i < 8; i++)
      box3(brass2, [0.08, 0.08, 0.04], [s * 0.7, rng.range(0.25, 0.34) + i * 0.26, 0.11], rng.range(-0.2, 0.35));
  }
  box3(brass2, [1.6, 0.18, 0.2], [0, 2.29, 0]);
  box3(brass2, [1.4, 0.095, 0.1], [0, 1.65, 0], 0.25);
  box3(brass2, [0.16, 0.14, 1.38], [0, 1.65, 0.18], 0.05, 0);
  box3(dark2, [0.43, 0.46, 0.32], [0, 1.65, -0.42], -0.16, 0);
  for (const s of sides) box3(brass2, [0.07, 0.42, 0.13], [s * 0.08, 1.49, 0.78], 0.22, 0);
  return complete(1, ([m], t) => {
    const a = p.state === "running" ? 0.34 * Math.cos(t * Math.PI) : 0;
    m.makeRotationX(a).setPosition(0, 1.65 * (1 - Math.cos(a)), -1.65 * Math.sin(a));
  });
}

// src/assets/props/machines/cooling-tank.js
var cooling_tank_exports = {};
__export(cooling_tank_exports, {
  create: () => create37,
  dispose: () => disposeObject,
  meta: () => meta37,
  setWind: () => setWind,
  tick: () => tick
});
var meta37 = studyMeta(
  "props/machines/cooling-tank",
  "Cuve de refroidissement",
  "Cooling tank",
  0.74,
  3,
  "Cage de bronze, tube de niveau et c\u0153ur de liquide froid \xE0 bulles mobiles.",
  { full: "Pleine", low: "R\xE9serve" },
  "state",
  ["glow"]
);
function create37(given = {}) {
  const { p, rng, box: box3, complete, radial, drum: drum2, hoop, gem, tau, brass: brass2 } = workshop(meta37, given);
  const level = p.state === "full" ? 2.43 : 0.85;
  drum2("jade", 0.59, level, 0.22, 0.07, 255, 16);
  for (const y of [0, 2.77]) drum2(brass2, 0.7, 0.23, y);
  for (const y of [0.29, 1.52, 2.71]) hoop(brass2, 0.705, 0.12, 0.08, y, 0.24);
  radial(8, (a, x, z) => box3(brass2, [0.07, 2.7, 0.07], [0.65 * x, 1.5, 0.65 * z], 0.1));
  for (let i = 0; i < 20; i++) {
    const a = rng.range(0, tau);
    gem("cyan", 0.6 * Math.sin(a), rng.range(0.32, level + 0.1), 0.6 * Math.cos(a), 0.037, 0, 0);
  }
  box3("cyan", [0.05, level, 0.06], [0.18, 0.22 + level / 2, 0.67]);
  return complete(1, ([m], t) => m.makeTranslation(0, 0.085 * Math.sin(3 * t), 0));
}

// src/assets/props/machines/winch.js
var winch_exports = {};
__export(winch_exports, {
  create: () => create38,
  dispose: () => disposeObject,
  meta: () => meta38,
  setWind: () => setWind,
  tick: () => tick
});
var meta38 = studyMeta(
  "props/machines/winch",
  "Treuil mural",
  "Winch",
  0.6,
  0.94,
  "Tambour \xE0 spires serr\xE9es, rochet de bronze et manivelle excentr\xE9e.",
  { lift: "Levage", stop: "Arr\xEAt" },
  "state",
  ["rotation"]
);
function create38(given = {}) {
  const { p, box: box3, complete, rod, hoop, sides, wear, brass: brass2, dark: dark2 } = workshop(meta38, given);
  box3("stone", [0.87, 0.9, 0.09], [0, 0.45, -0.25]);
  for (const s of sides) box3(brass2, [0.1, 0.42, 0.46], [s * 0.31, 0.42, 0]);
  for (let i = -9; i <= 9; i++)
    hoop(i % 2 ? brass2 : dark2, 0.18, 0.08, 0.029, 0.47, 0.12, 255, 12, Math.PI / 2, 0, i * 0.029);
  rod(brass2, [0, 0.47, 0.29], [0, 0.72, 0.29], 0.057, 0.18, 0);
  box3(dark2, [0.07, 0.07, 0.224 * wear], [0, 0.72, 0.38], 0.23, 0);
  return complete(1, ([m], t) => {
    const a = p.state === "lift" ? t : 0;
    m.makeRotationZ(a).setPosition(0.47 * Math.sin(a), 0.47 * (1 - Math.cos(a)), 0);
  });
}

// src/assets/props/machines/isolation-cage.js
var isolation_cage_exports = {};
__export(isolation_cage_exports, {
  create: () => create39,
  dispose: () => disposeObject,
  meta: () => meta39,
  setWind: () => setWind,
  tick: () => tick
});
var params18 = {
  seed: seedParam("C\xF4t\xE9 des passe-c\xE2bles et taille des renforts."),
  model: choiceParam(
    "Enceinte",
    { mesh: "Treillis de cuivre", bars: "Confinement" },
    "Cage de 2 m ou enceinte de 4 m pour l\u2019Automate."
  ),
  door: choiceParam("Porte", { closed: "Ferm\xE9e", open: "Ouverte", cycle: "En boucle" }, "Ouverture vers l\u2019ext\xE9rieur.")
};
var meta39 = {
  id: "props/machines/isolation-cage",
  name: "Cage d\u2019isolation",
  nameEn: "Isolation cage",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Treillis ajour\xE9 \xE0 plaque de terre ou enceinte \xE0 barreaux et double verrou pour l\u2019Automate. ETU-09, E5-01.",
  tags: [
    "cage",
    "treillis",
    "confinement",
    "barreaux",
    "automate",
    "copper mesh",
    "isolation",
    "cage door",
    "bars",
    "complexe",
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au sol au centre, face vers +z",
  footprint: { radius: 3, height: 3.5 },
  animated: ["door"],
  params: params18,
  variants: variantsOf("model", params18.model)
};
function create39(given = {}) {
  const { p, rng, box: box3, add, finish: finish2, group } = instrument(meta39, given);
  const large = p.model === "bars";
  const r = large ? 2 : 1, h = large ? 3.5 : 2.2;
  const half2 = large ? 0.6 : 0.4, top = large ? 2.2 : 2;
  const edge = r - 0.075, metal = large ? brass : "copper";
  const brace = rng.range(0.24, 0.56);
  box3(dark, [2 * r, 0.07, 2 * r], [0, 0.035, 0], large ? 0.29 : -0.15);
  box3("copper", [0.45, 0.02, 0.45], [0, 0.08, 0], 0.2);
  box3(dark, [0.09, 0.015, r], [0, 0.08, -r / 2], -0.8);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      box3(brass, [0.15, h, 0.15], [s * edge, h / 2, t * edge]);
      for (const y of [0.18, h - 0.18]) box3(dark, [0.19, 0.15, 0.19], [s * edge, y, t * edge], 0.12);
      add(brass, beam([s * edge, h - brace, t * edge], [s * (edge - brace), h - 0.06, t * edge], 0.07), 0.18);
    }
    for (const y of [0.12, h - 0.06]) {
      box3(brass, [2 * edge, 0.12, 0.1], [0, y, s * edge], 0.11);
      box3(brass, [0.1, 0.12, 2 * edge], [s * edge, y, 0], 0.11);
    }
    box3(brass, [0.09, top, 0.11], [s * (half2 + 0.045), top / 2, edge], 0.15);
  }
  box3(brass, [2 * half2 + 0.15, 0.1, 0.11], [0, top + 0.05, edge]);
  const n = large ? 32 : 12;
  for (let i = 1; i < n; i++) {
    const x = edge * (2 * i / n - 1);
    const start = Math.abs(x) < half2 + 0.06 ? top : 0;
    box3(metal, [0.04, h - start, 0.04], [x, (h + start) / 2, edge]);
    box3(metal, [0.04, h, 0.04], [x, h / 2, -edge]);
    for (const s of [-1, 1]) box3(metal, [0.04, h, 0.04], [s * edge, h / 2, x]);
    if (large && i % 2) continue;
    box3(metal, [0.035, 0.035, 2 * edge], [x, h - 0.045, 0]);
    box3(metal, [2 * edge, 0.035, 0.035], [0, h - 0.08, x]);
  }
  if (!large)
    for (let y = 0.26; y < h - 0.12; y += 0.18) {
      box3(metal, [2 * edge, 0.032, 0.032], [0, y, -edge + 0.025]);
      for (const s of [-1, 1]) {
        box3(metal, [0.032, 0.032, 2 * edge], [s * (edge - 0.025), y, 0]);
        box3(metal, [edge - half2, 0.032, 0.032], [s * (edge + half2) / 2, y, edge - 0.025]);
      }
      box3(metal, [2 * half2, 0.032, 0.032], [half2, y, -0.025], 0, 0);
    }
  const port = rng.pick([-1, 1]) * (half2 + 0.22);
  box3(dark, [0.27, 0.22, 0.11], [port, 0.24, edge]);
  for (const x of [-0.06, 0.06]) box3("copper", [0.075, 0.09, 0.04], [port + x, 0.24, edge + 0.06], 0.32);
  for (const y of [0.19, top - 0.06]) box3(brass, [2 * half2, 0.1, 0.09], [half2, y, 0], 0.25, 0);
  for (let i = 0; i <= 10; i++)
    box3(
      i === 0 || i === 10 ? brass : metal,
      [i % 10 ? 0.037 : 0.07, top - 0.15, 0.05],
      [0.035 + i * (2 * half2 - 0.07) / 10, (top + 0.13) / 2, 0],
      0,
      0
    );
  for (const y of large ? [0.78, 1.44] : [1]) {
    box3(dark, [0.29, 0.16, 0.1], [half2 * 2 - 0.12, y, 0.04], -0.15, 0);
    box3(brass, [0.24, 0.065, 0.07], [half2 * 2 - 0.08, y, 0.12], 0.35, 0);
  }
  const apply = finish2(1);
  function pose(t) {
    apply(([door]) => door.makeRotationY(-Math.PI / 2 * t).setPosition(-half2, 0, edge + 0.045));
  }
  let cycle = p.door === "cycle";
  pose(p.door === "open" ? 1 : 0);
  animate(group, (time) => {
    if (cycle) pose(0.5 - 0.5 * Math.cos(time * 1.4));
  });
  group.userData.door = {
    setOpen(t) {
      cycle = false;
      pose(Math.min(1, Math.max(0, t)));
    }
  };
  return group;
}

// src/assets/props/machines/observation-pod.js
var observation_pod_exports = {};
__export(observation_pod_exports, {
  create: () => create40,
  dispose: () => disposeObject,
  meta: () => meta40,
  setWind: () => setWind,
  tick: () => tick
});
var meta40 = studyMeta(
  "props/machines/observation-pod",
  "Nacelle d\u2019observation",
  "Observation pod",
  0.8,
  4.5,
  "Nacelle \xE0 tablette sur galets ou berceau suspendu par quatre c\xE2bles.",
  { rail: "Sur rail", hanging: "Suspendue" },
  "model",
  []
);
function create40(given = {}) {
  const { p, box: box3, complete, rod, hoop, sides, wear, brass: brass2, dark: dark2 } = workshop(meta40, given);
  const hanging = p.model === "hanging";
  box3("wood", [1.1, 0.1, 0.9], [0, 0.15, 0]);
  for (const s of sides) {
    for (const v of sides) {
      box3(brass2, [0.05, 1.15, 0.05], [s * 0.5, 0.71, v * 0.41]);
      if (hanging) box3(dark2, [0.028, 3.3, 0.028], [s * 0.5, 2.85, v * 0.41]);
      else hoop(dark2, 0.09, 0.055, 0.045, 0.09, 0.1, 255, 10, Math.PI / 2, s * 0.47, v * 0.39);
    }
    box3(brass2, [1.06, 0.05, 0.05], [0, 1.25, s * 0.41], 0.17);
  }
  box3("wood", [0.54, 0.12, 0.43], [0, 0.52, -0.18], 0.22);
  box3(brass2, [0.86, 0.055, 0.25 * wear], [0, 0.92, 0.35], 0.25);
  rod(brass2, [0.43, 0.92, 0.35], [0.5, 1.2, 0.5], 0.04);
  return complete();
}

// src/assets/props/machines/resonance-bell.js
var resonance_bell_exports = {};
__export(resonance_bell_exports, {
  create: () => create41,
  dispose: () => disposeObject,
  meta: () => meta41,
  setWind: () => setWind,
  tick: () => tick
});
var meta41 = studyMeta(
  "props/machines/resonance-bell",
  "Cloche de r\xE9sonance",
  "Resonance bell",
  0.5,
  1.25,
  "Cloche de bronze \xE0 l\xE8vre \xE9vas\xE9e et battant de cristal sur portique.",
  { ring: "R\xE9sonance", still: "Silence" },
  "state",
  ["rotation"]
);
function create41(given = {}) {
  const { p, box: box3, complete, rod, lathe, gem, sides, wear, brass: brass2 } = workshop(meta41, given);
  for (const s of sides) {
    box3("wood", [0.09, 1.2, 0.13], [s * 0.4, 0.6, 0]);
    box3(brass2, [0.17, 0.08, 0.36], [s * 0.4, 0.04, 0]);
  }
  box3(brass2, [0.9, 0.09, 0.11], [0, 1.18, 0]);
  lathe(
    brass2,
    [
      [0.26, 0.37],
      [0.31, 0.39],
      [0.29, 0.46],
      [0.21, 0.56],
      [0.17, 0.94],
      [0.09, 1.05],
      [0.04, 1.16]
    ],
    void 0,
    0.18,
    255,
    18
  );
  rod(brass2, [0, 1, 0], [0, 0.29, 0], 0.03, 0, 0);
  gem("cyan", 0, 0.28, 0, 0.091 * wear, 0, 0);
  return complete(1, ([m], t) => {
    const a = p.state === "ring" ? 0.26 * Math.sin(t * 4) : 0;
    m.makeRotationZ(a).setPosition(Math.sin(a), 1 - Math.cos(a), 0);
  });
}

// src/assets/props/machines/recording-console.js
var recording_console_exports = {};
__export(recording_console_exports, {
  create: () => create42,
  dispose: () => disposeObject,
  meta: () => meta42,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE22 from "three";
var params19 = {
  seed: seedParam("Forme et phase des relev\xE9s, longueur du papier et positions des leviers."),
  model: choiceParam(
    "Pupitre",
    { record: "Enregistrement", telemetry: "T\xE9l\xE9m\xE9trie", observation: "Observation", control: "Contr\xF4le du C\u0153ur" },
    "Bande de papier, trois tambours, carnets ou pupitre en arc."
  ),
  state: choiceParam("Mesure", { running: "En cours", hold: "En pause" }, "Figer ou faire d\xE9filer le signal.")
};
var meta42 = {
  id: "props/machines/recording-console",
  name: "Console d\u2019enregistrement",
  nameEn: "Recording console",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Pupitre de bronze \xE0 courbes de phosphore ambre, cadrans \xE0 aiguille et leviers. ETU-04, E5-07, E9-07, COE-04.",
  tags: [
    "console",
    "enregistrement",
    "cadrans",
    "leviers",
    "t\xE9l\xE9m\xE9trie",
    "observation",
    "phosphore",
    "recording",
    "console desk",
    "dial",
    "telemetry",
    "complexe",
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au sol au centre, face vers +z",
  footprint: { radius: 1.8, height: 1.5 },
  animated: ["signal"],
  params: params19,
  variants: variantsOf("model", params19.model)
};
function create42(given = {}) {
  const { p, rng, box: box3, add, finish: finish2, group } = instrument(meta42, given);
  const control = p.model === "control", record = p.model === "record", observe = p.model === "observation";
  const sections = control ? 3 : 1;
  const w = control ? 1 : record ? 1.4 : observe ? 1.6 : 1.8;
  const depth = control ? 1 : observe ? 0.8 : 0.7;
  const phase = rng.range(0, 6.28), frequency = rng.range(0.5, 1.1);
  const motions = [];
  for (let k = 0; k < sections; k++) {
    const angle = control ? (1 - k) * 0.38 : 0;
    const frame = new THREE22.Matrix4().makeRotationY(angle).setPosition(-2.6 * Math.sin(angle), 0, 2.6 * (1 - Math.cos(angle)));
    const block = (mat, size, at, tone = 0, rotation) => {
      add(mat, buildBlock(size, at, rotation).applyMatrix4(frame), tone);
    };
    const moving = (mat, size, at, tone, fn) => {
      const base = frame.clone().multiply(new THREE22.Matrix4().makeTranslation(...at));
      box3(mat, size, [0, 0, 0], tone, motions.length);
      motions.push((m, time2) => m.copy(base).multiply(fn(time2)));
    };
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.16);
      block(dark, [0.23, 0.78, depth * 0.73], [x, 0.39, 0]);
      block(brass, [0.29, 0.09, depth * 0.84], [x, 0.05, 0], 0.1);
      block(brass, [0.065, 0.68, 0.07], [x, 0.39, depth * 0.36], 0.17);
    }
    block(dark, [w - 0.1, 0.28, depth - 0.09], [0, 0.66, 0], -0.18);
    block(brass, [w, 0.09, depth], [0, 0.79, 0], 0.17);
    block(brass, [w * 0.47, 0.16, 0.04], [0, 0.66, depth / 2 - 0.03], -0.14);
    block(dark, [0.19, 0.05, 0.07], [0, 0.66, depth / 2]);
    const y = control ? 1.015 : 1.1;
    block(brass, [w - 0.05, control ? 0.31 : 0.46, 0.24], [0, y, -0.21], 0.05, [-0.22, 0, 0]);
    block(dark, [w - 0.12, control ? 0.26 : 0.36, 0.07], [0, y, -0.087], -0.3, [-0.22, 0, 0]);
    if (control || record) {
      const screens = control ? [0] : [-0.37, 0.12];
      for (const x of screens) {
        block(brass, [0.405, 0.255, 0.08], [x, y, -0.026], 0.23);
        block(dark, [0.36, 0.21, 0.06], [x, y, 0.02], -0.55);
        block(brass, [0.09, 0.015, 0.01], [x - 0.102, y + 0.086, 0.05], 0.42);
        for (let i = 0; i < 11; i++) {
          const u = (i - 5) * 0.03;
          const z2 = 0.057 - 9e-3 * (u / 0.15) ** 2;
          moving(
            "amber",
            [0.031, 0.039, 0.019],
            [x + u, y, z2],
            0,
            (time2) => tmp.makeTranslation(0, 0.022 * Math.round(2.7 * Math.sin(i * frequency - time2 * 4 + phase + x * 5 + k)), 0)
          );
        }
      }
      if (record) {
        const length = rng.range(0.16, 0.34);
        block(brass, [0.21, 0.04, length], [0.52, 0.85, length / 2 - 0.04], 0.6);
        block(dark, [0.24, 0.1, 0.13], [0.52, 0.96, 0]);
        moving(
          brass,
          [0.025, 0.13, 0.04],
          [0.52, 0.93, 0.075],
          0.32,
          (t) => tmp.makeTranslation(0.078 * Math.sin(t * 4 + phase), 0, 0)
        );
      }
    } else if (observe) {
      for (const x of [-0.46, 0, 0.46]) {
        const { face, marks } = dial({ radius: 0.146, position: [x, 1.1, -0.062], ticks: 8, needle: rng.range(-1.3, 1.3) });
        add(brass, face, 0.44);
        add(dark, marks, -0.55);
      }
      for (const s of [-1, 1]) {
        const x = s * 0.64;
        add(brass, beam([x, 0.8, 0], [x, 1.36, -0.11], 0.05), 0.18);
        add(brass, beam([x, 1.36, -0.11], [x * 0.67, 1.32, 0.14], 0.05), 0.18);
        box3(dark, [0.24, 0.12, 0.21], [x * 0.67, 1.28, 0.14]);
        box3("amber", [0.21, 0.04, 0.18], [x * 0.67, 1.21, 0.14]);
        block(brass, [0.32, 0.05, rng.range(0.21, 0.36)], [s * 0.4, 0.87, 0.19], 0.55, [0, s * 0.2, 0]);
      }
    } else {
      for (const x of [-0.54, 0, 0.54]) {
        add(
          brass,
          barrel([
            [0, -0.17],
            [0.14, -0.17],
            [0.14, 0.17],
            [0, 0.17]
          ]).rotateY(Math.PI / 2).translate(x, 1.1, 0.05),
          0.35
        );
        for (const s of [-1, 1]) box3(dark, [0.05, 0.29, 0.22], [x + s * 0.18, 1.1, 0.04]);
        moving(
          dark,
          [0.025, 0.21, 0.03],
          [x, 1.1, 0.18],
          0,
          (t) => tmp.makeTranslation(0.13 * Math.sin(t * 3 + phase + x), 0, 0)
        );
      }
      for (let i = 0; i < 12; i++) box3("amber", [0.061, 0.045, 0.04], [(i - 5.5) * 0.13, 0.925, 0.06]);
    }
    const count = control ? 10 : 12;
    const z = control ? 0.19 : 0.12;
    block(dark, [w - 0.08, 0.08, 0.18], [0, 0.865, z], 0, [Math.PI * 25 / 180, 0, 0]);
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * (w - 0.14) / count;
      const at = new THREE22.Vector3(x, 0.917, z).applyMatrix4(frame);
      add(
        brass,
        barrel([
          [0, 0],
          [0.045, 0],
          [0.045, 0.023],
          [0, 0.023]
        ]).rotateX(-1.13).translate(...at.toArray()),
        0.42
      );
      moving(
        dark,
        [0.016, 0.017, 0.069],
        [x, 0.94, z + 0.013],
        -0.6,
        (t) => tmp.makeRotationX(0.44).multiply(turn.makeRotationY(1.2 * Math.sin(phase + t * 2 + i)))
      );
    }
    if (!observe)
      for (let i = 0; i < (control ? 4 : 8); i++) {
        const x = (i - (control ? 1.5 : 3.5)) * (control ? 0.16 : 0.14);
        const dz = rng.range(-0.06, 0.06), front = depth / 2 - 0.065;
        add(brass, beam([x, 0.82, front], [x, 0.98, front + dz], 0.031).applyMatrix4(frame), 0.25);
        block(dark, [0.074, 0.067, 0.06], [x, 0.98, front + dz], -0.2);
      }
    if (control) for (const s of [-1, 1]) block("amber", [0.068, 0.054, 0.1], [s * 0.38, 0.85, 0.36]);
  }
  const tmp = new THREE22.Matrix4(), turn = new THREE22.Matrix4();
  const apply = finish2(motions.length);
  let running = p.state === "running", time = 0, last = 0;
  const pose = (matrices) => {
    for (let i = 0; i < motions.length; i++) motions[i](matrices[i], time);
  };
  apply(pose);
  animate(group, (now) => {
    if (running) {
      time += Math.min(0.25, now - last);
      apply(pose);
    }
    last = now;
  });
  group.userData.console = {
    setRunning(on) {
      running = !!on;
    }
  };
  return group;
}

// src/assets/props/machines/lock-triptych.js
var lock_triptych_exports = {};
__export(lock_triptych_exports, {
  create: () => create43,
  dispose: () => disposeObject,
  meta: () => meta43,
  setWind: () => setWind,
  tick: () => tick
});
var meta43 = studyMeta(
  "props/machines/lock-triptych",
  "Triptyque des Verrous",
  "Lock triptych",
  0.7,
  1.14,
  "Pupitre \xE0 douze voyants en cascade et empreinte de la clef correspondante.",
  { 1: "Clef", 2: "Cassette", 3: "Prisme" },
  "lock",
  ["glow"]
);
function create43(given = {}) {
  const { p, group, box: box3, complete, rod, drum: drum2, wear, brass: brass2 } = workshop(meta43, given);
  box3("stone", [0.42, 0.89, 0.41], [0, 0.445, 0]);
  box3(brass2, [0.7, 0.16, 0.59], [0, 0.94, 0], 0.14);
  if (p.lock === "2") box3("stone", [0.31, 0.03, 0.15], [0, 1.024, 0], -0.5);
  else drum2("stone", p.lock === "1" ? 0.145 : 0.074, 0.03, 1.01, -0.55, 255, p.lock === "1" ? 20 : 6);
  for (let i = 0; i < 12; i++) box3("cyan", [0.034, 0.022, 0.045], [(i - 5.5) * 0.05, 1.028, 0.229], 0, i);
  rod(brass2, [0, 0.76, -0.18], [0, 0.07, -0.63 * wear], 0.088 * wear);
  for (let i = 0; i < 8; i++) box3("cyan", [0.05, 0.05, 0.05], [0, 0.76 - i * 0.09, -0.19 - i * 0.062], 0, 12 + i);
  let start = given.wait ? Infinity : 0;
  group.userData.insert = (n, t = 0) => {
    if (String(n) === p.lock) start = t;
  };
  return complete(20, (ms, t) => {
    for (let i = 0; i < 12; i++) ms[i].makeTranslation(0, t - start > i * 0.09 ? 0 : -0.06, 0);
    for (let i = 0; i < 8; i++)
      ms[i + 12].makeTranslation(0, 0, Math.abs(t - start - 1 - i * 0.05) < 0.12 ? -0.044 : 0);
  });
}

// src/assets/props/artifacts/key-disc.js
var key_disc_exports = {};
__export(key_disc_exports, {
  create: () => create44,
  dispose: () => disposeObject,
  meta: () => meta44,
  setWind: () => setWind,
  tick: () => tick
});

// src/assets/kit/study-relic.js
function relic(meta102, given, number) {
  const kit = instrument(meta102, given);
  const { add, box: box3, p, group, finish: finish2 } = kit;
  const disc = number === 1;
  if (p.model === "study") {
    const edge = disc ? 0.13 : 0.07;
    for (let i = 0; i < 2 * number; i++) {
      const x2 = (i - number + 0.5) * 0.045;
      box3(brass, [0.014, 0.042, 0.022], [x2, 0.022, edge], 0.1);
      add(
        brass,
        cable(
          [
            [x2, 0.03, edge],
            [x2, 0.044, edge + 0.025],
            [x2 * 1.4, 9e-3, edge + 0.055],
            [x2 * 1.6, 5e-3, edge + 0.08]
          ],
          { radius: 3e-3, segments: 4 }
        ),
        -0.55
      );
    }
    const x = disc ? -0.086 : -0.12;
    add(brass, beam([x, 0.02, edge - 0.025], [x, 7e-3, edge + 0.04], 4e-3), -0.25);
    box3(brass, [0.047, 8e-3, 0.038], [x, 6e-3, edge + 0.05], 0.18);
    for (let i = 0; i < number; i++) box3(brass, [5e-3, 3e-3, 0.022], [x + i * 0.012 - 6e-3, 0.011, edge + 0.05], -0.6);
  }
  function assemble2() {
    const apply = finish2(1);
    const body = group.getObjectByName(brass);
    body.material.dispose();
    body.material = createToonMaterial({
      ramp: disc ? ["#543620", "#af7134", "#edb94e", "#efe1b4", "#fff7db"] : ["#11121f", "#252840", "#526078", "#b6c3ce", "#f3f5ff"],
      steps: [0.24, 0.47, 0.68, 0.88],
      tone: true,
      outline: false,
      id: 34
    });
    return apply;
  }
  return { ...kit, assemble: assemble2 };
}

// src/assets/props/artifacts/key-disc.js
var params20 = {
  seed: seedParam("\xC9clats de sel et usure de la c\xE9ramique."),
  model: choiceParam(
    "Forme",
    { free: "Libre", study: "Avec \xE9lectrodes" },
    "Disque d\u2019ivoire et de sel, anneau d\u2019or \xE0 24 encoches et opale pulsante. E1-A1."
  )
};
var meta44 = {
  id: "props/artifacts/key-disc",
  name: "Clef-Disque",
  nameEn: "Disc key",
  category: "props",
  subcategory: "artifacts",
  version: 1,
  added: "2026-12-12",
  description: "Disque d\u2019ivoire et de sel, anneau d\u2019or \xE0 24 encoches et opale pulsante. E1-A1.",
  tags: [
    "clef",
    "disque",
    "opale",
    "ivoire",
    "artefact",
    "key",
    "disc",
    "opal",
    "relic",
    "complexe",
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.24, height: 0.065 },
  animated: ["rotation"],
  params: params20,
  variants: variantsOf("model", params20.model)
};
function create44(given = {}) {
  const { group, add, box: box3, rng, assemble: assemble2 } = relic(meta44, given, 1);
  add(brass, ring({ radius: 0.109, thickness: 0.031, height: 0.04, segments: 24 }), 0.26);
  add(brass, ring({ radius: 0.079, thickness: 0.031, height: 0.041, segments: 24 }), -0.05, 0);
  add(brass, ring({ radius: 0.021, thickness: 0.059, height: 0.04, segments: 12 }), 0.27);
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    box3(brass, [8e-3, 4e-3, 0.018], [0.095 * Math.sin(a), 0.042, 0.095 * Math.cos(a)], -0.48, 0, [0, a, 0]);
  }
  for (let i = 0; i < 5; i++) {
    const a = rng.range(0, 6.28);
    box3(
      brass,
      [rng.range(4e-3, 0.012), 3e-3, 9e-3],
      [0.123 * Math.sin(a), 0.041, 0.123 * Math.cos(a)],
      rng.pick([-0.25, 0.46])
    );
  }
  box3(brass, [0.018, 4e-3, 0.018], [0, 0.042, 0.13], -0.65, 255, [0, 0.785, 0]);
  function spiral(i) {
    const a = i * Math.PI / 5, r = 0.027 + 165e-5 * i;
    return [r * Math.cos(a), 0.041, r * Math.sin(a)];
  }
  for (let i = 0; i < 30; i++) add(brass, beam(spiral(i), spiral(i + 1), 4e-3), -0.32);
  for (let i = 0; i < 6; i++)
    box3(brass, [9e-3, 0.014, 0.013], [0.025 * Math.cos(i * Math.PI / 3), 0.043, 0.025 * Math.sin(i * Math.PI / 3)], 0.02);
  add(
    "cyan",
    buildLathe(
      [
        [0, 0],
        [0.025, 0.028],
        [0.024, 0.047],
        [0.012, 0.059],
        [0, 0.059]
      ],
      { segments: 8 }
    )
  );
  const apply = assemble2(), core = group.getObjectByName("cyan");
  animate(group, (t) => {
    apply(([m]) => m.makeRotationY(t * Math.PI / 15));
    const pulse = 0.8 + 0.2 * Math.sin(Math.PI * t);
    for (const color of core.material.uniforms.uRamp.value) color.set(0.38 * pulse, 0.91 * pulse, pulse);
  });
  return group;
}

// src/assets/props/artifacts/the-heart.js
var the_heart_exports = {};
__export(the_heart_exports, {
  create: () => create45,
  dispose: () => disposeObject,
  meta: () => meta45,
  setWind: () => setWind,
  tick: () => tick
});
var meta45 = studyMeta(
  "props/artifacts/the-heart",
  "Le C\u0153ur",
  "The heart",
  2.65,
  5.25,
  "Sph\xE8re de cristal dans une cage m\xE9ridienne et trois gyroscopes d\u2019obsidienne filigran\xE9s.",
  { stable: "Stable", overload: "Surcharge", off: "Arr\xEAt" },
  "state",
  ["rotation"]
);
function create45(given = {}) {
  const { p, rng, complete, radial, rod, lathe, hoop, gem, tau, brass: brass2 } = workshop(meta45, given);
  const core = p.state === "off" ? "stone" : p.state === "stable" ? "cyan" : "alarm";
  const y = 2.6, rpm = [1, -1.7, 2.5];
  lathe(
    core,
    Array.from({ length: 11 }, (_, i) => [0.6 * Math.sin(i * Math.PI / 10), -0.6 * Math.cos(i * Math.PI / 10)]),
    [0, y, 0],
    0,
    255,
    16
  );
  radial(12, (a, x, z, i) => {
    for (let j = 0; j < 10; j++) {
      const point = (k) => {
        const b = Math.PI * k / 10;
        return [1.2 * x * Math.sin(b), y + 1.2 * Math.cos(b), 1.2 * z * Math.sin(b)];
      };
      rod("stone", point(j), point(j + 1), 0.052);
    }
    gem(brass2, 1.2 * x, y, 1.2 * z, rng.range(0.08, 0.13), 0.35);
    if (i % 3 === 0) {
      rod(core, [0.48 * x, y, 0.48 * z], [0.85 * x, y + 0.23, 0.85 * z], 0.038, 0, 3);
      rod(core, [0.85 * x, y + 0.23, 0.85 * z], [1.2 * x, y, 1.2 * z], 0.04, 0, 3);
    }
  });
  for (const h of [-0.6, 0, 0.6]) hoop("stone", Math.sqrt(1.44 - h * h), 0.06, 0.063, y + h);
  for (let i = 0; i < 3; i++) {
    const r = 1.8 + i * 0.4, a = (i - 1) * Math.PI / 3;
    hoop("stone", r, 0.18, 0.18, y, -0.19, i, 40, a);
    hoop(brass2, r + 0.01, 0.03, 0.044, y, 0.34, i, 40, a);
    radial(
      4,
      (_, x, z) => gem(brass2, (r - 0.12) * x, y + (r - 0.12) * z * Math.sin(a), (r - 0.12) * z * Math.cos(a), 0.14, 0.28, i)
    );
  }
  return complete(4, (ms, t) => {
    const speed = p.state === "off" ? 0 : p.state === "stable" ? 1 : 2;
    for (let i = 0; i < 3; i++) ms[i].makeRotationY(speed * t * tau / 60 * rpm[i]);
    ms[3].makeRotationY(Math.floor(t * 5) * speed);
  });
}

// src/assets/props/artifacts/artisan-automaton.js
var artisan_automaton_exports = {};
__export(artisan_automaton_exports, {
  create: () => create46,
  dispose: () => disposeObject,
  meta: () => meta46,
  setWind: () => setWind,
  tick: () => tick
});
var meta46 = studyMeta(
  "props/artifacts/artisan-automaton",
  "Automate de l\u2019Artisan",
  "Artisan automaton",
  1.08,
  2.1,
  "C\xE9ladon restaur\xE9 \xE0 l\u2019or, \u0153il de cristal, deux bras porteurs et deux bras \xE0 outils.",
  { active: "Activit\xE9", wake: "\xC9veil", off: "\xC9teint", standing: "Debout" },
  "state",
  ["rotation"],
  {
    tools: choiceParam(
      "Outils",
      { claw: "Pince et loupe", chisel: "Burin et pinceau" },
      "Embouts des bras auxiliaires."
    )
  }
);
function create46(given = {}) {
  const { p, rng, box: box3, complete, rod, lathe, drum: drum2, hoop, gem, sides, brass: brass2 } = workshop(meta46, given);
  const hip = p.state === "standing" ? 1.1 : 0.55, awake = p.state !== "off", claw = p.tools === "claw";
  lathe(
    "jade",
    [
      [0.21, 0],
      [0.26, 0.12],
      [0.2, 0.27],
      [0.35, 0.57],
      [0.28, 0.65],
      [0, 0.65]
    ],
    [0, hip, 0],
    0.18
  );
  for (const y of [0.12, 0.26, 0.56]) hoop(brass2, y === 0.56 ? 0.35 : 0.258, 0.033, 0.036, hip + y, 0.27);
  box3(brass2, [0.18, 0.14, 0.04], [0, hip + 0.45, 0.29], 0.35);
  box3("wood", [0.25, 0.34, 0.06], [0, hip + 0.35, -0.28], -0.35);
  drum2("wood", 0.102, 0.1, hip + 0.65);
  box3("jade", [0.32, 0.26, 0.3], [0, hip + 0.85, 0], 0.24, 0);
  box3("wood", [0.31, 0.071, 0.04], [0, hip + 0.86, 0.14], -0.55, 0);
  if (awake) box3("cyan", [0.17, 0.036, 0.03], [0, hip + 0.86, 0.16], 0, 0);
  for (const s of sides) {
    const knee = hip < 1 ? 0.49 : 0;
    rod("jade", [s * 0.15, hip, 0], [s * 0.17, 0.56, knee], 0.2, 0.12);
    rod("jade", [s * 0.17, 0.56, knee], [s * 0.17, 0.1, knee], 0.16, 0.22);
    gem(brass2, s * 0.17, 0.56, knee, 0.125, 0.32);
    box3("jade", [0.2, 0.14, 0.3], [s * 0.17, 0.07, knee + 0.07], 0.05);
    const k = s < 0 ? 1 : 2, x = s * 0.43;
    for (const y of [0.55, 0.07]) gem(brass2, x, hip + y, 0, 0.13, 0.3, k);
    rod("jade", [x, hip + 0.54, 0], [x, hip + 0.07, 0], 0.185, 0.1, k);
    rod("jade", [x, hip + 0.07, 0], [x, hip + 0.03, 0.48], 0.158, 0.23, k);
    for (let i = -1; i <= 1; i++) box3("jade", [0.044, 0.074, 0.18], [x + i * 0.052, hip, 0.555], 0.34, k);
    rod(brass2, [s * 0.22, hip + 0.31, 0.11], [s * 0.26, hip + 0.35, 0.49], 0.076, 0.22, k + 2);
    if (claw && s > 0) hoop("cyan", 0.092, 0.024, 0.044, hip + 0.35, 0, k + 2, 12, Math.PI / 2, 0.26, 0.54);
    else
      for (const j of sides)
        rod(
          claw ? "jade" : "wood",
          [s * 0.26, hip + 0.35, 0.49],
          [s * 0.26 + j * (claw ? 0.08 : 0.022), hip + 0.36, 0.66],
          0.045,
          0.32,
          k + 2
        );
    for (let i = 0; i < 7; i++) gem(brass2, x + 0.1 * s, hip + 0.1 + i * 0.068, rng.range(-0.05, 0.05), 0.022, 0.32, k);
  }
  if (p.state === "wake")
    for (let i = 0; i < 12; i++)
      gem(
        brass2,
        rng.range(-0.12, 0.12),
        hip + 0.51 + rng.range(-0.07, 0.15),
        -0.33,
        rng.range(0.012, 0.029),
        0.58,
        5 + i % 3
      );
  return complete(8, (ms, t) => {
    if (p.state === "wake")
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.92 + i / 3) % 1;
        ms[5 + i].makeTranslation(0.08 * Math.sin(t + i), u * 0.55, -u * 0.35);
      }
    const a = awake ? p.state === "wake" ? 0.055 * Math.sin(15 * t) : 0.21 * Math.sin(t * 1.6) : 0;
    ms[0].makeRotationY(a * 2);
    for (let i = 1; i < 5; i++) {
      const b = i % 2 ? a : -a, y = hip + (i < 3 ? 0.55 : 0.31);
      ms[i].makeRotationX(b).setPosition(0, y * (1 - Math.cos(b)), -y * Math.sin(b));
    }
  });
}

// src/assets/props/artifacts/memory-tree.js
var memory_tree_exports = {};
__export(memory_tree_exports, {
  create: () => create47,
  dispose: () => disposeObject,
  meta: () => meta47,
  setWind: () => setWind,
  tick: () => tick
});
var meta47 = studyMeta(
  "props/artifacts/memory-tree",
  "Arbre de M\xE9moire",
  "Memory tree",
  1.8,
  6.7,
  "Sept racines min\xE9rales, cinq couronnes contrarotatives et 180 fruits suspendus.",
  { read: "Lecture", sleep: "Repos" },
  "state",
  ["rotation"]
);
function create47(given = {}) {
  const { p, rng, complete, radial, rod, lathe, hoop, gem } = workshop(meta47, given);
  lathe("wood", [
    [0.48, 0],
    [0.34, 1.3],
    [0.29, 3.1],
    [0.19, 6.2],
    [0, 6.2]
  ]);
  radial(7, (a, x, z) => rod("wood", [x * 0.24, 0.8, z * 0.24], [x * 1.66, 0.08, z * 1.66], 0.18, 0.04));
  for (let i = 0; i < 5; i++) {
    const y = 1.5 + i, r = 1.5 - 0.2 * i;
    hoop("wood", r, 0.17, 0.17, y, 0.1, i, 18);
    radial(6, (a, x, z) => rod("wood", [0, y - 0.46, 0], [x * r, y, z * r], 0.12, 0.16, i));
    radial(36, (a, x, z, j) => {
      const h = rng.range(0.17, 0.48), d = r - 0.09;
      rod("silver", [x * d, y, z * d], [x * d, y - h, z * d], 0.018, 0.29, i);
      gem(
        (36 * i + j) % 20 === 0 ? "wood" : p.state === "read" ? "cyan" : "silver",
        x * d,
        y - h - 0.075,
        z * d,
        0.057,
        0.27,
        i,
        0.16
      );
    });
  }
  radial(8, (a, x, z) => rod("wood", [0, 5.75, 0], [x * 0.36, 6.46, z * 0.36], 0.067, 0.2));
  gem("cyan", 0, 6.49, 0, 0.18);
  hoop("cyan", 0.4, 0.09, 0.05, 0.3, 0, 5);
  return complete(6, (ms, t) => {
    for (let i = 0; i < 5; i++) ms[i].makeRotationY((i % 2 ? -1 : 1) * t * Math.PI / 20);
    ms[5].makeTranslation(0, t % 6, 0);
  });
}

// src/assets/props/artifacts/oracle.js
var oracle_exports = {};
__export(oracle_exports, {
  create: () => create48,
  dispose: () => disposeObject,
  meta: () => meta48,
  setWind: () => setWind,
  tick: () => tick
});
var meta48 = studyMeta(
  "props/artifacts/oracle",
  "L\u2019Oracle",
  "Oracle",
  1.55,
  13.72,
  "Neuf disques de jaspe, iris \xE0 huit lamelles et colonne de r\xE9ponse.",
  { wake: "\xC9veil", sleep: "Sommeil", answer: "R\xE9ponse" },
  "state",
  ["rotation"]
);
function create48(given = {}) {
  const { p, group, rng, box: box3, complete, radial, lathe, drum: drum2, hoop, gem, brass: brass2 } = workshop(meta48, given);
  drum2("stone", 1.5, 0.5, 0, 0, 255, 24);
  drum2("stone", 0.21, 5.25, 0);
  const radii = [1.5, 1.4, 1.3, 1.2, 1.05, 0.9, 0.75, 0.6, 0.5];
  radii.forEach((r, i) => {
    const h = 0.68 + 0.46 * i;
    drum2("jasper", r, 0.25, h, 0, i, 24);
    hoop(brass2, r + 0.01, 0.045, 0.045, h + 0.045, 0.22, i);
    radial(
      16,
      (a, x, z) => box3("cyan", [rng.range(0.035, 0.124), 0.059, 0.024], [x * r, h + 0.16, z * r], 0, i, [0, a, 0])
    );
    if (i === 4) for (let j = -1; j < 2; j++) box3(brass2, [0.04, 0.28, 0.05], [j * 0.11, h + 0.13, r], 0.23, i);
  });
  drum2(brass2, 0.35, 0.25, 4.87, 0.29);
  lathe(
    "stone",
    Array.from({ length: 9 }, (_, i) => [0.46 * Math.sin(i * Math.PI / 8), -0.46 * Math.cos(i * Math.PI / 8)]),
    [0, 5.54, 0],
    -0.38
  );
  gem("cyan", 0, 5.54, 0.46, 0.162, 0, 9);
  radial(8, (a, x, y) => box3("jasper", [0.15, 0.22, 0.085], [x * 0.28, 5.54 + y * 0.28, 0.36], 0.17, 255, [0, 0, -a]));
  drum2("cyan", 0.068, 7.8, 5.92, 0, 10);
  let start = p.state === "sleep" ? Infinity : p.state === "answer" ? -10 : 0;
  group.userData.awaken = (t) => {
    start = t;
  };
  let lights;
  const tower = complete(11, (ms, t) => {
    const u = t - start;
    for (let i = 0; i < 9; i++) ms[i].makeRotationY(Math.max(0, u - i * 0.45) * (i % 2 ? -1 : 1) * (0.16 + 0.05 * i));
    lights.visible = u > 0;
    ms[9].makeTranslation(0, 0, u > 4 ? 0 : -0.4);
    const k = Math.max(0, Math.min(1, u - 5));
    ms[10].makeScale(k, k, k).setPosition(0, 5.92 * (1 - k), 0);
  });
  lights = tower.getObjectByName("cyan");
  return tower;
}

// src/assets/props/artifacts/dome-orrery.js
var dome_orrery_exports = {};
__export(dome_orrery_exports, {
  create: () => create49,
  dispose: () => disposeObject,
  meta: () => meta49,
  setWind: () => setWind,
  tick: () => tick
});
var meta49 = studyMeta(
  "props/artifacts/dome-orrery",
  "Orrery du D\xF4me",
  "Dome orrery",
  5.16,
  3.95,
  "Sept astres sur quatre orbites inclin\xE9es, gradu\xE9es d\u2019or autour d\u2019un soleil d\u2019ambre.",
  { orbit: "En orbite", still: "Immobile" },
  "state",
  ["rotation"]
);
function create49(given = {}) {
  const { p, rng, box: box3, complete, radial, rod, lathe, hoop, tau, brass: brass2 } = workshop(meta49, given);
  const y = 1.94;
  lathe(
    "amber",
    Array.from({ length: 9 }, (_, i) => [0.5 * Math.sin(i * Math.PI / 8), -0.5 * Math.cos(i * Math.PI / 8)]),
    [0, y, 0],
    0,
    255,
    12
  );
  for (let i = 0; i < 4; i++) {
    const r = i + 2, b = [0, 10, 15, 20][i] * Math.PI / 180;
    hoop("silver", r, 0.14, 0.2, y, -0.13, i, 40, b);
    radial(
      36,
      (a, x, z) => box3(
        brass2,
        [0.045, rng.range(0.185, 0.25), 0.15],
        [x * (r - 0.06), y - z * (r - 0.06) * Math.sin(b), z * (r - 0.06) * Math.cos(b)],
        0.35,
        i,
        [b, a, 0]
      )
    );
    for (let j = 0; j < (i === 3 ? 1 : 2); j++) {
      const a = i * 1.7 + j * Math.PI, x = Math.sin(a), z = Math.cos(a), point = (d) => [x * d, y - z * d * Math.sin(b), z * d * Math.cos(b)];
      rod("silver", point(r), point(r - 0.52), 0.057, 0.24, i);
      const radius = 0.21 + 0.05 * i + 0.04 * j;
      lathe(
        ["jade", "jasper", "silver"][(i + j) % 3],
        Array.from({ length: 7 }, (_, k) => [
          radius * Math.sin(k * Math.PI / 6),
          -radius * Math.cos(k * Math.PI / 6)
        ]),
        point(r - 0.52),
        j ? 0.25 : -0.08,
        i,
        10
      );
    }
  }
  return complete(4, (ms, t) => {
    for (let i = 0; i < 4; i++) ms[i].makeRotationY(p.state === "orbit" ? (3 - 0.8 * i) * t * tau / 60 : 0);
  });
}

// src/assets/props/artifacts/master-cassette.js
var master_cassette_exports = {};
__export(master_cassette_exports, {
  create: () => create50,
  dispose: () => disposeObject,
  meta: () => meta50,
  setWind: () => setWind,
  tick: () => tick
});
var params21 = {
  seed: seedParam("\xC9clats de mica et argent terni."),
  model: choiceParam(
    "Forme",
    { free: "Libre", study: "Avec \xE9lectrodes", reader: "Dans le lecteur" },
    "Ardoise \xE0 plan filigran\xE9, tranche cyan et anneau rabattable. E2-A1."
  )
};
var meta50 = {
  id: "props/artifacts/master-cassette",
  name: "Cassette-Ma\xEEtre",
  nameEn: "Master cassette",
  category: "props",
  subcategory: "artifacts",
  version: 1,
  added: "2026-12-12",
  description: "Ardoise \xE0 plan filigran\xE9, tranche cyan et anneau rabattable. E2-A1.",
  tags: [
    "cassette",
    "ardoise",
    "argent",
    "plan",
    "artefact",
    "slate",
    "filigree",
    "cassette master",
    "complexe",
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.23, height: 0.09 },
  animated: ["handle"],
  params: params21,
  variants: variantsOf("model", params21.model)
};
function create50(given = {}) {
  const { group, p, add, box: box3, rng, assemble: assemble2 } = relic(meta50, given, 2);
  add(
    brass,
    buildPrism(
      [
        [-0.15, -0.06],
        [-0.14, -0.07],
        [0.14, -0.07],
        [0.15, -0.06],
        [0.15, 0.048],
        [0.128, 0.07],
        [-0.14, 0.07],
        [-0.15, 0.06]
      ],
      0,
      () => 0.03
    ),
    -0.36
  );
  box3("cyan", [0.25, 9e-3, 5e-3], [0, 0.016, 0.07]);
  for (const s of [-1, 1]) box3(brass, [0.014, 0.016, 0.032], [s * 0.15, 0.016, 0], 0.06);
  for (let i = 0; i < 9; i++)
    box3(brass, [rng.range(2e-3, 6e-3), 2e-3, 4e-3], [rng.range(-0.13, 0.13), 0.031, rng.range(-0.059, 0.059)], 0.19);
  for (const [x, z, w, d] of [
    [0, 0, 0.2, 4e-3],
    [-0.06, 0.014, 4e-3, 0.056],
    [0.065, -0.014, 4e-3, 0.065],
    [0, -0.02, 4e-3, 0.04],
    [0.03, -0.04, 0.063, 4e-3],
    [-0.034, 0.041, 0.056, 4e-3]
  ])
    box3(brass, [w, 2e-3, d], [x, 0.032, z], 0.41);
  for (let i = 0; i < 13; i++) {
    const a = i * 0.83, b = a + 0.83, r = 2e-3 + i * 12e-4;
    add(
      brass,
      beam(
        [-0.117 + r * Math.cos(a), 0.033, -0.038 + r * Math.sin(a)],
        [-0.117 + (r + 12e-4) * Math.cos(b), 0.033, -0.038 + (r + 12e-4) * Math.sin(b)],
        3e-3
      ),
      0.43
    );
  }
  box3(brass, [0.065, 0.016, 0.014], [0, 0.032, -0.062], 0.27);
  add(brass, ring({ radius: 0.023, thickness: 6e-3, height: 6e-3, segments: 12 }).translate(0, 0, 0.027), 0.38, 0);
  const apply = assemble2();
  function setHandle(t) {
    apply(([m]) => m.makeRotationX(-Math.min(1, Math.max(0, t)) * Math.PI / 2).setPosition(0, 0.035, -0.062));
  }
  setHandle(p.model === "reader" ? 0 : 0.7);
  group.userData.cassette = { setHandle };
  return group;
}

// src/assets/props/artifacts/phase-prism.js
var phase_prism_exports = {};
__export(phase_prism_exports, {
  create: () => create51,
  dispose: () => disposeObject,
  meta: () => meta51,
  setWind: () => setWind,
  tick: () => tick
});
var meta51 = studyMeta(
  "props/artifacts/phase-prism",
  "Prisme de Phase",
  "Phase prism",
  0.08,
  0.39,
  "Quartz hexagonal \xE0 nervures d\u2019argent, faille oblique et anneau de suspension.",
  { lit: "\xC9clair\xE9", cold: "R\xE9manent" },
  "state",
  ["glow"]
);
function create51(given = {}) {
  const { p, rng, box: box3, complete, radial, rod, drum: drum2, hoop, gem } = workshop(meta51, given);
  drum2("silver", 0.06, 0.35, 0, 0.37, 255, 6);
  for (const y of [0, 0.322]) drum2("silver", 0.066, 0.028, y, -0.19, 255, 6);
  radial(6, (a, x, z) => box3("silver", [6e-3, 0.3, 6e-3], [x * 0.06, 0.175, z * 0.06], -0.24));
  hoop("silver", 0.024, 6e-3, 9e-3, 0.367, 0.2, 255, 10, Math.PI / 2);
  rod(p.state === "lit" ? "cyan" : "silver", [-0.043, 0.15, 0.043], [0.045, 0.19, 0.044], 7e-3);
  for (let i = 0; i < 3; i++) gem("cyan", rng.range(-0.02, 0.02), rng.range(0.07, 0.29), 0.056, 5e-3);
  const prism = complete(), glint = prism.getObjectByName("cyan");
  const start = sharedUniforms.uTime.value;
  if (p.state === "cold")
    animate(prism, (t) => {
      const k = Math.max(0.08, 1 - (t - start) / 60);
      for (const color of glint.material.uniforms.uRamp.value) color.set(0.38 * k, 0.91 * k, k);
    });
  return prism;
}

// src/assets/props/magic/star-portal.js
import * as THREE23 from "three";

// src/assets/kit/portal.js
var TAU = Math.PI * 2;
var LOCK_ARC = 260 / 180 * Math.PI;
function lockAngle(i, n) {
  return Math.PI / 2 + LOCK_ARC / 2 - i / (n - 1) * LOCK_ARC;
}
function glyphAngle(j, glyphs) {
  return Math.PI / 2 + j / glyphs * TAU;
}
function portalSequence(seed, locks) {
  const rng = createRng(seed * 4241 + 913);
  const glyphs = 24 + 2 * rng.int(0, 6);
  const address = [];
  while (address.length < locks) {
    const j = rng.int(0, glyphs - 1);
    if (!address.includes(j)) address.push(j);
  }
  const steps = [];
  let t = 1.2;
  let angle = 0;
  for (let i = 0; i < locks; i++) {
    const target = lockAngle(i, locks) - glyphAngle(address[i], glyphs);
    const dir = i % 2 === 0 ? -1 : 1;
    let delta = ((target - angle) * dir % TAU + TAU) % TAU;
    if (delta < Math.PI / 2) delta += TAU;
    const to = angle + delta * dir;
    const spin = 0.9 + delta / TAU * 1.5 + rng.range(0, 0.4);
    steps.push({ start: t, spinEnd: t + spin, lockEnd: t + spin + 0.55, from: angle, to });
    angle = to;
    t += spin + 0.55 + rng.range(0.25, 0.5);
  }
  const burst = t + 0.3;
  const open = burst + 1.5;
  const close = open + 9;
  const end = close + 1;
  return { glyphs, address, steps, burst, open, close, end, duration: end + 2.5 };
}
var smooth = (k) => k * k * (3 - 2 * k);
var clamp01 = (k) => Math.min(1, Math.max(0, k));
function portalStateAt(seq, time, mode = "cycle") {
  const n = seq.steps.length;
  if (mode === "dormant") return { ring: 0, locked: new Array(n).fill(0), horizon: "off", k: 0, t: 0 };
  if (mode === "open") {
    return { ring: seq.steps[n - 1].to, locked: new Array(n).fill(1), horizon: "open", k: 0.5, t: time };
  }
  const t = (time % seq.duration + seq.duration) % seq.duration;
  let ring2 = 0;
  const locked = [];
  for (const step of seq.steps) {
    if (t >= step.start) ring2 = step.from + (step.to - step.from) * smooth(clamp01((t - step.start) / (step.spinEnd - step.start)));
    locked.push(t >= seq.end ? 0 : clamp01((t - step.spinEnd) / (step.lockEnd - step.spinEnd)));
  }
  if (t >= seq.end) ring2 = seq.steps[n - 1].to * (1 - smooth(clamp01((t - seq.end) / 2)));
  let horizon = "off", k = 0;
  if (t >= seq.burst && t < seq.open) horizon = "burst", k = (t - seq.burst) / (seq.open - seq.burst);
  else if (t >= seq.open && t < seq.close) horizon = "open", k = (t - seq.open) / (seq.close - seq.open);
  else if (t >= seq.close && t < seq.end) horizon = "closing", k = (t - seq.close) / (seq.end - seq.close);
  return { ring: ring2, locked, horizon, k, t };
}

// src/assets/props/magic/star-portal.js
var PORTAL_ENERGIES = {
  ice: { label: "Azur", from: MAGIC_PALETTES.ice },
  lagoon: { label: "Lagon", from: MAGIC_PALETTES.lagoon },
  arcane: { label: "Arcane", from: MAGIC_PALETTES.arcane },
  sap: { label: "S\xE8ve", from: MAGIC_PALETTES.sap },
  ember: { label: "Braise", from: MAGIC_PALETTES.ember }
};
function energyRamp(key) {
  return fitRamp(PORTAL_ENERGIES[key].from.colors.slice(1, 8), 5);
}
var ENERGY_STEPS = [0.22, 0.45, 0.66, 0.85];
var ENERGY_EMISSIVE = 0.44;
var BASES = { stairs: "Escalier", ramp: "Rampe", ruin: "Ruine" };
var STATES3 = { cycle: "Composition en boucle", dormant: "Endormie", open: "Ouverte" };
var params22 = {
  seed: seedParam(
    "Change l'adresse compos\xE9e et le rythme de la s\xE9quence, le nombre de symboles (24 \xE0 36) et leur dessin, la forme des verrous, et la plateforme : hauteur, nombre de marches, dallage, bornes, pierres tomb\xE9es."
  ),
  base: choiceParam(
    "Plateforme",
    BASES,
    "Escalier devant, longue rampe en pente douce, ou ruine (marches cass\xE9es, dalles disjointes, pierres tomb\xE9es). La passerelle passe toujours au ras du bas de l'ouverture."
  ),
  state: choiceParam("\xC9tat", STATES3, "En boucle : l'anneau tourne, les verrous s'enclenchent, le vortex jaillit, ondule puis se referme. Endormie ou ouverte : fig\xE9e."),
  probe: choiceParam("Sonde", { on: "Une sonde traverse", off: "Aucune" }, "Une petite sonde de cristal traverse le vortex ouvert, aller et retour, pour montrer l'onde de passage."),
  locks: { type: "int", default: 7, min: 5, max: 9, label: "Verrous", description: "Nombre de verrous de cristal, donc de symboles dans une adresse (la console doit avoir le m\xEAme)." },
  energy: choiceParam("\xC9nergie", PORTAL_ENERGIES, "Couleur du vortex, des cristaux et des symboles allum\xE9s."),
  stone: stoneParam("Pierre de l'anneau et de la plateforme.", { only: ["granite", "slate", "basalt", "sandstone"] })
};
var meta52 = {
  id: "props/magic/star-portal",
  name: "Porte des \xE9toiles",
  nameEn: "Star portal",
  category: "props",
  subcategory: "magic",
  description: "Anneau de pierre de 6,70 m (ouverture de 4,76 m) enfonc\xE9 d'un quart dans une plateforme qu'on traverse de plain-pied. Son anneau int\xE9rieur grav\xE9 de symboles tourne, ses verrous de cristal se referment un \xE0 un et restent allum\xE9s, puis le vortex jaillit et ondule ; tout ce qui le traverse y fait une onde. Escaliers, rampes ou ruine ; se commande avec la console (m\xEAme graine, m\xEAme nombre de verrous).",
  tags: [
    "porte des \xE9toiles",
    "portail",
    "anneau",
    "porte",
    "vortex",
    "symboles",
    "glyphes",
    "verrous",
    "cristaux",
    "voyage",
    "passage entre les mondes",
    "escalier",
    "rampe",
    "magie",
    "science-fiction",
    "pierre",
    "anim\xE9",
    "ext\xE9rieur",
    "star portal",
    "portal",
    "gate",
    "ring",
    "wormhole",
    "glyphs",
    "symbols",
    "locks",
    "crystals",
    "travel",
    "world gate",
    "stairs",
    "ramp",
    "magic",
    "sci-fi",
    "stone",
    "animated",
    "outdoor",
    "procedural"
  ],
  biomes: ["forest", "meadow", "desert", "snow", "mountain", "cave", "beach", "swamp"],
  version: 4,
  added: "2026-11-17",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol au centre de la plateforme ; l'anneau fait face \xE0 +Z (le vortex jaillit vers +Z) ; la passerelle (dessus de la plateforme) est \xE0 `group.userData.walkway` m",
  footprint: { radius: 7.2, height: 7.1 },
  animated: ["dial", "glow", "ripple"],
  params: params22,
  variants: variantsOf("base", params22.base)
};
var TAU2 = Math.PI * 2;
var R_APERTURE = 2.38;
var LIP = [2.34, 2.5, 0.34];
var INNER = [2.5, 2.93, 0.25];
var OUTER = [2.93, 3.35, 0.4];
var GLYPH_DEPTH = INNER[2] + 0.02;
function create52(given = {}, mount = {}) {
  const p = resolveParams(meta52.params, given);
  const stone = STONES[p.stone];
  const ramp = energyRamp(p.energy);
  const baseRng = createRng(p.seed * 7919 + 17);
  const glyphRng = createRng(p.seed * 104729 + 71);
  const lockRng = createRng(p.seed * 15485863 + 5);
  const seq = portalSequence(p.seed, p.locks);
  const noise = createNoise3(p.seed * 31 + 7);
  const group = new THREE23.Group();
  group.name = meta52.name;
  const stoneParts = [];
  const walkway = mount.walkway ?? buildPlatform();
  function buildPlatform() {
    const rise = baseRng.range(0.16, 0.19);
    const steps = p.base === "ramp" ? 0 : baseRng.int(5, 7);
    const walkway2 = p.base === "ramp" ? baseRng.range(0.9, 1.15) : steps * rise;
    const width = baseRng.range(7.6, 8.4);
    const zBack = -baseRng.range(1.05, 1.3);
    const zFront = baseRng.range(1.8, 2.5);
    const depth = zFront - zBack;
    const zMid = (zFront + zBack) / 2;
    const ruin = p.base === "ruin";
    stoneParts.push(buildBlock([width, walkway2 - 0.08, depth], [0, (walkway2 - 0.08) / 2, zMid]));
    const cols = Math.round(width / 1.05), rows = Math.max(2, Math.round(depth / 1.05));
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const w = width / cols, d = depth / rows;
        const x = -width / 2 + (i + 0.5) * w, z = zBack + (j + 0.5) * d;
        if (ruin && Math.abs(x) > R_APERTURE && baseRng.chance(0.18)) continue;
        const tilt = ruin && Math.abs(x) > 1.2 ? [baseRng.range(-0.05, 0.05), 0, baseRng.range(-0.05, 0.05)] : [0, 0, 0];
        stoneParts.push(buildBlock([w - 0.06, 0.1, d - 0.06], [x, walkway2 - 0.05, z], tilt));
      }
    }
    const stairWidth = baseRng.range(3.6, 4.4);
    const tread = baseRng.range(0.36, 0.44);
    let reach = zFront;
    {
      if (p.base === "ramp") {
        const length = walkway2 / baseRng.range(0.22, 0.27);
        const slope = Math.atan2(walkway2, length);
        const hyp = Math.hypot(length, walkway2);
        const mid = zFront + length / 2;
        stoneParts.push(buildBlock([stairWidth, 0.24, hyp], [0, walkway2 / 2 - 0.1, mid], [slope, 0, 0]));
        for (const sx of [-1, 1]) stoneParts.push(buildBlock([0.28, 0.42, hyp], [sx * (stairWidth / 2 + 0.14), walkway2 / 2 + 0.05, mid], [slope, 0, 0]));
        reach = Math.max(reach, zFront + length);
      } else {
        for (let s = 0; s < steps; s++) {
          const h = walkway2 - s * rise;
          if (ruin && s > 0 && baseRng.chance(0.25)) continue;
          const z = zFront + tread * (s + 0.5);
          const tilt = ruin ? [baseRng.range(-0.04, 0.04), baseRng.range(-0.04, 0.04), baseRng.range(-0.04, 0.04)] : [0, 0, 0];
          stoneParts.push(buildBlock([stairWidth + s * 0.12, h, tread + 0.02], [0, h / 2, z], tilt));
        }
        if (!ruin) {
          for (const sx of [-1, 1]) {
            const l = tread * steps;
            stoneParts.push(buildBlock([0.3, walkway2, l], [sx * (stairWidth / 2 + steps * 0.06 + 0.15), walkway2 / 2, zFront + l / 2], [0, 0, 0], { taper: 0 }));
          }
        }
        reach = Math.max(reach, zFront + tread * steps);
      }
    }
    if (baseRng.chance(0.65) && !ruin) {
      const bh = baseRng.range(0.6, 1);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) stoneParts.push(buildBlock([0.5, bh, 0.5], [sx * (width / 2 - 0.35), walkway2 + bh / 2, sz > 0 ? zFront - 0.35 : zBack + 0.35], [0, 0, 0], { taper: 0.3 }));
    }
    const buttress = baseRng.range(0.7, 1.1);
    for (const sx of [-1, 1]) {
      stoneParts.push(buildBlock([0.75, buttress, OUTER[2] * 2 + 0.5], [sx * (OUTER[1] + 0.05), walkway2 + buttress / 2 - 0.05, 0], [0, 0, 0], { taper: 0.25 }));
    }
    if (ruin) {
      const rubble = baseRng.int(6, 10);
      for (let i = 0; i < rubble; i++) {
        const a = baseRng.range(0, TAU2);
        const d = baseRng.range(4.4, 5.8);
        const s = baseRng.range(0.25, 0.6);
        stoneParts.push(buildBlock([s * baseRng.range(1, 1.8), s, s * baseRng.range(0.8, 1.4)], [Math.cos(a) * d * 0.9, s * 0.42, zMid + Math.sin(a) * d * 0.8], [baseRng.range(-0.25, 0.25), baseRng.range(0, TAU2), baseRng.range(-0.25, 0.25)]));
      }
    }
    return walkway2;
  }
  const center = new THREE23.Vector3(0, walkway - 0.04 + R_APERTURE, 0);
  const ringParts = [];
  const [ro1, ro2, dO] = OUTER;
  const c = 0.1;
  ringParts.push(
    buildLathe([[ro1, -dO], [ro2 - c, -dO], [ro2, -dO + c], [ro2, dO - c], [ro2 - c, dO], [ro1, dO]], { segments: 48, axis: "z" }),
    buildLathe([[LIP[0], -LIP[2]], [LIP[1], -LIP[2]], [LIP[1], LIP[2]], [LIP[0], LIP[2]]], { segments: 48, axis: "z" })
  );
  const shoeWide = lockRng.range(0.5, 0.6), shoeNarrow = lockRng.range(0.26, 0.34);
  const jawLean = lockRng.range(0.12, 0.28);
  const crystalLength = lockRng.range(0.56, 0.66);
  for (let i = 0; i < p.locks; i++) {
    const a = lockAngle(i, p.locks);
    const radial = [Math.cos(a), Math.sin(a)];
    const at = (r, t, z) => [radial[0] * r - radial[1] * t, radial[1] * r + radial[0] * t, z];
    for (const face of [1, -1]) {
      const z = face * (dO + 0.05);
      ringParts.push(buildBlock([ro2 - ro1 - 0.06, (shoeWide + shoeNarrow) / 2, 0.12], at((ro1 + ro2) / 2, 0, z), [0, 0, a]));
      for (const side of [-1, 1]) {
        ringParts.push(buildBlock([0.42, 0.09, 0.2], at(ro1 + 0.16, side * (shoeNarrow / 2 + 0.07), face * (dO + 0.1)), [0, 0, a + side * jawLean]));
      }
    }
  }
  for (const geometry of ringParts) geometry.translate(center.x, center.y, center.z);
  stoneParts.push(...ringParts);
  const stoneMaterial2 = createToonMaterial({
    ramp: stone.ramp,
    ink: stone.ink,
    steps: [0.34, 0.56, 0.8],
    pattern: "speckle",
    patternParams: [16, 0.05, 0.2, 1],
    seed: baseRng.int(0, 96),
    crease: true,
    id: 10
  });
  const frame = new THREE23.Mesh(mergeGeometries(stoneParts), stoneMaterial2);
  frame.name = "frame";
  frame.castShadow = true;
  frame.receiveShadow = true;
  group.add(frame);
  const G = seq.glyphs;
  const [ri1, ri2, dI] = INNER;
  const innerParts = [buildLathe([[ri1, -dI], [ri2, -dI], [ri2, dI], [ri1, dI]], { segments: 48, axis: "z" })];
  for (let j = 0; j < G; j++) {
    const a = glyphAngle(j + 0.5, G);
    const rm = (ri1 + ri2) / 2;
    innerParts.push(buildBlock([ri2 - ri1, 0.06, dI * 2 + 0.04], [Math.cos(a) * rm, Math.sin(a) * rm, 0], [0, 0, a]));
  }
  const innerRing = new THREE23.Mesh(
    mergeGeometries(innerParts),
    createToonMaterial({
      // Un cran plus sombre que l'anneau extérieur : la bande qui tourne se détache.
      ramp: [stone.ink, stone.ramp[0], stone.ramp[1], stone.ramp[2]],
      ink: stone.ink,
      steps: [0.3, 0.52, 0.78],
      pattern: "speckle",
      patternParams: [16, 0.04, 0.2, 1],
      seed: baseRng.int(0, 96),
      crease: true,
      id: 11
    })
  );
  innerRing.name = "inner-ring";
  innerRing.position.copy(center);
  innerRing.castShadow = true;
  innerRing.receiveShadow = true;
  group.add(innerRing);
  const positions = [];
  const normalsOf = [];
  const index = [];
  const pushQuad = (corners, z) => {
    const first = positions.length / 3;
    for (const [x, y] of corners) positions.push(x, y, z), normalsOf.push(0, 0, Math.sign(z));
    if (z > 0) index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    else index.push(first, first + 2, first + 1, first, first + 3, first + 2);
  };
  const glyphRanges = [];
  const STROKE = 0.07;
  const gridU = [-0.1, 0, 0.1];
  const gridV = [-0.14, -0.05, 0.05, 0.14];
  for (let j = 0; j < G; j++) {
    const start = positions.length / 3;
    const a = glyphAngle(j, G);
    const rm = (ri1 + ri2) / 2;
    const rad = [Math.cos(a), Math.sin(a)];
    const tan = [-Math.sin(a), Math.cos(a)];
    const toRing = (u, v) => [rad[0] * (rm + v) + tan[0] * u, rad[1] * (rm + v) + tan[1] * u];
    const strokes = [];
    let pu = glyphRng.int(0, 2), pv = glyphRng.int(0, 3);
    const count = glyphRng.int(3, 5);
    for (let s = 0; s < count; s++) {
      if (s > 0 && glyphRng.chance(0.25)) pu = glyphRng.int(0, 2), pv = glyphRng.int(0, 3);
      let nu, nv, tries = 0;
      do {
        nu = THREE23.MathUtils.clamp(pu + glyphRng.int(-1, 1), 0, 2);
        nv = THREE23.MathUtils.clamp(pv + glyphRng.int(-1, 1) * (glyphRng.chance(0.4) ? 2 : 1), 0, 3);
      } while (nu === pu && nv === pv && ++tries < 8);
      if (nu !== pu || nv !== pv) strokes.push([gridU[pu], gridV[pv], gridU[nu], gridV[nv]]);
      pu = nu;
      pv = nv;
    }
    if (glyphRng.chance(0.35)) strokes.push([gridU[glyphRng.int(0, 2)], 0.19, null, null]);
    for (const [u1, v1, u2, v2] of strokes) {
      let corners;
      if (u2 === null) {
        const h = STROKE / 2;
        corners = [[u1 - h, v1 - h], [u1 + h, v1 - h], [u1 + h, v1 + h], [u1 - h, v1 + h]];
      } else {
        const du = u2 - u1, dv = v2 - v1, len = Math.hypot(du, dv);
        const ou = -dv / len * (STROKE / 2), ov = du / len * (STROKE / 2);
        const eu = du / len * (STROKE / 2), ev = dv / len * (STROKE / 2);
        corners = [[u1 - eu + ou, v1 - ev + ov], [u1 - eu - ou, v1 - ev - ov], [u2 + eu - ou, v2 + ev - ov], [u2 + eu + ou, v2 + ev + ov]];
      }
      const ring2 = corners.map(([u, v]) => toRing(u, v));
      const area = ring2.reduce((s, [x, y], k) => s + x * ring2[(k + 1) % 4][1] - ring2[(k + 1) % 4][0] * y, 0);
      if (area < 0) ring2.reverse();
      for (const z of [GLYPH_DEPTH, -GLYPH_DEPTH]) pushQuad(ring2, z);
    }
    glyphRanges.push([start, positions.length / 3]);
  }
  const glyphGeometry = new THREE23.BufferGeometry();
  glyphGeometry.setAttribute("position", new THREE23.BufferAttribute(new Float32Array(positions), 3));
  glyphGeometry.setAttribute("normal", new THREE23.BufferAttribute(new Float32Array(normalsOf), 3));
  glyphGeometry.setIndex(index);
  let vertex = positions.length / 3;
  const gemGeometries = [];
  const crystals = [];
  for (let i = 0; i < p.locks; i++) {
    const a = lockAngle(i, p.locks);
    const dir = new THREE23.Vector3(Math.cos(a), Math.sin(a), 0);
    const first = vertex;
    const pieces = [];
    for (const face of [1, -1]) {
      const position = dir.clone().multiplyScalar(ro1 + 0.06).setZ(face * (dO + 0.17));
      pieces.push(buildGem({ length: crystalLength, radius: 0.13, sides: 4, waist: 0.62, position, direction: dir.clone().negate(), spin: Math.PI / 4 }));
    }
    for (const piece of pieces) vertex += piece.attributes.position.count;
    crystals.push({ first, last: vertex, dir, facets: pieces.flatMap((g) => g.userData.facet) });
    gemGeometries.push(...pieces);
  }
  const probeGeometry = buildGem({ length: 0.5, radius: 0.2, sides: 6, waist: 0.5 });
  const probeRange = [vertex, vertex + probeGeometry.attributes.position.count];
  const probeFacets = probeGeometry.userData.facet;
  vertex = probeRange[1];
  const RINGS = 13, SEG = 44;
  const discFirst = vertex;
  const disc = buildDisc(RINGS, SEG);
  const energyGeometry = mergeGeometries([glyphGeometry, ...gemGeometries, probeGeometry, disc]);
  const shadeArray = new Float32Array(energyGeometry.attributes.position.count);
  energyGeometry.setAttribute("aShade", new THREE23.BufferAttribute(shadeArray, 1));
  energyGeometry.boundingSphere = new THREE23.Sphere(new THREE23.Vector3(0, 0, 0), 7);
  const basePositions = Float32Array.from(energyGeometry.attributes.position.array);
  const energy = new THREE23.Mesh(
    energyGeometry,
    createToonMaterial({ ramp, steps: ENERGY_STEPS, unlit: true, shade: true, emissive: ENERGY_EMISSIVE, glow: false, side: THREE23.DoubleSide, id: 12 })
  );
  energy.name = "energy";
  energy.position.copy(center);
  group.add(energy);
  const ripples = [];
  const RIPPLE_LIFE = 1.6;
  let now = 0;
  function touch(x, y, direction = 1) {
    if (ripples.some((r) => now - r.born < 0.25 && Math.hypot(r.x - x, r.y - y) < 0.4)) return;
    ripples.push({ x, y, dir: Math.sign(direction) || 1, born: now });
    if (ripples.length > 6) ripples.shift();
  }
  const pos = energyGeometry.attributes.position;
  const pa = pos.array;
  const lockedGlyph = new Map(seq.address.map((g, i) => [g, i]));
  let glowLevel = 0;
  let horizonOpen = false;
  let probeZ = null;
  let command = null;
  function stateAt(time) {
    if (!command) return portalStateAt(seq, time, p.state);
    if (time < command.start) return portalStateAt(seq, 0, "dormant");
    if (time >= command.end) return portalStateAt(seq, seq.open + time - command.end, "open");
    const burst = command.end - (seq.open - seq.burst);
    const t = time < burst ? seq.burst * (time - command.start) / (burst - command.start) : seq.burst + time - burst;
    return portalStateAt(seq, t);
  }
  function update(time) {
    const s = stateAt(time);
    now = time;
    innerRing.rotation.z = s.ring;
    const cos = Math.cos(s.ring), sin = Math.sin(s.ring);
    for (let j = 0; j < G; j++) {
      const lock = lockedGlyph.get(j);
      const lit5 = lock === void 0 ? 0 : s.locked[lock];
      const shade = lit5 >= 1 ? 0.92 : lit5 > 0 ? 1 : 0.1;
      for (let v2 = glyphRanges[j][0]; v2 < glyphRanges[j][1]; v2++) {
        const x = basePositions[v2 * 3], y = basePositions[v2 * 3 + 1];
        pa[v2 * 3] = x * cos - y * sin;
        pa[v2 * 3 + 1] = x * sin + y * cos;
        shadeArray[v2] = shade;
      }
    }
    const open = s.horizon === "open" || s.horizon === "burst";
    for (let i = 0; i < p.locks; i++) {
      const cr = crystals[i];
      const k = s.locked[i];
      const push = -0.14 * smooth2(k);
      const flash = k > 0 && k < 1;
      for (let v2 = cr.first; v2 < cr.last; v2++) {
        pa[v2 * 3] = basePositions[v2 * 3] + cr.dir.x * push;
        pa[v2 * 3 + 1] = basePositions[v2 * 3 + 1] + cr.dir.y * push;
        const facet = cr.facets[v2 - cr.first] % 2;
        shadeArray[v2] = flash ? 1 : k >= 1 ? (open ? 0.8 : 0.72) + facet * 0.14 : 0.26 + facet * 0.14;
      }
    }
    let radius = 0, surge = 0, boost = 0;
    if (s.horizon === "burst") {
      radius = smooth2(Math.min(1, s.k / 0.12));
      surge = s.k < 0.3 ? Math.sin(s.k / 0.3 * Math.PI / 2) : 1 - smooth2(Math.min(1, (s.k - 0.3) / 0.55));
      boost = 0.3 * (1 - s.k);
    } else if (s.horizon === "open") {
      radius = 1;
    } else if (s.horizon === "closing") {
      radius = 1 - smooth2(s.k);
      boost = 0.35 * s.k;
    }
    horizonOpen = radius > 0.9 && s.horizon !== "burst";
    if (!horizonOpen) ripples.length = 0;
    let probe2 = null;
    if (p.probe === "on" && horizonOpen) {
      const k = s.horizon === "open" && p.state === "cycle" ? s.k : s.t / 9 % 1;
      const leg = (from, to) => k >= from && k < to ? (k - from) / (to - from) : null;
      const go = leg(0.12, 0.36), back = leg(0.6, 0.84);
      const u = go ?? back;
      if (u !== null) {
        const z = go !== null ? 4.5 - 6 * u : -1.5 + 6 * u;
        probe2 = { x: Math.sin(u * 5) * 0.3, y: -R_APERTURE + 1.25 + Math.sin(u * TAU2) * 0.15, z };
      }
    }
    if (probe2) {
      if (probeZ !== null && Math.sign(probeZ) !== Math.sign(probe2.z)) touch(probe2.x, probe2.y, probe2.z - probeZ);
      probeZ = probe2.z;
    } else probeZ = null;
    for (let v2 = probeRange[0]; v2 < probeRange[1]; v2++) {
      const f = probeFacets[v2 - probeRange[0]];
      if (!probe2 || probe2.z < -0.3) {
        pa[v2 * 3] = pa[v2 * 3 + 1] = pa[v2 * 3 + 2] = 0;
        continue;
      }
      const bx = basePositions[v2 * 3], by = basePositions[v2 * 3 + 1], bz = basePositions[v2 * 3 + 2];
      const spin = time * 2.5;
      pa[v2 * 3] = probe2.x + bx * Math.cos(spin) + bz * Math.sin(spin);
      pa[v2 * 3 + 1] = probe2.y + by;
      pa[v2 * 3 + 2] = probe2.z - bx * Math.sin(spin) + bz * Math.cos(spin);
      shadeArray[v2] = 0.62 + f % 3 * 0.14;
    }
    for (let r = ripples.length - 1; r >= 0; r--) if (time - ripples[r].born > RIPPLE_LIFE) ripples.splice(r, 1);
    const t = s.t;
    let v = discFirst;
    for (let ring2 = 0; ring2 <= RINGS; ring2++) {
      const r = ring2 / RINGS;
      const count = ring2 === 0 ? 1 : SEG;
      for (let k = 0; k < count; k++) {
        const a = k / SEG * TAU2 + ring2 % 2 * (Math.PI / SEG);
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        const n1 = noise(x * 3.1 + t * 0.3 + 5, y * 3.1 - t * 0.2, t * 0.4);
        const n2 = noise(x * 6.5 - t * 0.45, y * 6.5 + t * 0.3 + 9, 20 + t * 0.7);
        const ridge = Math.pow(1 - Math.abs(n1 * 2 - 1), 5);
        const sparkle = Math.max(0, n2 - 0.7) * 2.4;
        let shade = 0.26 + 0.24 * (1 - r) ** 2 + 0.4 * ridge + sparkle - 0.1 * r ** 6;
        shade += 0.06 * Math.sin(r * 14 - t * 2.6);
        let z = 0.04 * Math.sin(r * 9 - t * 3) * (1 - r);
        const px = x * R_APERTURE, py = y * R_APERTURE;
        for (const rp of ripples) {
          const age = time - rp.born;
          const d = Math.hypot(px - rp.x, py - rp.y);
          const fade = 1 - age / RIPPLE_LIFE;
          const front = 0.25 + age * 2.2;
          const crest = Math.exp(-(((d - front) / 0.2) ** 2)) * fade;
          const trough = Math.exp(-(((d - front + 0.38) / 0.16) ** 2)) * fade;
          const crest2 = Math.exp(-(((d - front + 0.8) / 0.16) ** 2)) * fade * 0.7;
          const flash = Math.exp(-((d / 0.5) ** 2)) * Math.max(0, 1 - age / 0.35);
          const hollow = Math.exp(-((d / 0.4) ** 2)) * Math.max(0, Math.min(1, (age - 0.2) * 4)) * fade;
          shade += 0.9 * crest - 0.55 * trough + 0.6 * crest2 + 1.2 * flash - 0.5 * hollow;
          z += rp.dir * (0.5 * flash + 0.25 * hollow + 0.15 * (crest - trough));
        }
        const bulge = surge * 3.1 * Math.pow(Math.max(0, 1 - r * r), 0.7) * (0.8 + 0.4 * n2);
        const R3 = R_APERTURE * radius * (1 + surge * 0.04);
        pa[v * 3] = x * R3;
        pa[v * 3 + 1] = y * R3;
        pa[v * 3 + 2] = radius > 0 ? bulge + z * (1 - r * r * 0.6) : 0;
        shadeArray[v] = shade + boost;
        v++;
      }
    }
    pos.needsUpdate = true;
    energyGeometry.attributes.aShade.needsUpdate = true;
    glowLevel = Math.max(radius, s.locked.some((l) => l >= 1) ? 0.35 : 0);
  }
  const previous = /* @__PURE__ */ new WeakMap();
  const local = new THREE23.Vector3();
  const inverse = new THREE23.Matrix4();
  function watchScene() {
    let root = group;
    while (root.parent) root = root.parent;
    if (root === group) return;
    inverse.copy(energy.matrixWorld).invert();
    const visit = (object) => {
      if (object === group) return;
      if (!object.isBone && !object.isInstancedMesh && !object.isLight && !object.isCamera && object !== root) {
        local.setFromMatrixPosition(object.matrixWorld).applyMatrix4(inverse);
        const before = previous.get(object);
        if (before !== void 0 && horizonOpen && Math.sign(before.z) !== Math.sign(local.z) && Math.abs(local.z - before.z) < 3) {
          if (Math.hypot(local.x, local.y) < R_APERTURE - 0.1) touch(local.x, local.y, local.z - before.z);
        }
        if (before) before.copy(local);
        else previous.set(object, local.clone());
      }
      for (const child of object.children) visit(child);
    };
    visit(root);
  }
  const light = createGlowLight();
  energy.material.addEventListener("dispose", () => light.release());
  const lightColor = rgb(ramp[3]);
  const lightPosition = new THREE23.Vector3();
  const lightOffset = new THREE23.Vector3(0, 0, 0.8);
  let lastTime = -1;
  const baseUpdate = group.updateMatrixWorld.bind(group);
  group.updateMatrixWorld = (force) => {
    const time = sharedUniforms.uTime.value;
    const changed = time !== lastTime;
    if (changed) {
      lastTime = time;
      update(time);
    }
    baseUpdate(force);
    if (changed && horizonOpen && mount.walkway === void 0) watchScene();
    if (glowLevel > 0) light.set(energy.localToWorld(lightPosition.copy(lightOffset)), lightColor, 8 * glowLevel, 1.4);
    else light.set(lightPosition.set(0, -999, 0), lightColor, 0, 0);
  };
  update(0);
  lastTime = 0;
  group.userData.open = (start = sharedUniforms.uTime.value, duration = seq.open) => {
    command = { start, end: start + Math.max(duration, seq.open - seq.burst) };
    lastTime = -1;
  };
  group.userData.walkway = walkway;
  group.userData.touch = (x, y, direction) => touch(x, y - center.y, direction);
  group.userData.asset = { id: meta52.id, params: p, address: seq.address, glyphs: G, duration: seq.duration, walkway };
  return group;
}
var smooth2 = (k) => k * k * (3 - 2 * k);
function buildDisc(rings, segments) {
  const count = 1 + rings * segments;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) normals[i * 3 + 2] = 1;
  const index = [];
  for (let k = 0; k < segments; k++) index.push(0, 1 + k, 1 + (k + 1) % segments);
  for (let ring2 = 1; ring2 < rings; ring2++) {
    const a = 1 + (ring2 - 1) * segments, b = 1 + ring2 * segments;
    for (let k = 0; k < segments; k++) {
      const k1 = (k + 1) % segments;
      if (ring2 % 2 === 1) index.push(a + k, b + k, a + k1, a + k1, b + k, b + k1);
      else index.push(a + k, b + k, b + k1, a + k, b + k1, a + k1);
    }
  }
  const geometry = new THREE23.BufferGeometry();
  geometry.setAttribute("position", new THREE23.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE23.BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
}

// src/assets/props/artifacts/alignment-circle.js
var alignment_circle_exports = {};
__export(alignment_circle_exports, {
  create: () => create53,
  dispose: () => disposeObject,
  meta: () => meta53,
  setWind: () => setWind,
  tick: () => tick
});
var meta53 = studyMeta(
  "props/artifacts/alignment-circle",
  "Cercle d\u2019alignement",
  "Alignment circle",
  2.06,
  0.18,
  "Carte c\xE9leste d\u2019alb\xE2tre et six rayons lumineux autour d\u2019un cabochon cyan.",
  { align: "Alignement", sleep: "Veille" },
  "state",
  ["glow"]
);
function create53(given = {}) {
  const { p, group, rng, box: box3, complete, radial, drum: drum2, hoop, gem } = workshop(meta53, given);
  drum2("ivory", 2, 0.15, 0, 0.1, 255, 30);
  for (const r of [0.54, 1.21, 1.86]) hoop("ivory", r, 0.035, 0.011, 0.155, -0.41, 255, 24);
  radial(6, (a, x, z, i) => box3("cyan", [0.05, 0.018, 1.96], [x, 0.16, z], 0, i, [0, a, 0]));
  radial(29, (a, x, z) => {
    const r = rng.range(0.24, 1.87);
    gem("ivory", r * x, 0.154, r * z, 0.041, -0.44, 255, 0.028);
  });
  gem("cyan", 0, 0.159, 0, 0.15, 0, 255, 0.069);
  let start = p.state === "sleep" ? Infinity : 0;
  group.userData.align = (t) => {
    start = t;
  };
  return complete(6, (ms, t) => {
    for (let i = 0; i < 6; i++) ms[i].makeTranslation(0, t - start > i * 0.5 ? 0 : -0.07, 0);
  });
}

// src/assets/props/artifacts/resonant-hammer.js
var resonant_hammer_exports = {};
__export(resonant_hammer_exports, {
  create: () => create54,
  dispose: () => disposeObject,
  meta: () => meta54,
  setWind: () => setWind,
  tick: () => tick
});
var meta54 = studyMeta(
  "props/artifacts/resonant-hammer",
  "Marteau R\xE9sonant",
  "Resonant hammer",
  0.19,
  0.55,
  "Fer m\xE9t\xE9oritique quadrill\xE9, manche en os, bagues de jade et pommeau de cristal.",
  { rest: "Repos", impact: "R\xE9sonance" },
  "state",
  []
);
function create54(given = {}) {
  const { p, rng, box: box3, complete, rod, drum: drum2, gem, sides } = workshop(meta54, given);
  box3("silver", [0.18, 0.14, 0.12], [0, 0.48, 0], -0.38);
  box3("silver", [0.018, 0.14, 0.12], [-0.09, 0.48, 0], 0.26);
  gem("silver", 0.116, 0.48, 0, 0.066, -0.15);
  for (let i = 0; i < 3; i++) {
    drum2("silver", 0.026, 0.119, 0.055 + i * 0.12, 0.47, 255, 8);
    drum2("jade", 0.034, 0.026, 0.047 + i * 0.12, 0.15, 255, 8);
    box3(p.state === "impact" ? "cyan" : "jade", [0.014, 0.145, 0.125], [(i - 1) * 0.056, 0.48, 0]);
    for (const s of sides)
      rod("silver", [(i - 1) * 0.05 - 0.025, 0.43, s * 0.062], [(i - 1) * 0.05 + 0.025, 0.53, s * 0.062], 5e-3, 0.34);
  }
  gem("cyan", 0, 0.04, 0, 0.039);
  const x = rng.range(0.06, 0.14), z = rng.range(0.01, 0.08);
  rod("silver", [0, 0.064, 0], [x, 6e-3, z], 8e-3, -0.25);
  rod("silver", [x, 6e-3, z], [0.025, 0.15, 0.02], 8e-3, -0.25);
  return complete();
}

// src/assets/props/artifacts/coordinate-stele.js
var coordinate_stele_exports = {};
__export(coordinate_stele_exports, {
  create: () => create55,
  dispose: () => disposeObject,
  meta: () => meta55,
  setWind: () => setWind,
  tick: () => tick
});
var meta55 = studyMeta(
  "props/artifacts/coordinate-stele",
  "St\xE8le de coordonn\xE9es",
  "Coordinate stele",
  0.45,
  1.61,
  "Alb\xE2tre et cylindre \xE0 huit signes stellaires, index de lecture lumineux.",
  { align: "Alignement", sleep: "Veille" },
  "state",
  ["rotation"]
);
function create55(given = {}) {
  const { p, group, rng, box: box3, complete, radial, drum: drum2, gem, tau } = workshop(meta55, given);
  box3("ivory", [0.5, 1.6, 0.41], [0, 0.8, -0.04], 0.12);
  drum2("ivory", 0.156, 0.8, 0.58, -0.38, 0, 8);
  radial(8, (a, x, z, i) => {
    for (let j = 0; j < 3; j++)
      gem("ivory", x * 0.16, 0.79 + j * 0.15 + rng.range(-0.055, 0.055), z * 0.16, 0.036, 0.36, 0);
  });
  gem("amber", 0, 1.46, 0.181, 0.074, 0, 1);
  let start = p.state === "sleep" ? Infinity : 0;
  group.userData.align = (t) => {
    start = t;
  };
  return complete(2, ([m, light], t) => {
    const a = Math.min(1, Math.max(0, t - start)) * (8 + p.seed % 8) * tau / 8;
    m.makeRotationY(a).setPosition(0, 0, 0.184);
    light.makeTranslation(0, 0, t >= start + 1 ? 0 : -0.14);
  });
}

// src/assets/props/decor/heavy-curtain.js
var heavy_curtain_exports = {};
__export(heavy_curtain_exports, {
  create: () => create56,
  dispose: () => disposeObject,
  meta: () => meta56,
  setWind: () => setWind,
  tick: () => tick
});
var meta56 = studyMeta(
  "props/decor/heavy-curtain",
  "Rideau de p\xE9nombre",
  "Heavy curtain",
  1.23,
  2.85,
  "Plis de cuir noir, ourlet lest\xE9 et anneaux coulissant sur une tringle.",
  { open: "Tir\xE9", closed: "Ferm\xE9" },
  "model",
  []
);
function create56(given = {}) {
  const { p, rng, box: box3, complete, hoop, sides, brass: brass2 } = workshop(meta56, given);
  box3(brass2, [2.42, 0.045, 0.045], [0, 2.78, 0], 0.25);
  for (const s of sides)
    for (let i = 0; i < 10; i++) {
      const x = s * (p.model === "open" ? 0.77 + i * 0.044 : 0.06 + i * 0.116), h = rng.range(2.61, 2.68);
      box3(
        "stone",
        [p.model === "open" ? 0.055 : 0.124, h, 0.08],
        [x, 2.7 - h / 2, i % 2 * 0.055],
        i % 2 ? -0.25 : -0.54
      );
      box3(brass2, [0.052, 0.07, 0.095], [x, 2.72 - h, i % 2 * 0.055]);
      hoop(brass2, 0.058, 0.018, 0.024, 2.745, 0.15, 255, 8, Math.PI / 2, x);
    }
  return complete();
}

// src/assets/props/decor/chalk-board.js
var chalk_board_exports = {};
__export(chalk_board_exports, {
  create: () => create57,
  dispose: () => disposeObject,
  meta: () => meta57,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE24 from "three";
var params23 = {
  seed: seedParam("Modifie les notes, le trac\xE9 et le chiffon."),
  model: choiceParam(
    "Forme",
    { diagram: "Sch\xE9ma", formula: "Formules", clean: "Effac\xE9" },
    "Ardoise \xE0 cadre de ch\xEAne noirci, calculs et croquis \xE0 la craie, chiffon sur le rebord. ETU-13."
  )
};
var meta57 = {
  id: "props/decor/chalk-board",
  name: "Tableau de notes",
  nameEn: "Chalkboard",
  category: "props",
  subcategory: "decor",
  version: 1,
  added: "2026-12-12",
  description: "Ardoise \xE0 cadre de ch\xEAne noirci, calculs et croquis \xE0 la craie, chiffon sur le rebord. ETU-13.",
  tags: [
    "ardoise",
    "tableau",
    "craie",
    "formules",
    "sch\xE9ma",
    "chalkboard",
    "slate",
    "chalk",
    "complexe",
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.83, height: 1 },
  animated: [],
  params: params23,
  variants: variantsOf("model", params23.model)
};
function create57(given = {}) {
  const p = resolveParams(params23, given), rng = createRng(p.seed), group = new THREE24.Group();
  group.userData.asset = { id: meta57.id, params: p };
  const frame = [], chalk = [];
  for (const s of [-1, 1]) {
    frame.push(buildBlock([0.07, 1, 0.065], [s * 0.765, 0.5, 0]), buildBlock([1.46, 0.07, 0.065], [0, 0.5 + s * 0.465, 0]));
  }
  frame.push(buildBlock([1.58, 0.038, 0.15], [0, 0.045, 0.065]));
  const x = rng.range(-0.62, 0.45);
  chalk.push(
    withTone(buildBlock([0.19, 0.075, 0.09], [x, 0.102, 0.084], [0, rng.range(-0.18, 0.18), 0]), -0.38),
    buildBlock([0.105, 0.034, 0.036], [x + 0.18, 0.081, 0.09])
  );
  const line = (a, b, c, d) => chalk.push(withTone(beam([a, b, 0.027], [c, d, 0.027], 0.042, 0.012), rng.range(-0.09, 0.18)));
  if (p.model === "diagram") {
    const cx = rng.range(-0.38, -0.22);
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      line(
        cx + 0.31 * Math.cos(angle),
        0.5 + 0.31 * Math.sin(angle),
        cx + 0.31 * Math.cos(angle + Math.PI / 4),
        0.5 + 0.31 * Math.sin(angle + Math.PI / 4)
      );
    }
    line(cx - 0.35, 0.5, cx + 0.35, 0.5);
    line(cx, 0.15, cx, 0.85);
    line(cx, 0.5, cx + 0.22, 0.72);
  }
  if (p.model !== "clean")
    for (let row = 0; row < 4; row++) {
      const y = 0.23 + row * 0.18;
      for (let a = p.model === "diagram" ? 0.14 : -0.66; a < 0.57; a += 0.16) {
        if (rng.chance(0.17)) continue;
        const u = rng.int(0, 3);
        line(a, y, a + 0.097, y + (u === 1 ? 0.085 : 0));
        if (u === 0) line(a, y + 0.06, a + 0.097, y + 0.06);
        if (u === 2) line(a + 0.048, y - 0.05, a + 0.048, y + 0.05);
      }
    }
  const slate = withTone(buildBlock([1.47, 0.87, 0.045], [0, 0.5, 0]), -0.26);
  for (const [g, m] of [
    [slate, stoneMaterial(STONES.slate, { seed: p.seed })],
    [mergeToned(frame), metalMaterial(WOODS.blackenedOak)],
    [
      mergeToned(chalk),
      createToonMaterial({
        ramp: ["#948977", "#cec4ac", "#f3efd5", "#fffae5"],
        steps: [0.22, 0.45, 0.7],
        tone: true,
        outline: false,
        id: 31
      })
    ]
  ]) {
    const mesh = new THREE24.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

// src/assets/props/decor/honor-rack.js
var honor_rack_exports = {};
__export(honor_rack_exports, {
  create: () => create58,
  dispose: () => disposeObject,
  meta: () => meta58,
  setWind: () => setWind,
  tick: () => tick
});
var meta58 = studyMeta(
  "props/decor/honor-rack",
  "Support d\u2019honneur",
  "Honor rack",
  0.27,
  0.6,
  "Plaque d\u2019inventaire \xE0 quatre entailles et deux crochets de bronze.",
  { stone: "Pierre", wood: "Noyer" },
  "model",
  []
);
function create58(given = {}) {
  const { p, rng, box: box3, complete, sides, brass: brass2 } = workshop(meta58, given);
  box3(p.model, [0.4, 0.6, 0.07], [0, 0.3, 0]);
  for (const s of sides) {
    box3(brass2, [0.04, 0.045, 0.15], [s * 0.105, 0.43, 0.075]);
    box3(brass2, [0.04, 0.08, 0.04], [s * 0.105, 0.46, 0.14], 0.25);
  }
  box3(brass2, [0.26, 0.105, 0.03], [0, 0.09, 0.05], 0.22);
  for (let i = 0; i < 4; i++)
    box3(p.model, [0.015, rng.range(0.04, 0.08), 0.012], [(i - 1.5) * 0.045, 0.09, 0.068], -0.5);
  return complete();
}

// src/worlds/ancient-complex-wings.js
import * as THREE33 from "three";

// src/worlds/kit/interior.js
import * as THREE25 from "three";
var _matrix = new THREE25.Matrix4();
var _q = new THREE25.Quaternion();
var _s = new THREE25.Vector3(1, 1, 1);
var _p = new THREE25.Vector3();
var _up = new THREE25.Vector3(0, 1, 0);
var IDENTITY = new THREE25.Matrix4();
var InteriorKit = class {
  constructor() {
    this.group = new THREE25.Group();
    this.group.name = "interior";
    this.models = /* @__PURE__ */ new Map();
    this.meshes = [];
  }
  /**
   * Déclare un modèle (créé une seule fois).
   * @param {string} key nom du modèle dans le monde
   * @param {{create: (params: object) => THREE.Group}} asset module de l'asset
   * @param {object} params réglages de l'asset
   * @param {object} [options]
   * @param {{rule: "wall"|"view", height: number}|null} [options.cut] vue en coupe
   * @param {boolean} [options.castShadow] faux : la copie ne projette pas d'ombre (dalles) ; par défaut, ce qui se
   *   cache avec la coupe (accroché aux murs, lampes) n'en projette pas : elle ne se verrait pas sur le mur
   * @param {{mesh: string, uniform: {value: THREE.Vector4}, off: string}|null} [options.reveal] lueurs qui
   *   s'allument en vague (`enableReveal`) : le maillage du modèle qui porte ce nom
   * @returns {THREE.Group} le modèle (pour lire ses `userData`)
   */
  model(key, asset, params66, { cut: cut2 = null, castShadow = !(cut2 && cut2.height < 0), reveal = null } = {}) {
    if (this.models.has(key)) return this.models.get(key).prototype;
    const prototype = asset.create(params66);
    this.models.set(key, { prototype, matrices: [], cut: cut2, castShadow, reveal, meshes: [] });
    return prototype;
  }
  /** Pose une copie du modèle `key` en (x, y, z), tournée de `rotY` (radians). Rend son numéro (`setVisible`). */
  place(key, x, z, rotY = 0, y = 0) {
    const model = this.models.get(key);
    if (!model) throw new Error(`mod\xE8le non d\xE9clar\xE9 : ${key}`);
    _q.setFromAxisAngle(_up, rotY);
    _matrix.compose(_p.set(x, y, z), _q, _s);
    model.matrices.push(..._matrix.elements);
    return model.matrices.length / 16 - 1;
  }
  /**
   * Montre ou cache une copie déjà construite (une lampe éteinte remplacée par la même allumée, posée deux fois :
   * une copie de chaque modèle, une seule visible). Cachée : réduite à un point, plus aucun triangle.
   */
  setVisible(key, index, visible) {
    const model = this.models.get(key);
    if (!model?.meshes.length) return;
    for (const mesh of model.meshes) {
      _matrix.fromArray(model.matrices, index * 16);
      if (mesh.userData.offset) _matrix.multiply(mesh.userData.offset);
      if (!visible) _matrix.scale(_p.set(0, 0, 0));
      mesh.setMatrixAt(index, _matrix);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  /** Construit les maillages instanciés. À appeler une fois tout posé. */
  build() {
    for (const [key, model] of this.models) {
      const count = model.matrices.length / 16;
      const parts = [];
      model.prototype.updateMatrixWorld(true);
      model.prototype.traverse((child) => {
        if (child.isMesh) parts.push(child);
      });
      if (count === 0) {
        disposeObject(model.prototype);
        continue;
      }
      const matrices = new THREE25.InstancedBufferAttribute(new Float32Array(model.matrices), 16);
      for (const part of parts) {
        const material = part.material;
        if (model.cut && material.isShaderMaterial && material.uniforms?.uRamp) enableCutaway(material, model.cut.rule, model.cut.height);
        if (model.reveal && part.name === model.reveal.mesh) enableReveal(material, model.reveal.uniform, model.reveal.off);
        const mesh = new THREE25.InstancedMesh(part.geometry, material, count);
        mesh.name = `${key} / ${part.name}`;
        mesh.instanceMatrix = matrices;
        if (!part.matrixWorld.equals(IDENTITY)) {
          const array = new Float32Array(count * 16);
          for (let i = 0; i < count; i++) _matrix.fromArray(model.matrices, i * 16).multiply(part.matrixWorld).toArray(array, i * 16);
          mesh.instanceMatrix = new THREE25.InstancedBufferAttribute(array, 16);
          mesh.userData.offset = part.matrixWorld.clone();
        }
        mesh.customDepthMaterial = material.userData.depthMaterial ?? part.customDepthMaterial;
        mesh.castShadow = model.castShadow && part.castShadow;
        mesh.receiveShadow = part.receiveShadow;
        mesh.matrixAutoUpdate = false;
        mesh.computeBoundingSphere();
        this.meshes.push(mesh);
        model.meshes.push(mesh);
        this.group.add(mesh);
      }
    }
  }
  /**
   * Fait vivre les modèles animés sur le processeur (rouages, tiroirs, scintillement : leur `updateMatrixWorld` réécrit
   * la géométrie quand le temps partagé change) : toutes leurs copies bougent ensemble. À appeler à chaque image.
   */
  update() {
    for (const model of this.models.values()) {
      if (model.meshes.length) model.prototype.updateMatrixWorld();
    }
  }
  /** Draw calls et triangles si tout était dans le champ. */
  stats() {
    let triangles = 0;
    for (const mesh of this.meshes) {
      const g = mesh.geometry;
      triangles += (g.index ? g.index.count : g.attributes.position.count) / 3 * mesh.count;
    }
    return { meshes: this.meshes.length, triangles, models: this.models.size };
  }
  dispose() {
    for (const mesh of this.meshes) {
      disposeObject(mesh);
      mesh.dispose();
    }
    for (const model of this.models.values()) disposeObject(model.prototype);
    this.group.clear();
    this.meshes = [];
    this.models.clear();
  }
};
function createHaloPool(sources, slots = GLOW_LIGHT_COUNT - 1) {
  const lights = Array.from({ length: Math.min(slots, sources.length) }, () => createGlowLight());
  const colors = sources.map((source) => rgb(source.color));
  const score = new Float32Array(sources.length);
  const order = sources.map((_, i) => i);
  const frustum = new THREE25.Frustum();
  const viewProjection = new THREE25.Matrix4();
  const sphere = new THREE25.Sphere();
  let last = -1;
  return {
    /**
     * Réattribue les places (4 fois par seconde) autour de `focus`.
     * @param {THREE.Vector3} focus point regardé
     * @param {number} time secondes
     * @param {THREE.Camera} [camera] pour préférer les lampes dans le champ
     */
    update(focus, time, camera) {
      if (Math.floor(time * 4) === last) return;
      last = Math.floor(time * 4);
      if (camera) {
        viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        frustum.setFromProjectionMatrix(viewProjection);
      }
      for (let i = 0; i < sources.length; i++) {
        const source = sources[i];
        const seen = !camera || frustum.intersectsSphere(sphere.set(source.position, source.radius));
        score[i] = source.on === false ? Infinity : source.position.distanceTo(focus) + (seen ? 0 : 30);
      }
      order.sort((a, b) => score[a] - score[b]);
      lights.forEach((light, k) => {
        const source = sources[order[k]];
        light.set(source.position, colors[order[k]], source.radius, source.on === false ? 0 : source.strength ?? 1.1);
      });
    },
    /** Une lampe s'est allumée ou éteinte : réattribuer dès la prochaine mise à jour. */
    refresh() {
      last = -1;
    },
    dispose() {
      for (const light of lights) light.release();
    }
  };
}
var BoxColliders = class {
  constructor() {
    this.boxes = [];
  }
  /**
   * Boîte de centre (x, z) et de demi-côtés (hx, hz) ; `active()` : la boîte ne bloque que si vrai ; `top` : hauteur
   * de l'obstacle (un personnage sur une passerelle au-dessus passe).
   */
  add(x, z, hx, hz, active = null, top = Infinity) {
    this.boxes.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, active, top });
  }
  /** Repousse un disque de rayon `radius`, dont les pieds sont à `y`, hors des boîtes. */
  collide(position, radius, y = 0) {
    for (let pass = 0; pass < 2; pass++) {
      for (const box3 of this.boxes) {
        if (box3.active && !box3.active()) continue;
        if (y >= box3.top) continue;
        const cx = THREE25.MathUtils.clamp(position.x, box3.minX, box3.maxX);
        const cz = THREE25.MathUtils.clamp(position.z, box3.minZ, box3.maxZ);
        const dx = position.x - cx;
        const dz = position.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= radius * radius) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          position.x = cx + dx / d * radius;
          position.z = cz + dz / d * radius;
        } else {
          const exits = [position.x - box3.minX, box3.maxX - position.x, position.z - box3.minZ, box3.maxZ - position.z];
          const k = exits.indexOf(Math.min(...exits));
          if (k === 0) position.x = box3.minX - radius;
          else if (k === 1) position.x = box3.maxX + radius;
          else if (k === 2) position.z = box3.minZ - radius;
          else position.z = box3.maxZ + radius;
        }
      }
    }
  }
  /** Vrai si le point (x, z), avec une marge, touche une boîte active. */
  blocked(x, z, margin = 0) {
    return this.boxes.some((box3) => (!box3.active || box3.active()) && x > box3.minX - margin && x < box3.maxX + margin && z > box3.minZ - margin && z < box3.maxZ + margin);
  }
};
var WalkSurfaces = class {
  constructor({ stepUp = 0.4, headroom = 1.75, drop = 0.45 } = {}) {
    this.stepUp = stepUp;
    this.headroom = headroom;
    this.drop = drop;
    this.layers = [];
    this._last = /* @__PURE__ */ new WeakMap();
  }
  /** Pose un asset praticable : son `userData.walk`, en (x, y, z), tourné de `rotY`. */
  add(walk, x, z, rotY = 0, y = 0) {
    this.layers.push({ walk, x, y, z, c: Math.cos(rotY), s: Math.sin(rotY) });
  }
  /** Coordonnées (x, z) du monde dans le repère d'un asset posé. */
  _local(layer, x, z) {
    const dx = x - layer.x, dz = z - layer.z;
    return [layer.c * dx - layer.s * dz, layer.s * dx + layer.c * dz];
  }
  /** Hauteur du sol sous (x, z) pour des pieds à `y` : la plus haute surface atteinte d'un pas, au moins `base`. */
  heightAt(x, z, y = 0, base = 0) {
    let h = base;
    for (const layer of this.layers) {
      const [lx, lz] = this._local(layer, x, z);
      const top = layer.walk.heightAt(lx, lz, y - layer.y, this.stepUp) + layer.y;
      if (top > h) h = top;
    }
    return h;
  }
  /** Vrai si quelque chose occupe la tranche du corps d'un personnage de rayon `radius` aux pieds à `y`. */
  blocked(x, z, radius, y = 0) {
    for (const layer of this.layers) {
      const [lx, lz] = this._local(layer, x, z);
      const y0 = y - layer.y + this.stepUp, y1 = y - layer.y + this.headroom;
      if (layer.walk.occupied(lx, lz, radius, y0, y1)) return true;
    }
    return false;
  }
  /**
   * Refuse un pas bloqué ou qui ferait tomber : `position` revient le long de l'obstacle, ou à sa place d'avant.
   * @param {THREE.Vector3} position position voulue (modifiée)
   * @param {number} radius rayon du personnage
   * @param {number} y hauteur des pieds avant le pas
   * @param {(x: number, z: number, y: number) => number} floorAt sol du monde (étages compris)
   */
  collide(position, radius, y, floorAt) {
    const last = this._last.get(position);
    const ok = (x, z) => !this.blocked(x, z, radius, y) && floorAt(x, z, y) >= y - this.drop;
    if (last && !ok(position.x, position.z)) {
      if (ok(position.x, last.z)) position.z = last.z;
      else if (ok(last.x, position.z)) position.x = last.x;
      else {
        position.x = last.x;
        position.z = last.z;
      }
    }
    if (last) {
      last.x = position.x;
      last.z = position.z;
    } else this._last.set(position, { x: position.x, z: position.z });
  }
  /** Oublie la dernière place connue (le personnage a été reposé ailleurs). */
  forget(position) {
    this._last.delete(position);
  }
};

// src/worlds/ancient-complex-gallery.js
import * as THREE32 from "three";

// src/assets/buildings/structure/gallery-bay.js
var gallery_bay_exports = {};
__export(gallery_bay_exports, {
  create: () => create59,
  dispose: () => disposeObject,
  meta: () => meta59,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE26 from "three";
var DEPTH2 = 0.6;
var LENGTH = 4;
var BAND2 = { y0: 1, y1: 1.25 };
var DOOR = 2;
var MODELS7 = {
  gallery: { label: "Galerie (4 \xD7 6 m, vo\xFBte en berceau)", width: 4, spring: 4, trays: [3.3, 3.7], band: true },
  link: { label: "Couloir de liaison (3 \xD7 4,5 m, basalte nu)", width: 3, spring: 3, trays: [2.6], band: false }
};
var PARTS = { section: "Trav\xE9e en coupe (maquette)", bay: "Trav\xE9e enti\xE8re", wall: "Un mur", vault: "La vo\xFBte" };
var OPENINGS2 = { none: "Mur plein", door: "Baie de porte au milieu" };
var GRIMES = { clean: "Propre", dusty: "Poussi\xE9reuse", stained: "Tach\xE9e (coulures, suie)" };
var GLYPHS5 = { lit: "Allum\xE9s", dim: "En veille", off: "\xC9teints" };
var LEVELS5 = { lit: 2, dim: 1, off: 0 };
var params24 = {
  seed: seedParam("Change l'appareil des murs et de la vo\xFBte, les glyphes du bandeau, le trac\xE9 des c\xE2bles, la place des coulures et des \xE9caillures."),
  model: choiceParam("Mod\xE8le", Object.fromEntries(Object.entries(MODELS7).map(([k, v]) => [k, v.label])), "Trav\xE9e de la Grande Galerie, ou module de couloir de liaison (plus \xE9troit, plus bas, sans bandeau)."),
  part: choiceParam("Partie", PARTS, "La trav\xE9e en coupe (mur du fond et demi-vo\xFBte, pour voir l'int\xE9rieur), la trav\xE9e enti\xE8re, un mur seul (origine au pied du mur, face vers +z) ou la vo\xFBte seule : les mondes posent murs et vo\xFBte \xE0 part pour la vue en coupe."),
  opening: choiceParam("Baie", OPENINGS2, "Mur plein, ou perc\xE9 au milieu d'une baie de 2 m o\xF9 se pose une porte d'\xE9tude (galerie seulement ; dans la trav\xE9e enti\xE8re, sur le mur du fond)."),
  rib: choiceParam("Nervure", { start: "Au bout \u2212x du mur", end: "Au bout +x du mur" }, "Mur seul : de quel bout du mur monte la nervure (un mur pos\xE9 en face d'un autre la prend \xE0 l'autre bout, pour retomber sous le m\xEAme arc)."),
  grime: choiceParam("Salissure", GRIMES, "Propre, poussi\xE9reuse (poussi\xE8re claire au pied, \xE9caillures) ou tach\xE9e (coulures noires sous les goulottes, suie)."),
  glyphs: choiceParam("Glyphes", GLYPHS5, "Le bandeau de glyphes de la galerie : allum\xE9, en veille ou \xE9teint."),
  glow: glowParam("Couleur des glyphes (ambre partout ; rouge en alerte)."),
  stone: stoneParam("Pierre des murs et de la vo\xFBte.", { only: ["blackBasalt", "smoked"] })
};
var meta59 = {
  id: "buildings/structure/gallery-bay",
  name: "Trav\xE9e de galerie",
  nameEn: "Gallery bay",
  category: "buildings",
  subcategory: "structure",
  description: "Trav\xE9e de 4 m de la Grande Galerie du Complexe : murs de basalte appareill\xE9, bandeau de glyphes ambre \xE0 1,10 m, corniche, vo\xFBte en berceau, nervure de bronze rivet\xE9e qui monte les murs et traverse la vo\xFBte, deux chemins de c\xE2bles par mur. Mod\xE8le galerie (4 \xD7 6 m) ou couloir de liaison (3 \xD7 4,5 m, basalte nu) ; trav\xE9e enti\xE8re, mur seul ou vo\xFBte seule ; mur plein ou baie de porte ; propre, poussi\xE9reuse ou tach\xE9e. Fiches GAL-01, GAL-14.",
  tags: [
    "galerie",
    "couloir",
    "trav\xE9e",
    "vo\xFBte en berceau",
    "nervure",
    "bronze",
    "basalte",
    "glyphes",
    "bandeau",
    "chemin de c\xE2bles",
    "c\xE2bles",
    "corniche",
    "le complexe",
    "complexe",
    "ancien-tech",
    "modulaire",
    "grille de 4 m",
    "lumineux",
    "int\xE9rieur",
    "gallery",
    "corridor",
    "bay",
    "barrel vault",
    "rib",
    "glyphs",
    "glyph band",
    "cable tray",
    "cables",
    "cornice",
    "ancient complex",
    "modular",
    "4 m grid",
    "glowing",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-12-11",
  units: "1 unit\xE9 = 1 m\xE8tre ; trav\xE9e (enti\xE8re ou en coupe) et vo\xFBte : origine au sol, au milieu de la trav\xE9e, la galerie file selon x (de \u22122 \xE0 +2), les murs de part et d'autre en z ; mur seul : origine au sol au milieu du mur (axe du mur), face vers +z, comme le module de mur",
  footprint: { radius: 3.3, height: 6.1 },
  animated: [],
  params: params24,
  variants: [
    ...variantsOf("model", params24.model),
    { id: "door", name: "Galerie, baie de porte", params: { opening: "door" } },
    { id: "bay", name: "Trav\xE9e enti\xE8re (ferm\xE9e)", params: { part: "bay", grime: "dusty" } },
    { id: "wall", name: "Mur seul", params: { part: "wall", opening: "door", grime: "stained" } },
    { id: "vault", name: "Vo\xFBte seule", params: { part: "vault" } }
  ]
};
function create59(given = {}) {
  const p = resolveParams(meta59.params, given);
  const spec = MODELS7[p.model];
  const stone = STONES[p.stone];
  const W4 = spec.width;
  const R3 = W4 / 2;
  const spring = spec.spring;
  const door = p.opening === "door" && p.model === "gallery";
  const stoneParts = [];
  const glowParts = [];
  const metalParts = [];
  const buildWall = (seed, withDoor, matrix, ribSide = -1) => {
    const rng = createRng(seed * 7919 + 17);
    const masonryRng = createRng(seed * 104729 + 71);
    const glyphRng = createRng(seed * 15485863 + 3);
    const front2 = DEPTH2 / 2;
    const holes = withDoor ? [{ x0: -DOOR / 2, x1: DOOR / 2, y0: 0, y1: spring }] : [];
    const masonry = buildMasonry(masonryRng, {
      width: LENGTH,
      height: spring,
      depth: DEPTH2,
      holes,
      band: spec.band ? BAND2 : null,
      course: [0.42, 0.62]
    });
    const stones = [...masonry.parts];
    const metal = [];
    const glow2 = [];
    const ribX2 = ribSide * (LENGTH / 2 - 0.2);
    stones.push(withTone(buildBlock([LENGTH, 0.14, 0.12], [0, spring - 0.07, front2 + 0.06]), (x, y, z, nx, ny) => ny > 0.5 ? 0.16 : 0.04));
    stones.push(withTone(buildBlock([LENGTH, PX, 0.06], [0, spring - 0.14 - PX / 2, front2 + 0.03]), -0.05));
    if (spec.band) {
      const spans = withDoor ? [[-LENGTH / 2, -DOOR / 2], [DOOR / 2, LENGTH / 2]] : [[-LENGTH / 2, LENGTH / 2]];
      for (const [a, b] of spans) {
        const strip = glyphStrip(glyphRng, { length: b - a - 0.16, rows: 2 });
        strip.translate((a + b) / 2, 1.1 - PX, masonry.bandFace);
        glow2.push(strip);
      }
    }
    metal.push(withTone(buildBlock([0.3, spring - 0.14, 0.07], [ribX2, (spring - 0.14) / 2, front2 + 0.035]), (x, y) => -0.12 * THREE26.MathUtils.smoothstep(y, 0, 0.6) + 0.02));
    metal.push(withTone(buildBlock([0.36, 0.12, 0.11], [ribX2, 0.06, front2 + 0.055]), -0.1));
    for (const dx of [-0.09, 0.09]) metal.push(withTone(rivetRow([ribX2 + dx, 0.4, front2 + 0.07], [ribX2 + dx, spring - 0.3, front2 + 0.07], { spacing: 0.4 }), 0.3));
    spec.trays.forEach((y, t) => {
      const depth = 0.24;
      const z0 = front2 + 0.08;
      metal.push(withTone(buildBlock([LENGTH, PX * 0.7, depth], [0, y, z0 + depth / 2]), 0.05));
      metal.push(withTone(buildBlock([LENGTH, 0.1, PX * 0.7], [0, y + 0.05, z0 + depth]), 0.1));
      metal.push(withTone(buildBlock([LENGTH, 0.05, PX * 0.7], [0, y + 0.025, z0]), -0.1));
      for (const x of [-1.3, 0.1, 1.5]) {
        metal.push(withTone(buildBlock([PX, 0.16, 0.08 + PX], [x, y - 0.06, front2 + 0.04]), -0.15));
      }
      const count = rng.int(2, 4);
      for (let c = 0; c < count; c++) {
        const cz = z0 + 0.04 + c * (depth - 0.08) / Math.max(1, count - 1);
        const r = c === 0 ? PX * 0.9 : PX * 0.7;
        const tone = rng.pick([-0.45, -0.45, 0.12, -0.2]);
        const sag = rng.range(-0.01, 0.01);
        metal.push(withTone(beam([-LENGTH / 2, y + PX + r / 2 + sag, cz], [LENGTH / 2, y + PX + r / 2, cz], r, r), tone));
      }
      const missing = rng.int(0, 2);
      [-1.4, 0, 1.4].forEach((x, i) => {
        if (i === missing && t === 0 && rng.chance(0.5)) return;
        metal.push(withTone(buildBlock([PX * 1.2, 0.12, depth + PX], [x + rng.range(-0.1, 0.1), y + 0.07, z0 + depth / 2]), -0.55));
      });
    });
    if (p.grime === "dusty") {
      stones.push(withTone(buildBlock([LENGTH - (withDoor ? 0 : 0), 0.05, 0.08], [0, 0.025, front2 + 0.04]), 0.22));
      for (let i = 0; i < 6; i++) {
        const x = rng.range(-LENGTH / 2 + 0.3, LENGTH / 2 - 0.3);
        if (withDoor && Math.abs(x) < DOOR / 2 + 0.1) continue;
        stones.push(withTone(buildBlock([PX * rng.int(1, 3), PX * rng.int(1, 2), 0.01], [x, rng.range(0.4, spring - 0.4), front2 + 5e-3]), 0.3));
      }
    } else if (p.grime === "stained") {
      const yTop = spec.trays[0] - 0.08;
      for (let i = 0; i < 5; i++) {
        const x = rng.range(-LENGTH / 2 + 0.4, LENGTH / 2 - 0.3);
        if (withDoor && Math.abs(x) < DOOR / 2 + 0.05) continue;
        const len = rng.range(0.5, 1.6);
        stones.push(withTone(buildBlock([PX * rng.pick([1, 1, 2]), len, 0.01], [x, yTop - len / 2, front2 + 5e-3]), -0.4));
      }
      for (let i = 0; i < 2; i++) {
        const x = rng.range(-LENGTH / 2 + 0.5, LENGTH / 2 - 0.5);
        if (withDoor && Math.abs(x) < DOOR / 2 + 0.3) continue;
        stones.push(withTone(buildBlock([rng.range(0.4, 0.9), rng.range(0.15, 0.35), 0.01], [x, 0.12, front2 + 5e-3]), -0.35));
      }
    }
    for (const list of [stones, metal, glow2]) for (const g of list) g.applyMatrix4(matrix);
    stoneParts.push(...stones);
    metalParts.push(...metal);
    glowParts.push(...glow2);
    return { ribX: ribX2 };
  };
  const buildVault = (half2 = false) => {
    const arc = half2 ? [Math.PI / 2, Math.PI] : [0, Math.PI];
    const rng = createRng(p.seed * 3571 + 29);
    const course = p.model === "gallery" ? 0.5 : 0.45;
    for (const g of barrelVoussoirs(rng, { radius: R3, length: LENGTH, thickness: 0.35, course, block: [0.7, 1.4], arc })) {
      g.translate(0, spring, 0);
      stoneParts.push(g);
    }
    const ribX2 = -LENGTH / 2 + 0.2;
    const arch = arcBlock({ r0: R3 - 0.07, r1: R3 + 0.02, a0: arc[0], a1: arc[1], z0: -0.15, z1: 0.15, segments: half2 ? 8 : 16 });
    arch.rotateY(-Math.PI / 2);
    arch.translate(ribX2, spring, 0);
    metalParts.push(withTone(arch, (x, y) => -0.1 * THREE26.MathUtils.smoothstep(y, spring, spring + R3)));
    const n = Math.round(Math.PI * R3 / 0.4);
    for (let i = 1; i < n; i++) {
      const a = Math.PI * i / n;
      if (a < arc[0]) continue;
      const c = Math.cos(a), s = Math.sin(a);
      for (const dx of [-0.09, 0.09]) {
        const r0 = R3 - 0.07 - PX * 0.6, r1 = R3 - 0.07 + 5e-3;
        metalParts.push(withTone(beam([ribX2 + dx, spring + s * r0, c * r0], [ribX2 + dx, spring + s * r1, c * r1], PX, PX), 0.3));
      }
    }
    metalParts.push(withTone(buildBlock([0.36, 0.12, 0.22], [ribX2, spring + R3 - 0.1, 0]), 0.12));
  };
  let ribX = -LENGTH / 2 + 0.2;
  const m = new THREE26.Matrix4();
  if (p.part === "wall") {
    ({ ribX } = buildWall(p.seed, door, m.identity(), p.rib === "end" ? 1 : -1));
  } else if (p.part === "vault") {
    buildVault();
  } else if (p.part === "section") {
    buildWall(p.seed, door, new THREE26.Matrix4().makeTranslation(0, 0, -(R3 + DEPTH2 / 2)));
    buildVault(true);
  } else {
    buildWall(p.seed, door, new THREE26.Matrix4().makeTranslation(0, 0, -(R3 + DEPTH2 / 2)));
    const back = new THREE26.Matrix4().makeTranslation(0, 0, R3 + DEPTH2 / 2).multiply(new THREE26.Matrix4().makeRotationY(Math.PI));
    buildWall(p.seed + 1, false, back, 1);
    buildVault();
  }
  const group = new THREE26.Group();
  group.name = meta59.name;
  const stoneMesh = new THREE26.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: p.seed % 97, id: 20, grain: 0.06 }));
  stoneMesh.name = "stone";
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  if (glowParts.length) {
    const glyphs = new THREE26.Mesh(mergeToned(glowParts), glowMaterial(p.glow, { level: LEVELS5[p.glyphs], id: 21 }));
    glyphs.name = "glyphs";
    group.add(glyphs);
  }
  if (metalParts.length) {
    const metal = new THREE26.Mesh(mergeToned(metalParts), metalMaterial(METALS.patinatedBronze, { id: 22, tone: true }));
    metal.name = "bronze";
    metal.castShadow = true;
    metal.receiveShadow = true;
    group.add(metal);
  }
  const front = DEPTH2 / 2;
  group.userData.asset = { id: meta59.id, params: p };
  group.userData.bay = {
    length: LENGTH,
    width: W4,
    spring,
    crown: spring + R3,
    trays: spec.trays.slice(),
    rib: ribX,
    anchors: {
      // Dans le repère d'un mur : l'applique de la travée (sous les goulottes), une plaque près de la baie.
      lamp: new THREE26.Vector3(door ? 1.45 : 0.6, 2.6, front),
      plaque: new THREE26.Vector3(door ? -1.45 : -0.6, 1.75, front)
    }
  };
  return group;
}

// src/assets/buildings/structure/observation-window.js
var observation_window_exports = {};
__export(observation_window_exports, {
  create: () => create60,
  dispose: () => disposeObject,
  meta: () => meta60,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE27 from "three";
var DEPTH3 = 0.6;
var BAND3 = { y0: 1, y1: 1.25 };
var MODELS8 = {
  standard: { label: "Fen\xEAtre d'observation (1,2 \xD7 0,8 m)", w: 1.2, h: 0.8, sill: 1.4, module: 2, panes: 1, band: true },
  cabin: { label: "Fen\xEAtre de cabine (4,0 \xD7 1,5 m)", w: 4, h: 1.5, sill: 1, module: 5, panes: 3, band: false }
};
var SHUTTERS = { open: "Volets ouverts", half: "Volets mi-clos", closed: "Volets ferm\xE9s", cycle: "S'ouvrent et se ferment en boucle" };
var CLOSED = { open: 0, half: 0.5, closed: 1, cycle: 0 };
var BACKLIGHTS = { off: "Salle sombre derri\xE8re", amber: "Lueur ambre des consoles" };
var GLYPHS6 = { lit: "Allum\xE9s", dim: "En veille", off: "\xC9teints" };
var LEVELS6 = { lit: 2, dim: 1, off: 0 };
var SLIDE = 1.2;
var params25 = {
  seed: seedParam("Change l'appareil du mur, les glyphes du bandeau, les tons du cadre, le reflet du verre, l'usure du laiton."),
  model: choiceParam("Mod\xE8le", Object.fromEntries(Object.entries(MODELS8).map(([k, v]) => [k, v.label])), "Fen\xEAtre d'observation de la galerie (1,2 \xD7 0,8 m) ou grande fen\xEAtre de la cabine de contr\xF4le (4,0 \xD7 1,5 m, trois vitres)."),
  shutters: choiceParam("Volets", SHUTTERS, "Volets de laiton ouverts, mi-clos ou ferm\xE9s, ou qui coulissent en boucle (pour les regarder). Pilotable : group.userData.window."),
  backlight: choiceParam("Derri\xE8re", BACKLIGHTS, "La salle derri\xE8re le verre : sombre, ou \xE9clair\xE9e par la lueur ambre de ses consoles."),
  glyphs: choiceParam("Glyphes", GLYPHS6, "Le bandeau de glyphes du pan de mur (fen\xEAtre d'observation) : allum\xE9, en veille ou \xE9teint."),
  height: numberParam("Hauteur du mur", 4, 3, 8, "Hauteur du pan de mur autour de la fen\xEAtre (4 m dans la galerie, 3 m pour la cabine).", { step: 0.5, unit: "m" }),
  stone: stoneParam("Pierre du mur.", { only: ["blackBasalt", "smoked"] })
};
var meta60 = {
  id: "buildings/structure/observation-window",
  name: "Fen\xEAtre d'observation",
  nameEn: "Observation window",
  category: "buildings",
  subcategory: "structure",
  description: "Fen\xEAtre int\xE9rieure du Complexe perc\xE9e dans son pan de mur : cadre de bronze rivet\xE9, appui de pierre fum\xE9e, verre \xE9pais en trame avec un reflet d'un pixel, deux volets de laiton qui coulissent sur leurs rails. Fen\xEAtre de galerie (1,2 \xD7 0,8 m) ou de cabine (4,0 \xD7 1,5 m, trois vitres) ; volets ouverts, mi-clos, ferm\xE9s ou pilot\xE9s ; salle sombre ou \xE9clair\xE9e derri\xE8re. Fiche GAL-03 (et la fen\xEAtre de E10-04).",
  tags: [
    "fen\xEAtre",
    "fen\xEAtre d'observation",
    "hublot",
    "volets",
    "volets coulissants",
    "verre",
    "bronze",
    "laiton",
    "glyphes",
    "cabine de contr\xF4le",
    "le complexe",
    "complexe",
    "ancien-tech",
    "modulaire",
    "anim\xE9",
    "pilotable",
    "int\xE9rieur",
    "window",
    "observation window",
    "sliding shutters",
    "glass",
    "dithered glass",
    "brass",
    "control cabin",
    "ancient complex",
    "ancient-tech",
    "modular",
    "animated",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-12-11",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au milieu du pan de mur ; le mur suit l'axe x (2 m, 5 m pour la cabine), face avant (cadre, volets) en +z ; la salle observ\xE9e est derri\xE8re, en \u2212z",
  footprint: { radius: 2.6, height: 4 },
  animated: ["shutters"],
  params: params25,
  variants: [
    ...variantsOf("model", params25.model),
    { id: "closed", name: "Volets ferm\xE9s", params: { shutters: "closed" } },
    { id: "lit", name: "Salle \xE9clair\xE9e derri\xE8re", params: { backlight: "amber", shutters: "half" } }
  ]
};
function create60(given = {}) {
  const p = resolveParams(meta60.params, given);
  const spec = MODELS8[p.model];
  const stone = STONES[p.stone];
  const rng = createRng(p.seed * 7919 + 17);
  const masonryRng = createRng(p.seed * 104729 + 71);
  const glyphRng = createRng(p.seed * 15485863 + 3);
  const W4 = spec.module;
  const H2 = Math.max(p.height, spec.sill + spec.h + 0.8);
  const ow = spec.w, oh = spec.h, y0 = spec.sill, y1 = spec.sill + spec.h;
  const front = DEPTH3 / 2;
  const frame = 0.1;
  const holes = [{ x0: -ow / 2 - frame, x1: ow / 2 + frame, y0: y0 - frame, y1: y1 + frame }];
  const masonry = buildMasonry(masonryRng, { width: W4, height: H2, depth: DEPTH3, holes, band: spec.band ? BAND3 : null });
  const stoneParts = masonry.parts;
  stoneParts.push(withTone(buildBlock([ow + frame * 2 + 0.24, 0.12, DEPTH3 + 0.14], [0, y0 - frame - 0.06, 0.07]), (x, y, z, nx, ny) => ny > 0.5 ? 0.2 - 0.12 * Math.max(0, 1 - Math.abs(x) / (ow / 2)) : 0.04));
  for (const s of [-1, 1]) stoneParts.push(withTone(buildBlock([0.02, oh + frame * 2, DEPTH3], [s * (ow / 2 + frame - 0.01), (y0 + y1) / 2, 0]), -0.3));
  stoneParts.push(withTone(buildBlock([ow + frame * 2, 0.02, DEPTH3], [0, y1 + frame - 0.01, 0]), -0.35));
  const fixed = [];
  const fz = front + 0.03;
  const bar = (w, h, x, y, z = fz, d = 0.08, tone = 0) => fixed.push(withTone(buildBlock([w, h, d], [x, y, z]), tone));
  bar(ow + frame * 2, frame, 0, y1 + frame / 2);
  bar(ow + frame * 2, frame, 0, y0 - frame / 2, fz, 0.08, -0.05);
  for (const s of [-1, 1]) bar(frame, oh, s * (ow / 2 + frame / 2), (y0 + y1) / 2);
  const paneW = ow / spec.panes;
  for (let i = 1; i < spec.panes; i++) bar(PX * 1.5, oh, -ow / 2 + paneW * i, (y0 + y1) / 2, 0, 0.1, -0.05);
  for (const y of [y1 + frame / 2, y0 - frame / 2]) {
    fixed.push(withTone(rivetRow([-ow / 2 - frame / 2, y, fz + 0.045], [ow / 2 + frame / 2, y, fz + 0.045], { spacing: 0.3 }), 0.3));
  }
  const half2 = ow / 2 + frame;
  const n = Math.max(2, Math.ceil(half2 / (W4 / 2 - half2 + frame * 0.8)));
  const leafW = half2 / n;
  const stackEnd = Math.min(W4 / 2 - 0.04, half2 + leafW * 0.9);
  const rz = front + 0.12;
  const railL = stackEnd * 2 + 0.04;
  for (const [y, h] of [[y1 + frame + 0.05, 0.05], [y0 - frame - 0.16, 0.04]]) {
    fixed.push(withTone(buildBlock([railL, h, 0.05 + n * 0.015], [0, y, rz + n * 75e-4]), 0.15));
    for (const s of [-1, 1]) fixed.push(withTone(buildBlock([0.05, h + 0.06, 0.1], [s * (railL / 2 - 0.03), y, front + 0.05]), -0.1));
  }
  const leaves = [];
  const shifts = [];
  const ly = (y0 + y1) / 2, lh = oh + frame * 2 + 0.06;
  for (const [side, s] of [[0, -1], [1, 1]]) {
    for (let k = 0; k < n; k++) {
      const cx = s * (k + 0.5) * leafW;
      const z = rz + 0.03 + (n - 1 - k) * 0.015;
      const tone = 0.22 + rng.range(-0.06, 0.06);
      const parts = [
        withTone(buildBlock([leafW - 0.01, lh, PX * 0.4], [cx, ly, z]), (x, y) => tone - 0.12 * THREE27.MathUtils.smoothstep(y, ly, ly + lh / 2)),
        withTone(buildBlock([leafW - 0.05, PX, PX * 0.3], [cx, ly - lh / 4, z + PX * 0.35]), tone - 0.25)
      ];
      if (k === 0) parts.push(withTone(buildBlock([PX, 0.14, PX], [cx - s * (leafW / 2 - 0.06), ly, z + PX * 0.6]), tone + 0.15));
      const id = side * n + k;
      leaves.push(...parts.map((g) => [g, id]));
      shifts[id] = s * (stackEnd - leafW / 2 - (k + 0.5) * leafW);
    }
  }
  const { geometry: metalGeometry, partOf } = mergeParts([...fixed.map((g) => [g, 255]), ...leaves]);
  const lit5 = p.backlight === "amber";
  const glassRamp = lit5 ? GLOWS.amber.ramp : GLASSES.smoky.ramp;
  const glyphColor = GLOWS.amber.ramp[LEVELS6[p.glyphs]];
  const shadeRamp = [glassRamp[lit5 ? 1 : 0], glassRamp[lit5 ? 2 : 1], lit5 ? GLOWS.amber.ramp[3] : GLASSES.clear.ramp[3], glyphColor];
  const glowParts = [];
  const cover3 = (g, value) => {
    g.setAttribute("aCover", new THREE27.BufferAttribute(new Float32Array(g.attributes.position.count).fill(value), 1));
    return g;
  };
  for (let i = 0; i < spec.panes; i++) {
    const cx = -ow / 2 + paneW * (i + 0.5);
    const split = y0 + oh * rng.range(0.35, 0.55);
    glowParts.push(cover3(withShade(buildBlock([paneW - 0.02, split - y0, 0.04], [cx, (y0 + split) / 2, 0.02]), 0, 4), lit5 ? 0.75 : 0.55));
    glowParts.push(cover3(withShade(buildBlock([paneW - 0.02, y1 - split, 0.04], [cx, (split + y1) / 2, 0.02]), 1, 4), lit5 ? 0.8 : 0.45));
    const rx = cx - paneW / 2 + 0.12 + rng.range(0, 0.1), ry = y1 - 0.12;
    for (let k = 0; k < 3; k++) glowParts.push(cover3(withShade(buildBlock([PX, PX, 0.01], [rx + k * PX, ry - k * PX, 0.045]), 2, 4), 1));
  }
  if (spec.band) {
    for (const s of [-1, 1]) {
      const a = s < 0 ? -W4 / 2 : ow / 2 + frame, b = s < 0 ? -ow / 2 - frame : W4 / 2;
      if (b - a < 0.25) continue;
      const strip = glyphStrip(glyphRng, { length: b - a - 0.1, rows: 2 });
      strip.translate((a + b) / 2, 1.1 - PX, masonry.bandFace);
      glowParts.push(cover3(withShade(strip, 3, 4), 1));
    }
  }
  const group = new THREE27.Group();
  group.name = meta60.name;
  const stoneMesh = new THREE27.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: rng.int(0, 96), id: 20, grain: 0.06 }));
  stoneMesh.name = "wall";
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  const metalMesh = new THREE27.Mesh(metalGeometry, metalMaterial(METALS.patinatedBronze, { id: 22, tone: true }));
  metalMesh.name = "frame";
  metalMesh.castShadow = true;
  metalMesh.receiveShadow = true;
  group.add(metalMesh);
  const glass = new THREE27.Mesh(
    mergeToned(glowParts),
    createToonMaterial({ ramp: shadeRamp, steps: [0.25, 0.5, 0.75], unlit: true, shade: true, dither: true, emissive: lit5 ? 1e-3 : 0, glow: false, outline: false, id: 23 })
  );
  glass.name = "glass";
  group.add(glass);
  const rigid = createRigidParts(metalGeometry, partOf, n * 2);
  const state = { closed: -1, target: CLOSED[p.shutters], from: 0, start: 0, moving: false };
  const setShutters = (t) => {
    t = THREE27.MathUtils.clamp(t, 0, 1);
    if (t === state.closed) return;
    state.closed = t;
    shifts.forEach((shift, id) => rigid.matrices[id].makeTranslation(shift * (1 - t), 0, 0));
    rigid.apply();
  };
  setShutters(state.target);
  const control = {
    setShutters(t) {
      state.moving = false;
      setShutters(t);
    },
    /** Fait coulisser les volets jusqu'à `t` (0 ouverts, 1 fermés) en un peu plus d'une seconde. */
    slideTo(t) {
      state.from = state.closed;
      state.target = THREE27.MathUtils.clamp(t, 0, 1);
      state.start = sharedUniforms.uTime.value;
      state.moving = true;
    },
    get closed() {
      return state.closed;
    },
    opening: { width: ow, height: oh, sill: y0 }
  };
  let last = -1;
  const baseUpdate = group.updateMatrixWorld.bind(group);
  group.updateMatrixWorld = (force) => {
    const time = sharedUniforms.uTime.value;
    if (time !== last) {
      last = time;
      animate2(time);
    }
    baseUpdate(force);
  };
  const animate2 = (time) => {
    if (p.shutters === "cycle") {
      const t = time % 10;
      setShutters(t < 4 ? 0 : t < 4 + SLIDE ? smooth3((t - 4) / SLIDE) : t < 7 + SLIDE ? 1 : t < 7 + SLIDE * 2 ? 1 - smooth3((t - 7 - SLIDE) / SLIDE) : 0);
    } else if (state.moving) {
      const k = Math.min(1, (time - state.start) / SLIDE);
      setShutters(state.from + (state.target - state.from) * smooth3(k));
      if (k >= 1) state.moving = false;
    }
  };
  group.userData.asset = { id: meta60.id, params: p };
  group.userData.window = control;
  return group;
}
var smooth3 = (t) => t * t * (3 - 2 * t);

// src/assets/furniture/lighting/filament-chandelier.js
var filament_chandelier_exports = {};
__export(filament_chandelier_exports, {
  create: () => create61,
  dispose: () => disposeObject,
  meta: () => meta61,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE28 from "three";
var MODELS9 = { lantern: "Lanterne (Archives)", rotunda: "Grand lustre (Rotonde)", vaultRing: "Anneau de vo\xFBte (Oracle)" };
var STATES4 = { lit: "Allum\xE9", dim: "En veille", off: "\xC9teint" };
var HALOS2 = { off: "Sans halo", on: "\xC9claire le d\xE9cor (dans le noir)" };
var BASE3 = { lit: 2, dim: 1, off: 0 };
var REACH = { lantern: 3.5, rotunda: 6.5, vaultRing: 4.5 };
var params26 = {
  seed: seedParam("Change les ampoules faibles ou mortes, le rythme des scintillements, la l\xE9g\xE8re g\xEEte du cercle, les tons du bronze."),
  model: choiceParam("Mod\xE8le", MODELS9, "Lanterne \xE0 6 ampoules et coupelle de verre, grand lustre de 3 m \xE0 24 ampoules, ou anneau de vo\xFBte \xE0 12 ampoules."),
  state: choiceParam("\xC9tat", STATES4, "Allum\xE9 (scintillement lent), en veille (lueur faible) ou \xE9teint."),
  glow: glowParam("Couleur des filaments."),
  halo: choiceParam("Halo", HALOS2, "\xC9claire le d\xE9cor autour de lui dans le noir (lumi\xE8re de halo : 12 pour toute la sc\xE8ne)."),
  height: numberParam("Hauteur", 3, 2, 12, "Hauteur du cercle d'ampoules au-dessus du sol.", { step: 0.1, unit: "m" }),
  chain: numberParam("Cha\xEEne", 1.5, 0.3, 5, "Longueur de la cha\xEEne principale, jusqu'\xE0 la rosace du plafond.", { step: 0.1, unit: "m" })
};
var meta61 = {
  id: "furniture/lighting/filament-chandelier",
  name: "Lustre \xE0 filaments",
  nameEn: "Filament chandelier",
  category: "furniture",
  subcategory: "lighting",
  description: "Lustre du Complexe : un cercle de bronze qui porte des ampoules ambre scintillantes, pendu \xE0 des cha\xEEnes. Lanterne des Archives (6 ampoules, coupelle de verre), grand lustre de la Rotonde (3 m, 24 ampoules) ou anneau de vo\xFBte de l'Oracle (12 ampoules) ; allum\xE9, en veille ou \xE9teint ; peut \xE9clairer le d\xE9cor dans le noir. Fiches ARC-16, GAL-12, ORA-13.",
  tags: [
    "lustre",
    "lanterne",
    "suspension",
    "ampoules",
    "filament",
    "cha\xEEnes",
    "anneau",
    "bronze",
    "ambre",
    "scintillement",
    "le complexe",
    "complexe",
    "ancien-tech",
    "\xE9clairage",
    "lumineux",
    "anim\xE9",
    "int\xE9rieur",
    "chandelier",
    "lantern",
    "pendant light",
    "light bulbs",
    "chains",
    "light ring",
    "amber",
    "flicker",
    "ancient complex",
    "ancient-tech",
    "lighting",
    "glowing",
    "animated",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-17",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, \xE0 l'aplomb du centre ; `height` = hauteur du cercle d'ampoules",
  footprint: { radius: 1.6, height: 6.1 },
  animated: ["flicker", "glow"],
  params: params26,
  variants: variantsOf("model", params26.model)
};
function create61(given = {}) {
  const p = resolveParams(meta61.params, given);
  const shape = createRng(p.seed * 7919 + 17);
  const bulbsRng = createRng(p.seed * 104729 + 71);
  const h = p.height;
  const bronzeParts = [];
  const glassParts = [];
  const bulbs = [];
  let hub;
  const add = (g, tone = 0) => bronzeParts.push(tone ? withTone(g, tone) : g);
  const lathe = (profile, segments, tone = 0) => add(buildLathe(profile, { segments, facets: true }), tone);
  if (p.model === "lantern") {
    const yb = h - 0.45, yt = h + 0.42;
    lathe([[0, yb - 0.05], [0.36, yb - 0.05], [0.36, yb], [0, yb]], 12, 0.05);
    lathe([[0, yb - 0.16], [0.05, yb - 0.08], [0.05, yb - 0.05], [0, yb - 0.05]], 6);
    add(ring({ radius: 0.27, y: yt - PX, height: PX * 1.6, thickness: PX, segments: 12 }), 0.1);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      add(beam([dx * 0.34, yb, dz * 0.34], [dx * 0.37, h, dz * 0.37], PX * 0.8, PX * 0.8));
      add(beam([dx * 0.37, h, dz * 0.37], [dx * 0.29, yt, dz * 0.29], PX * 0.8, PX * 0.8));
      const by = h + (i % 2 ? 0.05 : -0.05);
      add(beam([0, by - 0.06, 0], [dx * 0.15, by - 0.02, dz * 0.15], PX * 0.6, PX * 0.6));
      bulbs.push(new THREE28.Vector3(dx * 0.17, by, dz * 0.17));
    }
    add(beam([0, yb, 0], [0, yt, 0], PX, PX), -0.1);
    lathe([[0, yt], [0.32, yt], [0.32, yt + 0.03], [0.1, yt + 0.12], [0, yt + 0.12]], 12, 0.05);
    glassParts.push(buildLathe([[0, yt + 0.12], [0.2, yt + 0.12], [0.2, yt + 0.16], [0.12, yt + 0.27], [0, yt + 0.29]], { segments: 10, facets: true }));
    hub = new THREE28.Vector3(0, yt + 0.32, 0);
    add(beam([0, yt + 0.12, 0], hub, PX, PX));
  } else {
    const rotunda = p.model === "rotunda";
    const R3 = rotunda ? 1.5 : 0.8;
    const count = rotunda ? 24 : 12;
    const chains = rotunda ? 4 : 3;
    add(ring({ radius: R3 - 0.05, y: h - 0.05, height: 0.1, thickness: 0.07, segments: count * 2 }), 0.05);
    if (rotunda) add(ring({ radius: R3 - 0.42, y: h - 0.02, height: 0.05, thickness: PX, segments: 24 }), -0.1);
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2;
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      const rr = R3 - 0.015;
      if (rotunda) {
        add(buildLathe([[0, 0], [0.03, 0], [0.03, 0.07], [0, 0.07]], { segments: 6, facets: true }).translate(dx * rr, h + 0.05, dz * rr), -0.15);
        bulbs.push(new THREE28.Vector3(dx * rr, h + 0.17, dz * rr));
      } else {
        add(beam([dx * rr, h - 0.05, dz * rr], [dx * rr, h - 0.13, dz * rr], PX * 0.7, PX * 0.7));
        bulbs.push(new THREE28.Vector3(dx * rr, h - 0.21, dz * rr));
      }
    }
    if (rotunda) {
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2 + Math.PI / 8;
        add(beam([Math.cos(a) * (R3 - 0.42), h, Math.sin(a) * (R3 - 0.42)], [Math.cos(a) * (R3 - 0.05), h, Math.sin(a) * (R3 - 0.05)], PX, PX));
      }
    }
    hub = new THREE28.Vector3(0, h + (rotunda ? 1.5 : 0.5), 0);
    for (let k = 0; k < chains; k++) {
      const a = k / chains * Math.PI * 2 + Math.PI / 4;
      add(chain([Math.cos(a) * (R3 - 0.03), h + 0.05, Math.sin(a) * (R3 - 0.03)], hub, { sag: 0.02, link: 0.08 }));
    }
    lathe([[0, hub.y - 0.06], [0.1, hub.y - 0.06], [0.1, hub.y + 0.02], [0, hub.y + 0.04]], 8, 0.1);
  }
  const end = hub.y + p.chain;
  add(chain(hub, [0, end, 0], { sag: 0, link: 0.08 }));
  lathe([[0, end], [0.12, end], [0.12, end + 0.03], [0, end + 0.05]], 8, 0.1);
  const tilt = new THREE28.Matrix4().makeRotationAxis(new THREE28.Vector3(Math.cos(shape.range(0, 6.28)), 0, Math.sin(shape.range(0, 6.28))).normalize(), shape.range(0, 0.035));
  const pivot = new THREE28.Matrix4().makeTranslation(0, -end, 0);
  const back = new THREE28.Matrix4().makeTranslation(0, end, 0);
  const lean = back.multiply(tilt).multiply(pivot);
  const group = new THREE28.Group();
  group.name = meta61.name;
  const bronzeGeometry = mergeToned(bronzeParts).applyMatrix4(lean);
  const bronze = new THREE28.Mesh(bronzeGeometry, metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  bronze.name = "frame";
  bronze.castShadow = true;
  group.add(bronze);
  if (glassParts.length) {
    const glass = new THREE28.Mesh(mergeToned(glassParts).applyMatrix4(lean), createToonMaterial({ ramp: GLASSES.amber.ramp, ink: GLASSES.amber.ink, steps: [0.3, 0.55, 0.8], crease: true, rim: [0.25, 0.4], id: 32 }));
    glass.name = "glass-cup";
    group.add(glass);
  }
  const base = BASE3[p.state];
  const glowParts = [];
  const flickerBulbs = [];
  let start = 0;
  for (const position of bulbs) {
    let level = base;
    if (base === 2) {
      const r = bulbsRng.next();
      if (r < 0.07) level = 0;
      else if (r < 0.2) level = 1;
    }
    const g = withShade(bulb({ radius: PX * 1.25, position, segments: 6 }), level, 4);
    glowParts.push(g);
    flickerBulbs.push({ start, count: g.attributes.position.count, base: level, phase: bulbsRng.next() });
    start += g.attributes.position.count;
  }
  const glowGeometry = mergeToned(glowParts).applyMatrix4(lean);
  const glowMaterial2 = glowMixMaterial(glowLevels(p.glow), { id: 31 });
  const lights = new THREE28.Mesh(glowGeometry, glowMaterial2);
  lights.name = "bulbs";
  group.add(lights);
  const flicker = createFlicker(glowGeometry, flickerBulbs);
  const halo = p.halo === "on" && p.state !== "off" ? createGlowLight() : null;
  if (halo) glowMaterial2.addEventListener("dispose", () => halo.release());
  const haloColor = rgb(GLOWS[p.glow].light);
  const center = new THREE28.Vector3(0, h, 0).applyMatrix4(lean);
  const haloAt = new THREE28.Vector3();
  const reach = REACH[p.model] * (p.state === "lit" ? 1 : 0.6);
  const baseUpdate = group.updateMatrixWorld.bind(group);
  let lastTime = -1;
  group.updateMatrixWorld = (force) => {
    const time = sharedUniforms.uTime.value;
    if (time !== lastTime) {
      lastTime = time;
      flicker(time);
    }
    baseUpdate(force);
    if (halo) halo.set(group.localToWorld(haloAt.copy(center)), haloColor, reach, 1.3);
  };
  group.userData.asset = { id: meta61.id, params: p };
  group.userData.lightPoint = center.clone();
  return group;
}

// src/assets/props/decor/glyph-plaque.js
var glyph_plaque_exports = {};
__export(glyph_plaque_exports, {
  create: () => create62,
  dispose: () => disposeObject,
  meta: () => meta62,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE29 from "three";
var MODELS10 = {
  inscription: "Inscription (1,2 \xD7 0,8 m)",
  direction: "Direction (fl\xE8che et num\xE9ro de salle)",
  dedication: "D\xE9dicace (inclin\xE9e, au sol)",
  warning: "Avertissement (glyphe rouge)"
};
var SIZES2 = { inscription: [1.2, 0.8], direction: [0.6, 0.3], dedication: [1, 0.6], warning: [0.3, 0.2] };
var ARROWS = { right: "Vers la droite", left: "Vers la gauche", none: "Sans fl\xE8che" };
var params27 = {
  seed: seedParam("Change le texte en glyphes et la longueur des lignes, l'usure, le plot qui manque."),
  model: choiceParam("Mod\xE8le", MODELS10, "Plaque d'inscription du Sas, de direction (galerie), de d\xE9dicace (Oracle) ou d'avertissement (C\u0153ur)."),
  room: numberParam("Salle", 1, 1, 10, "Plaque de direction : num\xE9ro de la salle d'\xE9tude (traits : couch\xE9 = 5, debout = 1).", { step: 1 }),
  arrow: choiceParam("Fl\xE8che", ARROWS, "Plaque de direction : sens de la fl\xE8che."),
  height: numberParam("Hauteur", 1.6, 0.3, 4, "Plaques murales : hauteur du centre de la plaque.", { step: 0.05, unit: "m" })
};
var meta62 = {
  id: "props/decor/glyph-plaque",
  name: "Plaque \xE0 glyphes",
  nameEn: "Glyph plaque",
  category: "props",
  subcategory: "decor",
  description: "Plaque de m\xE9tal du Complexe tenue par quatre plots, grav\xE9e de glyphes en creux (vert-de-gris au fond des traits). Inscription de bronze du Sas (5 \xE0 7 lignes), plaque de direction en laiton (fl\xE8che et num\xE9ro de salle en traits), plaque de d\xE9dicace inclin\xE9e au pied de l'Oracle, ou plaque d'avertissement au glyphe rouge lumineux. Fiches SAS-14, GAL-06, ORA-12, COE-15.",
  tags: [
    "plaque",
    "inscription",
    "glyphes",
    "gravure",
    "signal\xE9tique",
    "direction",
    "fl\xE8che",
    "d\xE9dicace",
    "avertissement",
    "bronze",
    "laiton",
    "le complexe",
    "complexe",
    "ancien-tech",
    "d\xE9coration",
    "int\xE9rieur",
    "plaque sign",
    "engraved glyphs",
    "signage",
    "wayfinding",
    "arrow",
    "dedication",
    "warning sign",
    "brass",
    "ancient complex",
    "ancient-tech",
    "decoration",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; plaques murales : origine au sol au pied du mur (mur en z = 0, la plaque regarde +z), centre \xE0 `height` ; d\xE9dicace : origine au sol, au centre du socle, la plaque penche vers +z",
  footprint: { radius: 0.75, height: 2 },
  animated: [],
  params: params27,
  variants: variantsOf("model", params27.model)
};
function create62(given = {}) {
  const p = resolveParams(meta62.params, given);
  const rng = createRng(p.seed * 7919 + 83);
  const [W4, H2] = SIZES2[p.model];
  const T2 = p.model === "warning" || p.model === "direction" ? 0.02 : 0.03;
  const parts = [];
  const glowParts = [];
  const engrave = -0.95;
  parts.push(withTone(buildBlock([W4, H2, T2 - 6e-3], [0, 0, (T2 - 6e-3) / 2]), 0.15));
  const face = plain(new THREE29.PlaneGeometry(W4 - PX, H2 - PX, Math.max(2, Math.round(W4 / 0.1)), Math.max(2, Math.round(H2 / 0.1))));
  face.translate(0, 0, T2 - 3e-3);
  const wearX = rng.range(-0.3, 0.3) * W4, wearY = rng.range(-0.3, 0.3) * H2;
  parts.push(withTone(face, (x, y) => -0.15 + 0.3 * Math.max(0, 1 - Math.hypot((x - wearX) / (W4 * 0.4), (y - wearY) / (H2 * 0.5)))));
  const zf = T2 + 1e-3;
  const inset = Math.min(0.06, H2 * 0.15);
  const missing = p.model !== "warning" && rng.chance(0.3) ? rng.int(0, 3) : -1;
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], k) => {
    const x = sx * (W4 / 2 - inset), y = sy * (H2 / 2 - inset);
    if (k === missing) parts.push(withTone(buildBlock([PX * 0.7, PX * 0.7, 3e-3], [x, y, zf]), -1));
    else parts.push(withTone(orient(plain(new THREE29.CylinderGeometry(Math.min(PX * 0.6, H2 * 0.07), Math.min(PX * 0.7, H2 * 0.08), 0.02, 6)), [x, y, zf + 8e-3], [0, 0, 1]), 0.4));
  });
  const line = (length, y, pixel) => {
    const strip = glyphStrip(rng, { length, rows: 2, pixel, depth: 2e-3 });
    strip.translate(rng.range(-0.02, 0.02) * W4, y - pixel, zf - 1e-3);
    parts.push(withTone(strip, engrave));
  };
  if (p.model === "inscription" || p.model === "dedication") {
    const lines = p.model === "inscription" ? rng.int(5, 7) : rng.int(3, 4);
    const pixel = PX * 0.5;
    const usable = H2 - 2 * inset - 0.06;
    const gap = Math.min(0.12, usable / lines);
    for (let i = 0; i < lines; i++) {
      const y = usable / 2 - gap * (i + 0.5);
      const full = W4 - 2 * inset - 0.12;
      const length = i === 0 ? full * rng.range(0.4, 0.6) : i === lines - 1 ? full * rng.range(0.3, 0.7) : full * rng.range(0.8, 1);
      line(length, y, pixel);
      if (i === 0) parts.push(
        // filet gravé sous le titre
        withTone(buildBlock([full, PX * 0.4, 2e-3], [0, y - gap * 0.5, zf - 1e-3]), engrave)
      );
    }
  } else if (p.model === "direction") {
    const sign = p.arrow === "left" ? -1 : 1;
    const ax = p.arrow === "none" ? 0 : -sign * W4 * 0.18;
    if (p.arrow !== "none") {
      parts.push(withTone(buildBlock([PX * 5, PX, 2e-3], [ax, 0, zf]), engrave));
      for (let k = 1; k <= 2; k++) {
        for (const s of [-1, 1]) parts.push(withTone(buildBlock([PX, PX, 2e-3], [ax + sign * (PX * 2.5 - k * PX), s * k * PX, zf]), engrave));
      }
    }
    const nx = p.arrow === "none" ? 0 : sign * W4 * 0.2;
    const room = Math.round(p.room);
    const fives = Math.floor(room / 5), ones = room % 5;
    let y = PX * 1.5;
    for (let i = 0; i < fives; i++, y -= PX * 1.5) parts.push(withTone(buildBlock([PX * 4, PX * 0.8, 2e-3], [nx, y, zf]), engrave));
    if (ones) {
      const top = fives ? y + PX * 0.5 : PX * 1.5;
      const h = fives ? PX * 2 : PX * 4;
      for (let i = 0; i < ones; i++) parts.push(withTone(buildBlock([PX * 0.8, h, 2e-3], [nx + (i - (ones - 1) / 2) * PX * 1.5, top - h / 2, zf]), engrave));
    }
    line(W4 * 0.5, -H2 / 2 + inset + PX * 0.6, PX * 0.35);
  } else {
    const g = [];
    const s = H2 / 9;
    g.push(buildBlock([s, s * 3.2, 4e-3], [-s * 0.5, s * 1.4, zf + 1e-3]));
    g.push(buildBlock([s * 2, s, 4e-3], [0, 0, zf + 1e-3]));
    g.push(buildBlock([s, s * 1.6, 4e-3], [s * 0.5, -s * 1.3, zf + 1e-3]));
    g.push(buildBlock([s, s, 4e-3], [s * 2.2, -s * 2.6, zf + 1e-3]));
    parts.push(withTone(buildBlock([W4 - inset * 2.4, PX * 0.3, 2e-3], [0, H2 / 2 - inset * 0.6, zf]), engrave));
    parts.push(withTone(buildBlock([W4 - inset * 2.4, PX * 0.3, 2e-3], [0, -H2 / 2 + inset * 0.6, zf]), engrave));
    glowParts.push(...g);
  }
  const group = new THREE29.Group();
  group.name = meta62.name;
  let frame;
  if (p.model === "dedication") {
    const tilt = THREE29.MathUtils.degToRad(35);
    const base = 0.22;
    const c = Math.cos(tilt), s = Math.sin(tilt);
    frame = faceMatrix(new THREE29.Vector3(0, base + H2 / 2 * s, 0), new THREE29.Vector3(0, c, s));
    for (const g of parts) g.applyMatrix4(frame);
    const hx = W4 / 2 - 0.02, zf0 = H2 / 2 * c - 0.02, zb0 = -(H2 / 2) * c + 0.02;
    const top = (x, z) => base + H2 / 2 * s - z * Math.tan(tilt) - 0.012 / c;
    parts.push(withTone(plain(buildPrism([[-hx, zb0], [hx, zb0], [hx, zf0], [-hx, zf0]], 0.04, top)), -0.25));
    parts.push(withTone(buildBlock([W4 + 0.1, 0.04, H2 * c + 0.1], [0, 0.02, 0]), -0.45));
  } else {
    frame = new THREE29.Matrix4().makeTranslation(0, p.height, 4e-3);
    for (const g of parts) g.applyMatrix4(frame);
  }
  for (const g of glowParts) g.applyMatrix4(frame);
  const metalEntry = p.model === "direction" || p.model === "warning" ? METALS.blackenedBrass : METALS.patinatedBronze;
  const metal = new THREE29.Mesh(mergeToned(parts), metalMaterial(metalEntry, { id: 30, tone: true }));
  metal.name = "plaque";
  metal.castShadow = true;
  metal.receiveShadow = true;
  group.add(metal);
  if (glowParts.length) {
    const glow2 = new THREE29.Mesh(mergeToned(glowParts), glowMaterial("alarm", { level: 3, id: 40 }));
    glow2.name = "glyph";
    group.add(glow2);
  }
  group.userData.asset = { id: meta62.id, params: p };
  return group;
}

// src/assets/props/machines/complex-cart.js
var complex_cart_exports = {};
__export(complex_cart_exports, {
  create: () => create63,
  dispose: () => disposeObject,
  meta: () => meta63,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE30 from "three";
var MODELS11 = {
  cassettes: "\xC0 cassettes (Archives, 3 plateaux)",
  instruments: "D'instruments (Galerie, 2 plateaux)",
  heavy: "\xC0 pi\xE8ces lourdes (Atelier, madriers, timon)"
};
var LOADS2 = { full: "Charg\xE9", half: "\xC0 moiti\xE9", empty: "Vide" };
var DRAWBARS = { down: "Baiss\xE9 au sol", up: "Relev\xE9" };
var SIZES3 = {
  cassettes: { L: 1, D: 0.6, r: 0.1, shelves: [0.3, 0.6, 0.9], handle: 1.08 },
  instruments: { L: 1.2, D: 0.6, r: 0.125, shelves: [0.36, 0.8], handle: 0.98 },
  heavy: { L: 1.8, D: 0.8, r: 0.2, shelves: [0.58] }
};
var COLORS = ["amber", "cyan", "green", "red"];
var FIXED3 = 255;
var DRAWBAR = 6;
var params28 = {
  seed: seedParam("Change la charge (piles, rang\xE9es, couleurs des tranches, objets pos\xE9s), l'orientation des roulettes, l'usure, la place du timon."),
  model: choiceParam("Mod\xE8le", MODELS11, "Chariot \xE0 cassettes des Archives, chariot d'instruments de la Galerie, ou chariot \xE0 pi\xE8ces lourdes de l'Atelier."),
  load: choiceParam("Charge", LOADS2, "Plateaux pleins, \xE0 moiti\xE9 pleins, ou vides."),
  drawbar: choiceParam("Timon", DRAWBARS, "Chariot lourd : timon baiss\xE9, pos\xE9 au sol devant le chariot, ou relev\xE9 contre le plateau.")
};
var meta63 = {
  id: "props/machines/complex-cart",
  name: "Chariot du Complexe",
  nameEn: "Complex cart",
  category: "props",
  subcategory: "machines",
  description: "Chariot \xE0 roues cercl\xE9es du Complexe : chariot \xE0 cassettes des Archives (trois plateaux de bronze, cassettes aux tranches lumineuses, poign\xE9e de laiton, roulettes pivotantes), chariot d'instruments de la Galerie (sondes, rouleaux de c\xE2ble, bo\xEEtier \xE0 cadran), ou chariot \xE0 pi\xE8ces lourdes de l'Atelier (madriers, roues de bois cercl\xE9es de fer, timon). Les roues tournent quand on le pousse. Fiches ARC-10, GAL-08, ATE-11.",
  tags: [
    "chariot",
    "desserte",
    "roues",
    "roulettes",
    "plateaux",
    "poign\xE9e",
    "timon",
    "madriers",
    "cassettes",
    "sondes",
    "c\xE2bles",
    "lingots",
    "bronze",
    "fonte",
    "le complexe",
    "complexe",
    "ancien-tech",
    "transport",
    "pilotable",
    "int\xE9rieur",
    "cart",
    "trolley",
    "wheels",
    "casters",
    "shelves",
    "handle",
    "drawbar",
    "planks",
    "data cassettes",
    "probes",
    "cable coils",
    "ingots",
    "cast iron",
    "ancient complex",
    "ancient-tech",
    "haulage",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-19",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre ; le chariot roule le long de x (poign\xE9e c\xF4t\xE9 \u2212x, timon c\xF4t\xE9 +x)",
  footprint: { radius: 1.9, height: 1.15 },
  animated: ["wheels", "drawbar"],
  params: params28,
  variants: [
    { id: "cassettes", name: "\xC0 cassettes", params: {} },
    { id: "instruments", name: "D'instruments", params: { model: "instruments" } },
    { id: "heavy", name: "\xC0 pi\xE8ces lourdes", params: { model: "heavy" } },
    { id: "heavy-up", name: "Lourd vide, timon relev\xE9", params: { model: "heavy", load: "empty", drawbar: "up" } }
  ]
};
function create63(given = {}) {
  const p = resolveParams(meta63.params, given);
  const rng = createRng(p.seed * 7919 + 401);
  const S = SIZES3[p.model];
  const heavy = p.model === "heavy";
  const metal = [], wood = [], glow2 = [];
  const fill = { full: 1, half: 0.5, empty: 0 }[p.load];
  const heavyPivot = new THREE30.Vector3(), heavyTip = new THREE30.Vector3();
  const wheels = [];
  const addWheel = (A, r, w, part, spokes) => {
    const rim = buildLathe([[r - Math.max(0.022, r * 0.14), -w / 2], [r, -w / 2], [r, w / 2], [r - Math.max(0.022, r * 0.14), w / 2]], { segments: r > 0.15 ? 16 : 12, axis: "z", facets: true });
    metal.push([withTone(rim.translate(A.x, A.y, A.z), 0.15), part]);
    if (spokes) {
      for (let k = 0; k < spokes; k++) {
        const a = k / spokes * Math.PI * 2;
        const tip = [A.x + Math.cos(a) * (r - 0.02), A.y + Math.sin(a) * (r - 0.02), A.z];
        wood.push([withTone(beam([A.x, A.y, A.z], tip, 0.035, 0.035), k % 2 ? 0.08 : -0.08), part]);
      }
      const hub = plain(new THREE30.CylinderGeometry(0.055, 0.055, w + 0.04, 8)).rotateX(Math.PI / 2).translate(A.x, A.y, A.z);
      wood.push([withTone(hub, 0.1), part]);
    } else {
      const web = plain(new THREE30.CylinderGeometry(r - 0.015, r - 0.015, w * 0.55, 10)).rotateX(Math.PI / 2).translate(A.x, A.y, A.z);
      metal.push([withTone(web, -0.5), part]);
    }
    const cap = plain(new THREE30.CylinderGeometry(r * 0.28, r * 0.28, w + 0.05, 8)).rotateX(Math.PI / 2).translate(A.x, A.y, A.z);
    metal.push([withTone(cap, heavy ? 0.05 : 0.25), part]);
    for (const s of [-1, 1]) {
      metal.push([withTone(buildBlock([PX * 0.6, PX * 0.6, 0.01], [A.x + r * 0.55, A.y, A.z + s * (w * 0.3 + 5e-3)]), 0.55), part]);
    }
    wheels.push({ A: A.clone(), r, part });
  };
  if (heavy) buildHeavy();
  else buildShelfCart();
  function buildShelfCart() {
    const { L: L2, D: D2, r, shelves } = S;
    const w = 0.045;
    const bottom = shelves[0] - 0.05;
    const top = shelves[shelves.length - 1] + 0.05;
    const xEnd = L2 / 2 - 0.03, zEnd = D2 / 2 - 0.03;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      metal.push([withTone(beam([sx * xEnd, bottom, sz * zEnd], [sx * xEnd, top, sz * zEnd], PX * 0.7, PX * 0.7), sx < 0 ? 0 : -0.06), FIXED3]);
    }
    shelves.forEach((y, i) => {
      const t = rng.range(-0.08, 0.06) - 0.05 * i;
      metal.push([withTone(buildBlock([L2 - 0.02, 0.025, D2 - 0.02], [0, y - 0.0125, 0]), (x, yy, z, nx, ny) => t + (ny > 0.5 ? -0.12 : 0)), FIXED3]);
      for (const sz of [-1, 1]) metal.push([withTone(buildBlock([L2 - 0.02, 0.04, PX * 0.35], [0, y + 0.02, sz * (D2 / 2 - 0.015)]), t + 0.12), FIXED3]);
      for (const sx of [-1, 1]) metal.push([withTone(buildBlock([PX * 0.35, 0.04, D2 - 0.02], [sx * (L2 / 2 - 0.015), y + 0.02, 0]), t + 0.12), FIXED3]);
    });
    const hx = -L2 / 2 - 0.07;
    for (const sz of [-1, 1]) {
      metal.push([withTone(beam([-xEnd, top - 0.03, sz * (zEnd - 0.04)], [hx, S.handle, sz * (zEnd - 0.04)], PX * 0.55, PX * 0.55), 0.2), FIXED3]);
    }
    const bar = plain(new THREE30.CylinderGeometry(0.022, 0.022, D2 - 0.02, 8)).rotateX(Math.PI / 2).translate(hx, S.handle, 0);
    metal.push([withTone(bar, (x, y) => y > S.handle ? 0.45 : 0.3), FIXED3]);
    const axleY = r;
    for (const sz of [-1, 1]) {
      const A = new THREE30.Vector3(-xEnd + 0.05, axleY, sz * (zEnd - 0.01));
      metal.push([withTone(buildBlock([0.06, bottom - axleY + 0.01, 0.015], [A.x, (bottom + axleY) / 2, A.z - sz * (w / 2 + 0.012)]), -0.1), FIXED3]);
      addWheel(A, r, w, sz < 0 ? 0 : 1);
    }
    [-1, 1].forEach((sz, k) => {
      const pivot = new THREE30.Vector3(xEnd - 0.06, bottom - 0.01, sz * (zEnd - 0.01));
      const trail = 0.045;
      const A = new THREE30.Vector3(pivot.x - trail, axleY, pivot.z);
      const part = 4 + k;
      metal.push([withTone(buildBlock([0.08, 0.015, 0.08], [pivot.x, pivot.y + 75e-4, pivot.z]), 0.05), FIXED3]);
      metal.push([withTone(plain(new THREE30.CylinderGeometry(0.014, 0.014, 0.04, 6)).translate(pivot.x, pivot.y - 0.02, pivot.z), 0.2), part]);
      metal.push([withTone(buildBlock([0.07, 0.014, w + 0.04], [pivot.x - trail / 2, pivot.y - 0.045, pivot.z]), -0.05), part]);
      for (const s of [-1, 1]) {
        metal.push([withTone(beam([pivot.x - 5e-3, pivot.y - 0.045, pivot.z + s * (w / 2 + 0.014)], [A.x, A.y, A.z + s * (w / 2 + 0.014)], 0.03, 0.012), -0.12), part]);
      }
      addWheel(A, r, w, k === 0 ? 2 : 3);
      wheels[wheels.length - 1].caster = { pivot, part };
    });
    if (p.model === "cassettes") loadCassettes();
    else loadInstruments();
  }
  function loadCassettes() {
    if (!fill) return;
    const { L: L2, D: D2, shelves } = S;
    const CL = 0.18, CW = 0.1, CT = 0.024;
    const body = (size, at, tone) => metal.push([withTone(buildBlock(size, at), tone), FIXED3]);
    const slice = (quad, color) => glow2.push(withShade(buildQuads([quad]), color, 4));
    const topY = shelves[shelves.length - 1];
    for (const sz of [-1, 1]) {
      let x = -L2 / 2 + 0.06;
      const end = -L2 / 2 + 0.06 + (L2 - 0.12) * (fill === 1 ? rng.range(0.85, 1) : rng.range(0.35, 0.6));
      while (x < end - CT) {
        const run = rng.int(3, 9);
        const color = rng.int(0, 3);
        for (let i = 0; i < run && x < end - CT; i++) {
          const zc = sz * (D2 / 4 - 0.01);
          body([CT * 0.9, CW, CL], [x + CT / 2, topY + CW / 2, zc], -0.38 + i % 2 * -0.08);
          slice({ position: [x + CT / 2, topY + CW + 15e-4, zc], size: [CT * 0.62, CL - 0.024], normal: [0, 1, 0] }, color);
          x += CT;
        }
        x += rng.range(0.025, 0.08);
      }
    }
    shelves.slice(0, -1).forEach((y) => {
      const slots = 4;
      for (const sz of [-1, 1]) {
        for (let s = 0; s < slots; s++) {
          if (rng.next() > fill * 0.95) continue;
          const n = rng.int(2, 8);
          const color = rng.int(0, 3);
          const xc = -L2 / 2 + (s + 0.5) * L2 / slots + rng.range(-0.02, 0.02);
          const zc = sz * (D2 / 4 + 0.02);
          for (let i = 0; i < n; i++) {
            const jx = rng.range(-0.01, 0.01);
            body([CL, CT * 0.92, CW], [xc + jx, y + CT / 2 + i * CT, zc], -0.38 + i % 2 * -0.08);
            slice({ position: [xc + jx, y + CT / 2 + i * CT, zc + sz * (CW / 2 + 15e-4)], size: [CL - 0.024, CT * 0.6], normal: [0, 0, sz] }, color);
          }
        }
      }
    });
  }
  function loadInstruments() {
    if (!fill) return;
    const { L: L2, D: D2, shelves } = S;
    const top = shelves[1], low = shelves[0];
    const add = (g, tone) => metal.push([withTone(g, tone), FIXED3]);
    const coil = (x, y, z, R3) => {
      const g = plain(new THREE30.TorusGeometry(R3, 0.024, 4, 12)).rotateX(Math.PI / 2).translate(x, y + 0.024, z);
      add(g, (xx, yy) => -0.62 + (yy > y + 0.03 ? 0.12 : 0));
      add(buildBlock([0.05, 0.03, 0.03], [x + R3 * 0.7, y + 0.06, z + R3 * 0.7]), 0.3);
    };
    const probe2 = (x, y, z, len, yaw) => {
      const dir = new THREE30.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
      const a = new THREE30.Vector3(x, y + 0.02, z).addScaledVector(dir, -len / 2);
      const b = new THREE30.Vector3(x, y + 0.02, z).addScaledVector(dir, len / 2);
      add(beam(a, b, PX * 0.42, PX * 0.42), 0.35);
      const grip = a.clone().addScaledVector(dir, 0.12);
      add(beam(a, grip, PX * 0.75, PX * 0.75), -0.55);
      const tip = plain(new THREE30.ConeGeometry(0.018, 0.06, 6));
      tip.rotateZ(-Math.PI / 2).rotateY(-yaw).translate(b.x + dir.x * 0.03, b.y, b.z + dir.z * 0.03);
      add(tip, 0.55);
    };
    const bx = rng.range(-0.3, -0.15) * L2, bz = rng.range(-0.08, 0.04);
    add(buildBlock([0.26, 0.17, 0.2], [bx, top + 0.085, bz]), (x, y) => y > top + 0.165 ? -0.15 : -0.35);
    const d = dial({ radius: 0.05, position: [bx - 0.04, top + 0.09, bz + 0.1], normal: [0, 0, 1], ticks: 8, needle: rng.range(-1.2, 1.2) });
    add(d.face, 0.45);
    add(d.marks, -0.7);
    glow2.push(withShade(plain(new THREE30.SphereGeometry(0.014, 6, 4)).translate(bx + 0.08, top + 0.12, bz + 0.1), 0, 1));
    const probes = fill === 1 ? rng.int(2, 3) : 1;
    for (let i = 0; i < probes; i++) probe2(rng.range(0.05, 0.3) * L2, top, -D2 / 4 + i * 0.12 + rng.range(-0.02, 0.02), rng.range(0.42, 0.55), rng.range(-0.15, 0.15));
    if (fill === 1) coil(rng.range(0.15, 0.3) * L2, top, D2 / 4, 0.09);
    const coils = fill === 1 ? rng.int(2, 3) : 1;
    const cx = rng.range(-0.25, -0.1) * L2;
    for (let i = 0; i < coils; i++) coil(cx + rng.range(-0.02, 0.02), low + i * 0.05, rng.range(-0.03, 0.03), 0.11 - i * 0.012);
    if (fill === 1) add(buildBlock([0.5, 0.08, 0.14], [rng.range(0.1, 0.2) * L2, low + 0.04, rng.range(-0.1, 0.1)], [0, rng.range(-0.2, 0.2), 0]), (x, y) => y > low + 0.07 ? -0.1 : -0.3);
  }
  function buildHeavy() {
    const { L: L2, D: D2, r } = S;
    const deck = S.shelves[0];
    const w = 0.08;
    const axleX = L2 / 2 - 0.32;
    for (const sz of [-1, 1]) metal.push([withTone(buildBlock([L2 - 0.1, 0.1, 0.08], [0, deck - 0.11, sz * (D2 / 2 - 0.14)]), -0.05), FIXED3]);
    for (const x of [-L2 / 2 + 0.1, 0, L2 / 2 - 0.1]) metal.push([withTone(buildBlock([0.08, 0.06, D2 - 0.2], [x, deck - 0.09, 0]), -0.15), FIXED3]);
    for (const sx of [-1, 1]) {
      metal.push([withTone(beam([sx * axleX, r, -D2 / 2 - 0.02], [sx * axleX, r, D2 / 2 + 0.02], 0.04, 0.04), -0.2), FIXED3]);
      for (const sz of [-1, 1]) metal.push([withTone(buildBlock([0.1, deck - 0.16 - r + 0.02, 0.05], [sx * axleX, (deck - 0.16 + r) / 2, sz * (D2 / 2 - 0.14)]), -0.1), FIXED3]);
    }
    const planks = 6;
    const pw = D2 / planks;
    const wear = rng.range(-0.05, 0.05);
    for (let i = 0; i < planks; i++) {
      const z = -D2 / 2 + (i + 0.5) * pw;
      const len = L2 - (rng.chance(0.3) ? rng.range(0.02, 0.06) : 0);
      const t = (i % 2 ? 0.12 : -0.08) + rng.range(-0.05, 0.05) + wear;
      wood.push([withTone(buildBlock([len, 0.06, pw - 6e-3], [rng.range(-0.01, 0.01), deck - 0.03, z]), (x, y, zz, nx, ny) => t + (ny > 0.5 ? 0 : -0.15)), FIXED3]);
    }
    const joints = [];
    for (let i = 1; i < planks; i++) joints.push({ position: [0, deck + 15e-4, -D2 / 2 + i * pw], size: [L2 - 0.04, PX * 0.3], normal: [0, 1, 0], tone: -0.8 });
    wood.push([buildQuads(joints), FIXED3]);
    for (const x of [-L2 / 2 + 0.16, L2 / 2 - 0.16]) {
      metal.push([withTone(buildBlock([0.06, 0.012, D2 + 0.02], [x, deck + 6e-3, 0]), 0.15), FIXED3]);
      for (let i = 0; i < planks; i++) metal.push([withTone(buildBlock([PX * 0.45, 8e-3, PX * 0.45], [x, deck + 0.016, -D2 / 2 + (i + 0.5) * pw]), 0.45), FIXED3]);
    }
    let part = 0;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addWheel(new THREE30.Vector3(sx * axleX, r, sz * (D2 / 2 + 0.07)), r, w, part++, 6);
    const pivot = new THREE30.Vector3(L2 / 2 - 0.02, r + 0.12, 0);
    const length = 1;
    for (const sz of [-1, 1]) {
      metal.push([withTone(beam([pivot.x, pivot.y, sz * 0.22], [pivot.x + length - 0.12, pivot.y, sz * 0.03], 0.04, 0.035), sz < 0 ? 0.05 : -0.05), DRAWBAR]);
      metal.push([withTone(plain(new THREE30.CylinderGeometry(0.03, 0.03, 0.06, 8)).rotateX(Math.PI / 2).translate(pivot.x, pivot.y, sz * 0.22), 0.2), DRAWBAR]);
    }
    metal.push([withTone(beam([pivot.x + length - 0.14, pivot.y, 0], [pivot.x + length - 0.06, pivot.y, 0], 0.05, 0.04), 0), DRAWBAR]);
    const loop = buildLathe([[0.045, -0.012], [0.07, -0.012], [0.07, 0.012], [0.045, 0.012]], { segments: 10, facets: true });
    metal.push([withTone(loop.translate(pivot.x + length, pivot.y, 0), 0.25), DRAWBAR]);
    heavyPivot.copy(pivot);
    heavyTip.set(pivot.x + length, pivot.y, 0);
    if (!fill) return;
    const ix = rng.range(0.1, 0.35), iz = rng.range(-0.15, 0.15);
    const ingot = (x, y, z, yaw) => metal.push([withTone(buildBlock([0.3, 0.07, 0.11], [x, y + 0.035, z], [0, yaw, 0], { taper: 0.2 }), (xx, yy, zz, nx, ny) => ny > 0.5 ? 0.25 : 0.05), FIXED3]);
    const layers = fill === 1 ? 3 : 2;
    for (let l = 0; l < layers; l++) {
      const n = 3 - l;
      for (let i = 0; i < n; i++) ingot(ix + rng.range(-0.01, 0.01), deck + l * 0.07, iz + (i - (n - 1) / 2) * 0.13, (l % 2 ? Math.PI / 2 : 0) + rng.range(-0.06, 0.06));
    }
    const gx = rng.range(0.5, 0.62), gz = rng.range(-0.18, 0.18);
    const blank = plain(new THREE30.CylinderGeometry(0.2, 0.2, 0.06, 14));
    metal.push([withTone(blank.translate(gx, deck + 0.03, gz), (x, y, z) => y > deck + 0.05 ? Math.hypot(x - gx, z - gz) < 0.06 ? 0.4 : 0.15 : -0.1), FIXED3]);
    if (fill === 1) {
      const cx = rng.range(-0.55, -0.35), cz = rng.range(-0.08, 0.08), yaw = rng.range(-0.15, 0.15);
      const size = [0.6, 0.45, 0.48];
      wood.push([withTone(buildBlock(size, [cx, deck + size[1] / 2, cz], [0, yaw, 0]), (x, y, z, nx, ny) => ny > 0.5 ? 0.15 : 0.02), FIXED3]);
      for (const t of [-0.18, 0.18]) {
        const band = buildBlock([0.045, size[1] + 0.012, size[2] + 0.012], [t, 0, 0]);
        band.rotateY(yaw).translate(cx, deck + size[1] / 2, cz);
        metal.push([withTone(band, 0.1), FIXED3]);
      }
    }
  }
  const group = new THREE30.Group();
  group.name = meta63.name;
  const metalMerged = mergeParts(metal);
  const metalMesh = new THREE30.Mesh(metalMerged.geometry, metalMaterial(heavy ? METALS.castIron : METALS.patinatedBronze, { id: 30, tone: true }));
  metalMesh.name = "frame";
  metalMesh.castShadow = true;
  metalMesh.receiveShadow = true;
  group.add(metalMesh);
  const rigs = [createRigidParts(metalMerged.geometry, metalMerged.partOf, 7)];
  if (wood.length) {
    const woodMerged = mergeParts(wood);
    const woodMesh = new THREE30.Mesh(woodMerged.geometry, createToonMaterial({ ramp: WOODS.blackenedOak.ramp, ink: WOODS.blackenedOak.ink, steps: [0.28, 0.5, 0.76], tone: true, crease: true, id: 31 }));
    woodMesh.name = "planks";
    woodMesh.castShadow = true;
    woodMesh.receiveShadow = true;
    group.add(woodMesh);
    rigs.push(createRigidParts(woodMerged.geometry, woodMerged.partOf, 7));
  }
  if (glow2.length) {
    const colors = p.model === "cassettes" ? COLORS.map((c) => [DATA_GLOWS[c], 2]) : [["amber", 2]];
    const glowMesh = new THREE30.Mesh(mergeParts(glow2.map((g) => [g, FIXED3])).geometry, glowMixMaterial(colors, { id: 40 }));
    glowMesh.name = "lights";
    group.add(glowMesh);
  }
  const swivel = [rng.range(-Math.PI, Math.PI), rng.range(-Math.PI, Math.PI)];
  const tmp = new THREE30.Matrix4();
  const turnAbout = (m, point, rotation) => m.multiply(tmp.makeTranslation(point.x, point.y, point.z)).multiply(rotation).multiply(tmp.makeTranslation(-point.x, -point.y, -point.z));
  const rot = new THREE30.Matrix4();
  const cart = {
    distance: 0,
    drawbar: 0,
    handle: heavy ? new THREE30.Vector3() : new THREE30.Vector3(-S.L / 2 - 0.07, S.handle, 0),
    /** Le chariot a avancé de `d` m le long de son x local : les roues tournent, les roulettes suivent la marche. */
    roll(d) {
      cart.distance += d;
      if (d > 0) swivel.fill(0);
      else if (d < 0) swivel.fill(Math.PI);
      update();
    },
    /** Timon du chariot lourd : 0 = horizontal, négatif = vers le sol, positif = relevé (radians). */
    setDrawbar(angle) {
      cart.drawbar = angle;
      update();
    }
  };
  function update() {
    for (const rig of rigs) {
      for (const { A, r, part, caster } of wheels) {
        const m = rig.matrices[part].identity();
        if (caster) turnAbout(m, caster.pivot, rot.makeRotationY(swivel[caster.part - 4]));
        turnAbout(m, A, rot.makeRotationZ(-cart.distance / r));
        if (caster) turnAbout(rig.matrices[caster.part].identity(), caster.pivot, rot.makeRotationY(swivel[caster.part - 4]));
      }
      if (heavy) turnAbout(rig.matrices[DRAWBAR].identity(), heavyPivot, rot.makeRotationZ(cart.drawbar));
      rig.apply();
    }
    if (heavy) cart.handle.copy(heavyTip).sub(heavyPivot).applyAxisAngle(new THREE30.Vector3(0, 0, 1), cart.drawbar).add(heavyPivot);
  }
  cart.distance = rng.range(0, 3);
  if (heavy) {
    const down = -Math.asin(Math.min(1, (heavyPivot.y - 0.07) / heavyTip.distanceTo(heavyPivot)));
    cart.drawbar = p.drawbar === "up" ? 1.38 + rng.range(-0.08, 0.04) : down + rng.range(0, 0.04);
  }
  update();
  group.userData.cart = cart;
  group.userData.surfaces = S.shelves.map((y) => ({ y, size: [S.L - 0.06, S.D - 0.06], center: [0, 0] }));
  group.userData.surface = group.userData.surfaces[group.userData.surfaces.length - 1];
  group.userData.asset = { id: meta63.id, params: p };
  return group;
}

// src/assets/props/machines/lever-desk.js
var lever_desk_exports = {};
__export(lever_desk_exports, {
  create: () => create64,
  dispose: () => disposeObject,
  meta: () => meta64,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE31 from "three";
var MODELS12 = { check: "V\xE9rification (Sas)", guard: "Poste de garde (galerie)", reader: "Lecteur d'\xE9tude (salle 2)" };
var CASSETTE = { empty: "Fente vide", loaded: "Cassette engag\xE9e (lueur cyan)" };
var params29 = {
  seed: seedParam("Change les leviers abaiss\xE9s, les aiguilles, les glyphes de la plaque, la page du registre, l'usure."),
  model: choiceParam("Mod\xE8le", MODELS12, "Pupitre de v\xE9rification du Sas, poste de garde de la galerie, ou lecteur de cassette de la salle 2."),
  lights: numberParam("Salles ouvertes", 3, 0, 10, "Poste de garde : nombre de voyants ambre allum\xE9s (un par salle d'\xE9tude ouverte).", { step: 1 }),
  cassette: choiceParam("Cassette", CASSETTE, "Lecteur : fente vide, ou cassette engag\xE9e (la fente luit en cyan).")
};
var meta64 = {
  id: "props/machines/lever-desk",
  name: "Pupitre \xE0 leviers",
  nameEn: "Lever desk",
  category: "props",
  subcategory: "machines",
  description: "Pupitre inclin\xE9 du Complexe : leviers de laiton, cadrans ronds, plaque grav\xE9e de glyphes, sur un pi\xE8tement. Pupitre de v\xE9rification du Sas (8 leviers, 4 cadrans), poste de garde de la galerie (registre de cuir, 10 voyants ambre, un par salle ouverte) ou lecteur d'\xE9tude de la salle 2 (fente \xE0 cassette qui luit en cyan, volants, lentille, galvanom\xE8tres). Leviers, voyants et fente pilotables. Fiches SAS-08, GAL-09, E2-01.",
  tags: [
    "pupitre",
    "console",
    "leviers",
    "cadrans",
    "voyants",
    "registre",
    "lecteur",
    "cassette",
    "galvanom\xE8tre",
    "laiton",
    "le complexe",
    "complexe",
    "ancien-tech",
    "machine",
    "commande",
    "pilotable",
    "int\xE9rieur",
    "lever desk",
    "control desk",
    "levers",
    "gauges",
    "indicator lights",
    "ledger",
    "tape reader",
    "brass",
    "ancient complex",
    "ancient-tech",
    "control",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre ; l'op\xE9rateur se tient c\xF4t\xE9 +z, face au plan inclin\xE9",
  footprint: { radius: 0.7, height: 1.35 },
  animated: ["desk"],
  params: params29,
  variants: variantsOf("model", params29.model)
};
function create64(given = {}) {
  const p = resolveParams(meta64.params, given);
  const rng = createRng(p.seed * 7919 + 59);
  const model = p.model;
  const reader = model === "reader";
  const [W4, Dp, Ht] = reader ? [0.8, 0.5, 1] : model === "guard" ? [1, 0.5, 1.1] : [1, 0.5, 1.2];
  const tilt = THREE31.MathUtils.degToRad(reader ? 25 : 20);
  const baseParts = [];
  const metalParts = [];
  const glowParts = [];
  const footH = Ht - 0.25;
  if (!reader) {
    baseParts.push(withTone(buildBlock([W4 - 0.14, 0.08, Dp - 0.08], [0, 0.04, 0]), -0.25));
    baseParts.push(withTone(buildBlock([W4 - 0.22, footH - 0.16, Dp - 0.16], [0, 0.08 + (footH - 0.16) / 2, -0.02]), rng.range(-0.06, 0.06)));
    baseParts.push(withTone(buildBlock([W4 - 0.12, 0.08, Dp - 0.06], [0, footH - 0.04, 0]), 0.1));
    baseParts.push(withTone(buildBlock([W4 - 0.24, PX, 0.01], [0, footH * 0.5, Dp / 2 - 0.096]), -0.7));
  } else {
    baseParts.push(withTone(buildBlock([W4 - 0.06, footH - 0.1, Dp - 0.1], [0, 0.1 + (footH - 0.1) / 2, 0]), (x, y) => y > footH - 0.05 ? 0.1 : 0));
    for (let k = 0; k < 3; k++) baseParts.push(withTone(buildBlock([W4 - 0.1, PX * 0.4, 0.01], [0, 0.25 + k * 0.17, Dp / 2 - 0.045]), -0.5));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) metalParts.push(withTone(buildBlock([0.05, 0.1, 0.05], [sx * (W4 / 2 - 0.05), 0.05, sz * (Dp / 2 - 0.06)]), -0.1));
    metalParts.push(withTone(buildBlock([W4, 0.03, Dp - 0.06], [0, footH - 0.015, 0]), 0.1));
  }
  const deskDepth = Dp + 0.04;
  const backH = deskDepth * Math.sin(tilt) + 0.08;
  const center = new THREE31.Vector3(0, footH + 0.04 + backH / 2, 0.02);
  const n = new THREE31.Vector3(0, Math.cos(tilt), Math.sin(tilt));
  const v = new THREE31.Vector3(0, Math.sin(tilt), -Math.cos(tilt));
  const at = (u, w, lift = 0) => center.clone().add(new THREE31.Vector3(u, 0, 0)).addScaledVector(v, w).addScaledVector(n, lift);
  metalParts.push(withTone(buildBlock([W4, 0.08, deskDepth], [0, footH + 0.04, 0.02]), -0.2));
  const slab = buildBlock([W4, 0.04, deskDepth / Math.cos(tilt) * 0.98], [0, 0, 0]);
  slab.rotateX(tilt);
  slab.translate(center.x, center.y, center.z);
  metalParts.push(withTone(slab, -0.32));
  const zf = center.z + deskDepth / 2 - 0.02, zb = center.z - deskDepth / 2 + 0.02, hx = W4 / 2 - 0.01;
  const fill = plain(buildPrism([[-hx, zb], [hx, zb], [hx, zf], [-hx, zf]], footH + 0.04, (x, z) => center.y + (center.z - z) * Math.tan(tilt) - 0.025));
  metalParts.push(withTone(fill, -0.3));
  const halfV = deskDepth / Math.cos(tilt) * 0.47;
  for (const s of [-1, 1]) metalParts.push(withTone(beam(at(s * (W4 / 2 - PX / 2), -halfV, 0.03), at(s * (W4 / 2 - PX / 2), halfV, 0.03), PX, PX * 0.8, 0, n), 0.2));
  metalParts.push(withTone(beam(at(-W4 / 2, -halfV, 0.03), at(W4 / 2, -halfV, 0.03), PX, PX * 0.8, 0, n), 0.3));
  const plate2 = (u, w, width, height) => {
    const m = faceMatrix(at(u, w, 0.021), n);
    const g = buildBlock([width, height, 8e-3], [0, 0, 4e-3]);
    g.applyMatrix4(m);
    metalParts.push(withTone(g, 0.35));
    const strip = glyphStrip(rng, { length: width - 0.04, rows: 2, pixel: PX * 0.5, depth: 4e-3 });
    strip.translate(0, -PX * 0.5, 8e-3);
    strip.applyMatrix4(m);
    metalParts.push(withTone(strip, -0.9));
  };
  const leverParts = [];
  const levers = [];
  const addLever = (u, w, length) => {
    const index = levers.length;
    const down = rng.chance(0.5);
    const l = lever({ length, angle: 1.15, position: at(u, w, 0.02), normal: n, width: PX * 0.7 });
    const geometry = mergeToned([withTone(l.rod, 0.1), withTone(l.knob, 0.35)]);
    levers.push({ index, down, pivot: at(u, w, 0.02), geometry });
    leverParts.push(geometry);
    const m = faceMatrix(at(u, w - length * 0.3, 0.021), n);
    const g = buildBlock([PX * 0.8, length * 0.8, 4e-3], [0, 0, 0]);
    g.applyMatrix4(m);
    metalParts.push(withTone(g, -0.9));
  };
  const addDial = (u, w, radius, ticks = 6) => {
    const d = dial({ radius, position: at(u, w, 0.02), normal: n, ticks, needle: rng.range(-2.2, 2.2), depth: PX * 0.3 });
    metalParts.push(withTone(d.face, 0.6), withTone(d.marks, -1));
    metalParts.push(withTone(orient(ring({ radius, height: PX * 0.4, thickness: PX * 0.4, segments: 10 }), at(u, w, 0.02), n), -0.2));
  };
  const lights = [];
  let slot = null;
  if (model === "check") {
    plate2(0, halfV - 0.07, 0.42, 0.08);
    for (let i = 0; i < 4; i++) addDial(-W4 * 0.36 + i * W4 * 0.24, halfV * 0.4, PX * 1.7);
    for (let i = 0; i < 8; i++) addLever(-W4 * 0.4 + i * (W4 * 0.8 / 7), -halfV * 0.45, PX * 4);
  } else if (model === "guard") {
    plate2(W4 * 0.25, halfV - 0.06, 0.3, 0.07);
    const m = faceMatrix(at(-W4 * 0.18, 0, 0.02), n, rng.range(-0.15, 0.15));
    const cover3 = withTone(buildBlock([0.46, 0.32, 0.02], [0, 0, 0.01]), -0.6);
    cover3.applyMatrix4(m);
    baseParts.push(cover3);
    for (const s of [-1, 1]) {
      const page = withTone(buildBlock([0.2, 0.28, 0.012], [s * 0.112, 0, 0.025], [0, s * 0.06, 0]), 0.6);
      page.applyMatrix4(m);
      baseParts.push(page);
      const lines = rng.int(4, 7);
      for (let k = 0; k < lines; k++) {
        const ln = withTone(buildBlock([rng.range(0.08, 0.16), PX * 0.4, 4e-3], [s * 0.112 - 0.02, 0.1 - k * 0.04, 0.033]), -0.3);
        ln.applyMatrix4(m);
        baseParts.push(ln);
      }
    }
    for (let i = 0; i < 10; i++) {
      const pos = at(W4 * 0.04 + i * 0.042, halfV * 0.3, 0.03);
      const g = bulb({ radius: PX * 0.75, position: [pos.x, pos.y, pos.z], segments: 4 });
      lights.push({ start: 0, count: g.attributes.position.count, geometry: g });
      glowParts.push(g);
      metalParts.push(withTone(orient(ring({ radius: PX * 0.55, height: PX * 0.3, thickness: PX * 0.3, segments: 6 }), at(W4 * 0.04 + i * 0.042, halfV * 0.3, 0.02), n), -0.3));
    }
    for (let i = 0; i < 4; i++) addLever(W4 * 0.1 + i * 0.09, -halfV * 0.45, PX * 4);
  } else {
    const m = faceMatrix(at(0, halfV * 0.05, 0.02), n);
    for (const [sx, sy, px, py] of [[0.35, PX, 0, 0.085], [0.35, PX, 0, -0.085], [PX, 0.17, 0.175, 0], [PX, 0.17, -0.175, 0]]) {
      const g = withTone(buildBlock([sx, sy, 0.04], [px, py, 0.02]), 0.2);
      g.applyMatrix4(m);
      metalParts.push(g);
    }
    const slotGeometry = buildBlock([0.31, 0.15, 0.01], [0, 0, 0.012]);
    slotGeometry.applyMatrix4(m);
    slot = slotGeometry;
    glowParts.push(slotGeometry);
    for (const s of [-1, 1]) {
      const c = at(s * 0.3, -halfV * 0.5, 0.03);
      metalParts.push(withTone(orient(ring({ radius: PX * 1.6, height: PX * 0.6, thickness: PX * 0.6, segments: 10 }), c, n), 0.15));
      metalParts.push(withTone(beam(c.clone().addScaledVector(n, -0.02), c.clone().addScaledVector(n, 0.03), PX, PX), 0));
    }
    const lens = at(0, -halfV * 0.55, 0.02);
    metalParts.push(withTone(orient(plain(new THREE31.CylinderGeometry(0.05, 0.06, 0.07, 10)), lens.clone().addScaledVector(n, 0.035), n), -0.1));
    const lensGlass = orient(plain(new THREE31.CylinderGeometry(0.035, 0.035, 0.01, 10)), lens.clone().addScaledVector(n, 0.072), n);
    glowParts.push(lensGlass);
    const boxCenter = at(0, halfV - 0.04, 0).add(new THREE31.Vector3(0, 0.1, 0));
    metalParts.push(withTone(buildBlock([W4 * 0.7, 0.22, 0.08], [boxCenter.x, boxCenter.y - 0.02, boxCenter.z - 0.02]), -0.45));
    for (let i = 0; i < 3; i++) {
      const d = dial({ radius: PX * 1.5, position: [boxCenter.x - 0.17 + i * 0.17, boxCenter.y + 0.01, boxCenter.z + 0.021], normal: [0, 0.25, 1], ticks: 5, needle: rng.range(-1.2, 1.2), depth: PX * 0.3 });
      metalParts.push(withTone(d.face, 0.6), withTone(d.marks, -1));
    }
  }
  const glowColors = [...glowLevels("amber").slice(0, 3), glowLevels("cyan")[0], glowLevels("cyan")[3]];
  const AMBER_OFF = 0, AMBER_ON = 2, CYAN_OFF = 3, CYAN_ON = 4;
  let glowGeometry = null;
  if (glowParts.length) {
    for (const g of glowParts) withShade(g, g === slot || glowParts.indexOf(g) >= lights.length ? CYAN_OFF : AMBER_OFF, glowColors.length);
    glowGeometry = mergeToned(glowParts);
  }
  let cursor = 0;
  const ranges = glowParts.map((g) => {
    const r = { start: cursor, count: g.attributes.position.count };
    cursor += r.count;
    return r;
  });
  const shade = glowGeometry?.attributes.aShade;
  const setRange = (r, value) => {
    for (let k = r.start; k < r.start + r.count; k++) shade.setX(k, (value + 0.5) / glowColors.length);
    shade.needsUpdate = true;
  };
  const group = new THREE31.Group();
  group.name = meta64.name;
  const baseMaterial = reader ? createToonMaterial({ ramp: WOODS.blackenedOak.ramp, ink: WOODS.blackenedOak.ink, steps: [0.32, 0.55, 0.8], tone: true, crease: true, id: 20 }) : stoneMaterial(STONES.smoked, { seed: rng.int(0, 96), id: 20, grain: 0.07 });
  const base = new THREE31.Mesh(mergeToned(baseParts), baseMaterial);
  base.name = "base";
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);
  const metalGeometry = mergeToned([...metalParts, ...leverParts]);
  const metal = new THREE31.Mesh(metalGeometry, metalMaterial(reader ? METALS.patinatedBronze : METALS.blackenedBrass, { id: 30, tone: true }));
  metal.name = "desk";
  metal.castShadow = true;
  metal.receiveShadow = true;
  group.add(metal);
  if (glowGeometry) {
    const glow2 = new THREE31.Mesh(glowGeometry, glowMixMaterial(glowColors, { id: 40 }));
    glow2.name = "lights";
    group.add(glow2);
  }
  const position = metalGeometry.attributes.position;
  const normal = metalGeometry.attributes.normal;
  let start = metalParts.reduce((sum, g) => sum + g.attributes.position.count, 0);
  const basePos = position.array.slice();
  const baseNormal = normal.array.slice();
  const axis = new THREE31.Vector3(1, 0, 0);
  const rot = new THREE31.Matrix4();
  const tmp = new THREE31.Vector3();
  for (const l of levers) {
    l.start = start;
    l.count = l.geometry.attributes.position.count;
    start += l.count;
  }
  const poseLever = (l) => {
    rot.makeRotationAxis(axis, l.down ? 0.75 : 0);
    for (let k = l.start; k < l.start + l.count; k++) {
      tmp.fromArray(basePos, k * 3).sub(l.pivot).applyMatrix4(rot).add(l.pivot);
      position.setXYZ(k, tmp.x, tmp.y, tmp.z);
      tmp.fromArray(baseNormal, k * 3).applyMatrix4(rot);
      normal.setXYZ(k, tmp.x, tmp.y, tmp.z);
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
  };
  for (const l of levers) poseLever(l);
  const desk = {
    levers: levers.map((l) => l.down),
    setLever(i, down) {
      const l = levers[i];
      if (!l) return;
      l.down = !!down;
      desk.levers[i] = l.down;
      poseLever(l);
    },
    lights: 0,
    setLights(count) {
      desk.lights = Math.max(0, Math.min(lights.length, Math.round(count)));
      lights.forEach((_, i) => setRange(ranges[i], i < desk.lights ? AMBER_ON : AMBER_OFF));
    },
    cassette: false,
    setCassette(on) {
      desk.cassette = !!on;
      for (let i = lights.length; i < ranges.length; i++) setRange(ranges[i], on ? CYAN_ON : CYAN_OFF);
    }
  };
  if (lights.length) desk.setLights(p.lights);
  if (reader) desk.setCassette(p.cassette === "loaded");
  group.userData.desk = desk;
  group.userData.asset = { id: meta64.id, params: p };
  return group;
}

// src/worlds/ancient-complex-gallery.js
var CORRIDOR = { name: "Couloir de liaison", x0: 19.2, x1: 22.8, z0: -20, z1: -12, h: 4.2 };
var GALLERY = { name: "Grande Galerie", x0: 18.7, x1: 23.3, z0: -68, z1: -20, h: 5.6 };
var ROTUNDA = { name: "Rotonde", x: 21, z: -75, radius: 7, h: 9 };
var HALF_PI = Math.PI / 2;
var AMBER = GLOWS.amber.light;
var WALL_CUT = { rule: "wall", height: -1 };
var VIEW_HIDE = { rule: "view", height: -1 };
var AXIS = 21;
var BAYS = 12;
var bayZ = (k) => GALLERY.z1 - 2 - 4 * k;
var STUDY_DOORS = [
  { bay: 2, side: "w", room: 1 },
  { bay: 5, side: "w", room: 2 },
  { bay: 8, side: "w", room: 3 },
  { bay: 3, side: "e", room: 4 },
  { bay: 8, side: "e", room: 5 }
];
var WINDOWS = [
  { bay: 4, side: "e" },
  { bay: 9, side: "e" }
];
var LAMP_AT = { door: 1.45, plain: 0.6 };
var ROT_WALL = 7.3;
var ROT_H = 7;
var DOOR_R = ROT_WALL * Math.cos(Math.asin(2 / ROT_WALL));
function buildGallery({ id, seed, state, colliders, sources, counts, cutObject: cutObject2, layout: layout2 }) {
  const rng = createRng(seed * 6007 + 313);
  const asleep = state === "asleep";
  const glyphs = asleep ? "dim" : "lit";
  const kit = new InteriorKit(), ceiling = new InteriorKit(), group = new THREE32.Group();
  group.name = { gallery: GALLERY, rotunda: ROTUNDA, corridor: CORRIDOR }[id].name;
  const objects = [];
  const turnY = new THREE32.Vector3(0, 1, 0);
  const worldPoint = (local, x, z, rotY, y = 0) => local.clone().applyAxisAngle(turnY, rotY).add(new THREE32.Vector3(x, y, z));
  const light = (position, color, radius, strength, dust = 4, on = true) => {
    const source = { position, color, radius, strength, dust, on };
    sources.push(source);
    return source;
  };
  const box3 = (x, z, hx, hz) => colliders.add(x, z, hx, hz);
  const SMALL = { castShadow: false };
  const side = (s) => s === "w" ? { x: GALLERY.x0, rotY: HALF_PI, rib: "start", sign: 1 } : { x: GALLERY.x1, rotY: -HALF_PI, rib: "end", sign: -1 };
  const onWall = (s, k, local) => {
    const w = side(s);
    return worldPoint(local, w.x, bayZ(k), w.rotY);
  };
  const WALL4 = { cut: WALL_CUT };
  const SLAB = { castShadow: false };
  if (id !== "rotunda") {
    kit.model("slab", glyph_floor_slab_exports, { variant: "intact", groove: "dark", seed: seed + 301 }, SLAB);
    kit.model("slab-worn", glyph_floor_slab_exports, { variant: "worn", groove: "dark", seed: seed + 302 }, SLAB);
    kit.model("slab-cracked", glyph_floor_slab_exports, { variant: "cracked", groove: "dark", seed: seed + 303 }, SLAB);
    const area = id === "gallery" ? GALLERY : CORRIDOR;
    for (let z = area.z1 - 1; z > area.z0; z -= 2) {
      for (const x of [AXIS - 1, AXIS + 1]) {
        const roll = rng.next();
        kit.place(
          roll < 0.1 ? "slab-cracked" : roll < 0.45 ? "slab-worn" : "slab",
          x,
          z,
          rng.int(0, 3) * HALF_PI,
          -0.2
        );
        counts.slabs += 1;
      }
    }
  }
  if (id === "corridor") {
    kit.model(
      "link-w",
      gallery_bay_exports,
      { seed: seed + 321, model: "link", part: "wall", rib: "start", grime: "stained" },
      WALL4
    );
    kit.model(
      "link-e",
      gallery_bay_exports,
      { seed: seed + 322, model: "link", part: "wall", rib: "end", grime: "dusty" },
      WALL4
    );
    for (const z of [-14, -18]) {
      for (const x of [CORRIDOR.x0, CORRIDOR.x1]) box3(x, z, 0.3, 2);
      kit.place("link-w", CORRIDOR.x0, z, HALF_PI);
      kit.place("link-e", CORRIDOR.x1, z, -HALF_PI);
      counts.walls += 2;
    }
    ceiling.model("vault-link", gallery_bay_exports, { seed: seed + 472, model: "link", part: "vault" }, { castShadow: false });
    for (const z of [-14, -18]) ceiling.place("vault-link", AXIS, z, HALF_PI);
  } else if (id === "gallery") {
    for (const s of ["w", "e"]) {
      const w = side(s);
      kit.model(
        `wall-${s}-dusty`,
        gallery_bay_exports,
        { seed: seed + 331 + w.sign, part: "wall", rib: w.rib, grime: "dusty", glyphs },
        WALL4
      );
      kit.model(
        `wall-${s}-stained`,
        gallery_bay_exports,
        { seed: seed + 341 + w.sign, part: "wall", rib: w.rib, grime: "stained", glyphs },
        WALL4
      );
      kit.model(
        `wall-${s}-bay`,
        gallery_bay_exports,
        { seed: seed + 351 + w.sign, part: "wall", rib: w.rib, grime: "clean", opening: "door", glyphs },
        WALL4
      );
    }
    const openings = new Set([...STUDY_DOORS, ...WINDOWS].map((d) => `${d.side}${d.bay}`));
    for (let k = 0; k < BAYS; k++) {
      for (const s of ["w", "e"]) {
        const w = side(s);
        const key = openings.has(`${s}${k}`) ? `wall-${s}-bay` : rng.chance(0.6) ? `wall-${s}-dusty` : `wall-${s}-stained`;
        kit.place(key, w.x, bayZ(k), w.rotY);
        if (STUDY_DOORS.some((d) => d.side === s && d.bay === k)) {
          for (const sign of [-1, 1]) box3(w.x, bayZ(k) + sign * 1.35, 0.3, 0.65);
        } else box3(w.x, bayZ(k), 0.3, 2);
        counts.walls += 1;
      }
    }
    kit.model("end", glyph_wall_exports, { seed: seed + 361, variant: "plain", height: 4, width: 1, glyphs }, WALL4);
    for (const x of [GALLERY.x0 + 0.3, GALLERY.x1 - 0.3]) kit.place("end", x, GALLERY.z1 - 0.02, Math.PI);
    for (const d of STUDY_DOORS) {
      const w = side(d.side);
      const door = create5({
        seed: seed * 17 + d.room * 31,
        model: "study",
        number: d.room,
        height: 4,
        state: "closed",
        glyphs
      });
      door.position.set(w.x, 0, bayZ(d.bay));
      door.rotation.y = w.rotY;
      cutObject2(door);
      group.add(door);
      {
        const gate = door.userData.door;
        colliders.add(w.x, bayZ(d.bay), 0.3, 0.7, () => gate.blocking);
      }
      objects.push(door);
      counts.doors += 1;
      const plaqueKey = "plaque";
      kit.model(
        plaqueKey,
        glyph_plaque_exports,
        { seed: seed + 371, model: "direction", arrow: "none", height: 1.75 },
        { cut: WALL_CUT }
      );
      const anchor = new THREE32.Vector3(-1.45, 0, 0.31);
      const p = onWall(d.side, d.bay, anchor);
      kit.place(plaqueKey, p.x, p.z, w.rotY);
    }
    kit.model(
      "window",
      observation_window_exports,
      { seed: seed + 381, model: "standard", shutters: "closed", glyphs, height: 4 },
      WALL4
    );
    for (const win of WINDOWS) {
      const w = side(win.side);
      kit.place("window", w.x, bayZ(win.bay), w.rotY);
    }
    const lampOn = kit.model(
      "lamp-on",
      filament_lamp_exports,
      { seed: seed + 391, mount: "wall", height: 2.6, state: "lit" },
      { cut: WALL_CUT }
    );
    kit.model(
      "lamp-off",
      filament_lamp_exports,
      { seed: seed + 391, mount: "wall", height: 2.6, state: "off" },
      { cut: WALL_CUT }
    );
    for (let k = 0; k < BAYS; k++) {
      const s = k % 2 ? "e" : "w";
      const w = side(s);
      const p = onWall(s, k, new THREE32.Vector3(openings.has(`${s}${k}`) ? LAMP_AT.door : LAMP_AT.plain, 0, 0.3));
      const lit5 = !asleep || k % 2 === 0;
      kit.place(lit5 ? "lamp-on" : "lamp-off", p.x, p.z, w.rotY);
      const at = worldPoint(lampOn.userData.lightPoint ?? new THREE32.Vector3(0, 2.6, 0.2), p.x, p.z, w.rotY);
      if (lit5) light(at.add(new THREE32.Vector3(0, -0.3, 0)), AMBER, 3.6, 0.6, 3);
      counts.lamps += 1;
    }
    const desk = create64({ seed: seed + 401, model: "guard", lights: 0 });
    desk.position.set(GALLERY.x0 + 0.95, 0, -23.2);
    desk.rotation.y = HALF_PI;
    group.add(desk);
    objects.push(desk);
    box3(GALLERY.x0 + 0.95, -23.2, 0.3, 0.55);
    kit.model("bench", stone_bench_exports, { seed: seed + 411, model: "gallery" }, SMALL);
    kit.place("bench", GALLERY.x1 - 0.55, bayZ(6), -HALF_PI);
    box3(GALLERY.x1 - 0.55, bayZ(6), 0.25, 0.65);
    kit.place("bench", GALLERY.x0 + 0.55, bayZ(10), HALF_PI);
    box3(GALLERY.x0 + 0.55, bayZ(10), 0.25, 0.65);
    kit.model("cart", complex_cart_exports, { seed: seed + 421, model: "instruments", load: "half" }, SMALL);
    kit.place("cart", GALLERY.x1 - 0.85, -50.6, 0.08);
    box3(GALLERY.x1 - 0.85, -50.6, 0.35, 0.65);
    counts.furniture += 5;
    ceiling.model("vault", gallery_bay_exports, { seed: seed + 471, part: "vault" }, { castShadow: false });
    for (let k = 0; k < BAYS; k++) ceiling.place("vault", AXIS, bayZ(k), HALF_PI);
  } else {
    kit.model(
      "rosette",
      rotunda_floor_exports,
      { seed: seed + 311, model: "rosette", radius: ROTUNDA.radius, doors: 6, wear: "worn", glyphs },
      SLAB
    );
    kit.place("rosette", ROTUNDA.x, ROTUNDA.z, 0, -0.25);
    kit.model(
      "rot-wall",
      glyph_wall_exports,
      { seed: seed + 431, variant: "plain", height: ROT_H, width: 3.5, curve: ROT_WALL, glyphs },
      WALL4
    );
    for (let i = 0; i < 6; i++) {
      const az = i / 6 * Math.PI * 2;
      const gap = az + Math.PI / 6;
      kit.place("rot-wall", ROTUNDA.x + Math.sin(gap) * ROT_WALL, ROTUNDA.z + Math.cos(gap) * ROT_WALL, gap + Math.PI);
      counts.walls += 1;
      const south = i === 0;
      const door = create5({
        seed: seed * 23 + i * 41,
        model: south ? "double" : "link",
        height: ROT_H,
        state: "closed",
        number: [0, 7, 9, 10, 8, 6][i] || 1,
        glyphs
      });
      door.position.set(ROTUNDA.x + Math.sin(az) * DOOR_R, 0, ROTUNDA.z + Math.cos(az) * DOOR_R);
      door.rotation.y = az + Math.PI;
      cutObject2(door);
      group.add(door);
      objects.push(door);
      counts.doors += 1;
    }
    kit.model(
      "column",
      glyph_column_exports,
      { seed: seed + 441, shape: "fluted", height: ROT_H, diameter: 0.8, flutes: 12, glyphs },
      { cut: VIEW_HIDE, castShadow: true }
    );
    for (let i = 0; !layout2 && i < 12; i++) {
      const az = (15 + 30 * i) * Math.PI / 180;
      const x = ROTUNDA.x + Math.sin(az) * 5.7, z = ROTUNDA.z + Math.cos(az) * 5.7;
      kit.place("column", x, z, az);
      box3(x, z, 0.42, 0.42);
    }
    kit.model("bench", stone_bench_exports, { seed: seed + 451, model: "gallery" }, SMALL);
    for (const deg of [32, -32]) {
      const az = deg * Math.PI / 180;
      const x = ROTUNDA.x + Math.sin(az) * 6.45, z = ROTUNDA.z + Math.cos(az) * 6.45;
      kit.place("bench", x, z, az + Math.PI);
      box3(x, z, 0.5, 0.5);
    }
    counts.furniture += 14;
    const chandelier = kit.model(
      "chandelier",
      filament_chandelier_exports,
      { seed: seed + 461, model: "rotunda", height: 4.2, chain: ROT_H - 4.2, state: asleep ? "dim" : "lit" },
      { cut: VIEW_HIDE }
    );
    kit.place("chandelier", ROTUNDA.x, ROTUNDA.z, 0);
    const lp = chandelier.userData.lightPoint ?? new THREE32.Vector3(0, 4.2, 0);
    light(
      new THREE32.Vector3(ROTUNDA.x + lp.x, lp.y - 1.2, ROTUNDA.z + lp.z),
      AMBER,
      asleep ? 4 : 7,
      asleep ? 0.45 : 0.75,
      10
    );
    counts.lamps += 1;
    ceiling.model(
      "cupola",
      vault_shell_exports,
      { seed: seed + 481, shape: "dome", radius: ROT_WALL - 0.3, rise: 2.5, ribs: 12, view: "full", glyphs },
      { castShadow: false }
    );
    ceiling.place("cupola", ROTUNDA.x, ROTUNDA.z, 0, ROT_H);
  }
  for (const z of id === "corridor" ? [-12, -20] : id === "gallery" ? [-20, -68] : []) {
    const door = create5({ model: "double", height: z === -68 ? ROT_H : 5.7, state: "closed", seed });
    door.position.set(AXIS, 0, z);
    cutObject2(door);
    group.add(door);
    objects.push(door);
    counts.doors++;
    box3(AXIS - 1.77, z, 0.27, 0.3);
    box3(AXIS + 1.77, z, 0.27, 0.3);
    colliders.add(AXIS, z, 1.5, 0.3, () => door.userData.door.blocking);
  }
  kit.build();
  group.add(kit.group);
  ceiling.build();
  return {
    group,
    ceiling: ceiling.group,
    stats: () => kit.stats(),
    update() {
      kit.update();
    },
    dispose() {
      kit.dispose();
      ceiling.dispose();
      for (const object of objects) {
        object.traverse((child) => {
          child.geometry?.dispose();
          child.material?.userData?.depthMaterial?.dispose();
          child.material?.dispose?.();
        });
      }
      group.clear();
    }
  };
}
var hallTour = () => [
  { x: AXIS, z: -10.6, pass: true },
  { x: AXIS, z: -13.5, pass: true, gallery: true },
  { x: AXIS, z: -22.5, pass: true },
  ...[2, 5].flatMap((bay, i) => [
    { x: 20.4, z: bayZ(bay) },
    { x: 17, z: bayZ(bay), [i ? "cassette" : "key"]: true },
    { x: 20.4, z: bayZ(bay) }
  ]),
  { x: AXIS, z: -46, pass: true },
  { x: 21.4, z: bayZ(8) },
  // entre les portes des salles 3 et 5
  { x: AXIS, z: -66, pass: true },
  { x: AXIS, z: -70.5, pass: true },
  { x: AXIS, z: ROTUNDA.z },
  // sous le lustre
  { x: 23.4, z: -77.6, pass: true },
  { x: AXIS, z: ROTUNDA.z - 5.4 },
  // devant la porte de la salle 10
  { x: 18.6, z: -77.6, pass: true },
  { x: AXIS, z: -70.5, pass: true },
  { x: AXIS, z: -40, pass: true },
  { x: AXIS, z: -14, pass: true },
  { x: AXIS, z: -10.6, pass: true }
];

// src/worlds/ancient-complex-wings.js
var pi = Math.PI;
var half = pi / 2;
var wings = [
  { id: "prism", label: "Le Prisme", width: 9, depth: 9, h: 6, side: 1, z: -54 },
  { id: "hammer", label: "Le Marteau", width: 8, depth: 10, h: 5, side: -1, z: -34 },
  { id: "wake", label: "L\u2019\xC9veil", width: 10, depth: 12, h: 6, side: -1, z: -54 },
  { id: "tree", label: "L\u2019Arbre de M\xE9moire", width: 12, depth: 12, h: 10, ray: 5 },
  { id: "heart", label: "Le C\u0153ur", width: 14, depth: 14, h: 12, ray: 1, rise: 5 },
  { id: "oracle", label: "L\u2019Oracle", width: 20, depth: 20, h: 14, ray: 4, rise: 6 },
  { id: "orrery", label: "L\u2019Orrery", width: 16, depth: 16, h: 14, ray: 2, rise: 7 },
  { id: "gate", label: "La Porte des \xC9toiles", width: 18, depth: 26, h: 14, ray: 3, rise: 6 }
];
function wingPlan(spec, index) {
  const { id, width, depth, ray, side, h, rise = 0 } = spec;
  const w = width / 2, d = depth / 2, round = ray && id !== "gate", wallH = h - rise;
  const yaw = ray ? pi + ray * pi / 3 : side * half, c = Math.cos(yaw), s = Math.sin(yaw);
  const x = ray ? ROTUNDA.x - s * (19 + d) : 21 - side * (2.6 + d), z = ray ? ROTUNDA.z - c * (19 + d) : spec.z;
  const point = (u, v, y = 0) => new THREE33.Vector3(x + c * u + s * v, y, z - s * u + c * v);
  const localX = (X, Z) => c * (X - x) - s * (Z - z), localZ = (X, Z) => s * (X - x) + c * (Z - z);
  const end = d + (ray ? 12 : 0.3);
  const inside = (u, v, r = 0) => id === "heart" && Math.abs(u) < 0.69 - r && v < -6 && v > -11.8 + r || (round ? Math.hypot(u, v) <= w - r : Math.abs(u) <= w - r && Math.abs(v) <= d - r) || Math.abs(u) < (ray ? 1.48 : 0.7) - r && v > d - 1 && v <= end + (ray ? 0.35 : 1e-3);
  const contains = (X, Z) => inside(localX(X, Z), localZ(X, Z));
  return {
    ...spec,
    index,
    w,
    d,
    round,
    wallH,
    yaw,
    x,
    z,
    point,
    localX,
    localZ,
    end,
    inside,
    contains,
    spawn: point(0, d - 1.5)
  };
}
function buildWing(spec, { seed, counts, walk, cutObject: cutObject2, sources, story, link: link2, layout: layout2 }) {
  const wallLight = layout2 ? "lit" : "dim";
  const {
    id,
    index,
    width,
    depth,
    ray,
    h,
    rise = 0,
    w,
    d,
    round,
    wallH,
    yaw,
    x,
    z,
    point,
    localX,
    localZ,
    end,
    inside,
    contains
  } = spec;
  const origin = point(0, 0), group = new THREE33.Group(), decor = new THREE33.Group(), kit = new InteriorKit();
  group.name = spec.label;
  group.position.copy(origin);
  group.rotation.y = yaw;
  group.add(decor, kit.group);
  const updateWorld = group.updateMatrixWorld.bind(group);
  group.updateMatrixWorld = (force) => {
    if (group.visible) updateWorld(force);
  };
  const obstacles = [], gates = [], cuts = { cut: { rule: "wall", height: -1 } }, updates = [];
  const block = (u, v, a, b, top = 2) => obstacles.push({ u, v, a, b, top });
  function put(asset, u = 0, v = 0, params66 = {}, angle = 0, y = 0) {
    const obj = asset.create({ seed: seed + counts.furniture++, ...params66 });
    obj.position.set(u, y, v);
    obj.rotation.y = angle;
    obj.traverse((m) => {
      if (m.isMesh) m.castShadow = asset.meta.subcategory === "artifacts" && m.castShadow;
    });
    decor.add(obj);
    if (obj.userData.walk) {
      const at = point(u, v);
      walk.add(obj.userData.walk, at.x, at.z, yaw + angle, y);
    }
    return obj;
  }
  function light(u, v, y, color, radius, strength) {
    sources.push({ position: point(u, v, y), color, radius, strength, dust: 3, on: true });
  }
  function mesh(geo, material) {
    const m = new THREE33.Mesh(geo, material);
    decor.add(m);
    return m;
  }
  function stone(geo) {
    return mesh(geo, stoneMaterial(STONES.blackBasalt));
  }
  const each = (n, fn, offset = 0) => {
    for (let i = 0; i < n; i++) {
      const a = i * 2 * pi / n + offset;
      fn(Math.sin(a), Math.cos(a), a, i);
    }
  };
  const sides = [-1, 1];
  function wall(u, v, a, length, height = wallH) {
    const n = Math.ceil(length / 4), span = length / n, key = "wall" + span + "-" + height;
    kit.model(key, glyph_wall_exports, { seed, width: span, height, glyphs: wallLight }, cuts);
    for (let i = 0; i < n; i++) {
      const shift = (i + 0.5 - n / 2) * span;
      kit.place(key, u + Math.cos(a) * shift, v - Math.sin(a) * shift, a);
      counts.walls++;
    }
  }
  const gap = ray ? 2 : 1;
  let floor = () => 0;
  const ceiling = new THREE33.Group();
  ceiling.position.copy(point(0, 0, wallH));
  ceiling.rotation.y = yaw;
  function doorAt(v, model, height, angle) {
    const door = put(complex_door_exports, 0, v, { model, height, number: index + 3, state: "closed" }, angle);
    cutObject2(door);
    gates.push({ v, door: door.userData.door });
    counts.doors++;
  }
  if (ray) doorAt(d, "double", wallH, pi);
  else doorAt(end, "study", 4, 0);
  if (link2) {
    group.name = "Liaison \xB7 " + spec.label;
    doorAt(end, "link", 7, 0);
    for (const sign of sides) wall(sign * 1.8, d + 6, -sign * half, 12, 5.5);
    stone(buildBlock([3.06, 0.22, 12.5], [0, -0.11, d + 6]));
    const roof = new THREE33.Mesh(
      buildBlock([3.6, 0.15, 12], [0, 5.5 - wallH, d + 6]),
      stoneMaterial(STONES.blackBasalt)
    );
    ceiling.add(roof);
    kit.model("linkLamp", filament_lamp_exports, { seed, height: 4.7, chain: 0.54 }, { castShadow: false });
    for (const v of [d + 3, d + 9]) {
      kit.place("linkLamp", 0, v);
      light(0, v, 4.4, "#ffa04a", 5, 0.54);
    }
  } else {
    if (round) {
      put(
        rotunda_floor_exports,
        0,
        0,
        { model: id === "heart" || id === "oracle" ? "annular" : "rosette", radius: w },
        0,
        -0.25
      );
      const radius = w + 0.27, start = Math.asin(2 / radius), serviceGap = id === "heart" ? Math.asin(1 / radius) : 0, span = 2 * (pi - start - serviceGap), n = 2 * Math.ceil(radius * span / 7.2);
      kit.model(
        "curve",
        glyph_wall_exports,
        { seed, width: span * radius / n + 0.05, height: wallH, curve: radius, glyphs: wallLight },
        cuts
      );
      for (let j = 0; j < n; j++) {
        const a = start + span * (j + 0.5) / n + (j >= n / 2 ? 2 * serviceGap : 0);
        kit.place("curve", radius * Math.sin(a), radius * Math.cos(a), a + pi);
        counts.walls++;
      }
    } else {
      kit.model("floor", glyph_floor_slab_exports, { seed, groove: layout2 ? "amber" : "dark" }, { castShadow: false });
      const nx = Math.ceil(w), nz = Math.ceil(d), plain2 = [];
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const u = 2 * i + 1 - nx, v = 2 * j + 1 - nz;
          if (id === "gate" && i !== 0 && i !== nx - 1 && i !== 4)
            plain2.push(buildBlock([1.98, 0.2, 1.98], [u, -0.102, v]));
          else kit.place("floor", u, v, 0, -0.2);
          counts.slabs++;
        }
      if (plain2.length) stone(mergeGeometries(plain2));
      wall(0, -d - 0.3, 0, width);
      for (const sign of sides) {
        wall(sign * (w + 0.3), 0, -sign * half, depth);
        wall(sign * (w + gap) / 2, d + 0.3, pi, w - gap);
      }
    }
    const roof = rise ? create3({ shape: round ? "dome" : "barrel", radius: w, length: depth, rise, view: "full", seed }) : new THREE33.Mesh(new THREE33.BoxGeometry(width, 0.12, depth), stoneMaterial(STONES.blackBasalt));
    if (id === "gate") for (const part of roof.children) part.scale.y = rise / w;
    ceiling.add(roof);
    kit.model(
      "lamp",
      filament_lamp_exports,
      { seed, height: wallH - 0.85, chain: 0.62, state: id === "prism" ? "dim" : "lit" },
      { castShadow: false }
    );
    each(
      round ? 8 : 4,
      (a, b, angle) => {
        const u = (w - 1.6) * a, v = (d - 1.6) * b;
        kit.place("lamp", u, v, angle);
        counts.lamps++;
        light(u, v, wallH - 1.2, "#ffb465", 5, id === "prism" ? 0.18 : 0.65);
      },
      pi / 4
    );
    if (ray) {
      kit.model(
        "pillar",
        glyph_column_exports,
        { seed, shape: "fluted", height: wallH, diameter: 0.6, flutes: 12, glyphs: wallLight },
        { cut: { rule: "view", height: -1 } }
      );
      if (round)
        each(
          id === "tree" ? 8 : 12,
          (a, b, angle) => kit.place("pillar", a * (w - 0.2), b * (w - 0.2), angle),
          pi / (id === "tree" ? 8 : 12)
        );
      else
        for (const sign of sides) for (let i = 0; i < 6; i++) kit.place("pillar", sign * 8.78, i * 4.5 - 11.25, half);
    } else if (id !== "wake") {
      kit.model("panel", wall_panel_exports, { seed, model: id === "prism" ? "felt" : "wood" }, cuts);
      for (const sign of sides)
        for (let i = -1; i <= 1; i++) kit.place("panel", sign * (w - 0.08), 2 * i, -sign * half, 0.3);
    }
    const consoleAt = (u, v, model = "record", angle = 0) => {
      put(recording_console_exports, u, v, { model }, angle);
      block(u, v, 0.91, 0.44);
    };
    const ringAt = (model) => put(brass_floor_ring_exports, 0, 0, { model });
    if (id === "prism") {
      cutObject2(put(heavy_curtain_exports, 0, d - 0.1, {}, pi));
      const projector = put(arc_projector_exports, 0, 2.07, { model: "arc", beam: "lens", pitch: -5 }, pi);
      projector.scale.setScalar(0.85);
      block(0, 2.07, 0.41, 0.34);
      put(optical_bench_exports, 0, -0.8);
      block(0, -0.8, 0.25, 2.52);
      put(phase_prism_exports, 0, -0.8, {}, 0, 1.1);
      put(projection_screen_exports, 0, -3.96, { model: "analysis" });
      block(0, -3.96, 1.16, 0.22);
      put(chalk_board_exports, -3, -d + 0.15, {}, 0, 1);
      consoleAt(2.6, -3.75);
      addPrismBeams(decor);
      light(0, 0, 1.32, "#6beeff", 3, 0.94);
    } else if (id === "hammer") {
      ringAt("sound");
      put(strike_arm_exports, 0, -0.78);
      block(0, -0.4, 0.91, 0.98);
      const hammer = put(resonant_hammer_exports, 0, 0, { state: "impact" });
      updates.push(addImpact(decor, hammer));
      put(sand_table_exports, 2.55, -0.56);
      block(2.55, -0.56, 1, 1);
      put(honor_rack_exports, -3.82, 0, {}, half, 1.3);
      consoleAt(0, -4.41);
      for (const sign of sides) {
        put(sensor_tripod_exports, sign * 1.88, 1.96, { model: "mic" }, pi);
        block(sign * 1.88, 1.96, 0.32, 0.32);
      }
    } else if (id === "wake") {
      put(isolation_cage_exports, 0, 0, { model: "bars", door: "open" }, pi);
      block(0, 0, 2, 2, 3.55);
      put(stone_bench_exports, 0, 0, { model: "maintenance" }, pi);
      put(artisan_automaton_exports, 0, 0, {}, pi);
      put(wake_harness_exports, 0, 0, {}, pi, 0.84);
      put(hoist_gantry_exports, 0, 0, { model: "beam-hoist", railHeight: 5.7, load: "none" });
      put(scaffold_exports, 2.93, 2.56, {}, half);
      block(2.93, 2.56, 0.6, 1.2, 2.6);
      consoleAt(-3, -0.4, "telemetry", half);
      put(grating_walkway_exports, 0, -5.08, { height: 3, width: 1.8, length: 9.8, opening: "end" });
      put(straight_stair_exports, 4.2, -1.94, { height: 3, width: 1.15, landing: 0 });
      light(0, 1, 1.35, "#83ffff", 3, 0.65);
    } else if (id === "tree" || id === "heart") {
      const tree = id === "tree", r = tree ? 4.8 : 5.82;
      for (const sign of sides)
        put(
          grating_walkway_exports,
          0,
          0,
          {
            shape: "arc",
            model: "ring",
            radius: r,
            width: tree ? 1 : 1.05,
            height: 4,
            angle: 150,
            ends: "open",
            opening: sign === 1 ? "middle" : "none"
          },
          pi + sign * 75 * pi / 180
        );
      const a = pi + 75 * pi / 180;
      put(spiral_stair_exports, (r - 1.08) * Math.sin(a), (r - 1.08) * Math.cos(a), { height: 4, model: "grating" }, a);
      if (tree) {
        put(trial_dais_exports);
        put(memory_tree_exports, 0, 0, {}, 0, 0.5);
        ringAt("rail");
        kit.model("pole", arc_projector_exports, { seed, model: "pole", beam: "lens" }, { castShadow: false });
        each(
          3,
          (a2, b, angle) => {
            kit.place("pole", 4.1 * a2, 4.1 * b, angle + pi);
            block(4.1 * a2, 4.1 * b, 0.24, 0.24);
          },
          pi / 3
        );
        put(observation_pod_exports, 3.5, 0, {}, -half);
        block(3.5, 0, 0.55, 0.55);
        consoleAt(1.63, -3.93);
        floor = (u, v) => {
          const r2 = Math.hypot(u, v);
          return r2 < 1.46 ? 0.5 : r2 < 1.7 ? 0.25 : 0;
        };
        light(0, 0, 3.8, "#62eeff", 5, 0.8);
      } else {
        const emergency = put(complex_door_exports, 0, -7.2, { model: "emergency", height: wallH, state: "closed" });
        gates.push({ v: -7.2, door: emergency.userData.door, internal: true });
        counts.doors++;
        cutObject2(emergency);
        for (const sign of sides) wall(sign * 1.1, -9.6, -sign * half, 4.8, 5.5);
        wall(0, -12.1, 0, 2.8, 5.5);
        stone(buildBlock([1.66, 0.15, 4.9], [0, -0.075, -9.4]));
        ceiling.add(
          new THREE33.Mesh(buildBlock([2.6, 0.16, 4.9], [0, 5.5 - wallH, -9.4]), stoneMaterial(STONES.blackBasalt))
        );
        put(straight_stair_exports, 0, -9.83, { height: 2, width: 1.15, model: "grating", rails: "none", landing: 1.04 });
        light(0, -10, 4.65, "#ff9730", 4, 0.58);
        put(energy_pit_exports, 0, 0, {}, 0, -3);
        put(the_heart_exports, 0, 0, {}, 0, 2.4);
        kit.model("probe", sensor_tripod_exports, { seed, model: "probe", pitch: 0 }, { castShadow: false });
        each(
          6,
          (a2, b, angle) => {
            kit.place("probe", 6.33 * a2, 6.33 * b, angle + pi, 4);
            mesh(beam([a2 * 1.1, 5.63, b * 1.1], [a2 * 5.87, 8.35, b * 5.87], 0.075), stoneMaterial(STONES.blackBasalt));
          },
          pi / 6
        );
        light(0, 0, 5, "#57d6ff", 7, 1.3);
        consoleAt(0, -4.43, "control");
        put(operator_chair_exports, 0, -3.82, {}, pi);
        block(0, -3.82, 0.29, 0.29);
        for (const sign of sides) {
          put(cooling_tank_exports, sign * 3.48, -4.39);
          block(sign * 3.48, -4.39, 0.7, 0.7, 3);
          put(insulator_column_exports, sign * 3.6, 2.84);
          block(sign * 3.6, 2.84, 0.23, 0.23);
          put(wall_gauge_exports, sign * 1.44, -6.65, {}, -sign * 0.21, 1.28);
        }
        cutObject2(put(extractor_fan_exports, 6.6, 0, {}, -half, 1.7));
      }
    } else if (id === "oracle") {
      kit.model("horn", sensor_tripod_exports, { seed, model: "horn" }, { castShadow: false });
      each(
        4,
        (a, b, angle) => {
          kit.place("horn", 4.57 * a, 4.57 * b, angle + pi);
          block(4.57 * a, 4.57 * b, 0.32, 0.32);
        },
        pi / 4
      );
      put(circular_tiers_exports);
      put(trial_dais_exports, 0, 0, { model: "oracle" });
      put(processional_path_exports, 0, 6.5);
      const tower = put(oracle_exports, 0, 0, { state: "sleep" }, 0, 0.6);
      story.tower = tower.userData;
      each(3, (a, b, angle, i) => {
        const u = 2.2 * a, v = 2.2 * b;
        const lock = put(lock_triptych_exports, u, v, { lock: String(i + 1), wait: true }, angle + pi, 0.6);
        const key = put([key_disc_exports, master_cassette_exports, phase_prism_exports][i], u, v, {}, angle, 1.65);
        key.visible = false;
        story.locks.push({ lock: lock.userData, key, at: Infinity });
        block(u, v, 0.36, 0.33);
      });
      for (const sign of sides) {
        for (let i = 0; i < 4; i++) {
          put(brazier_exports, sign * 1.52, 3.45 + i * 1.32);
          block(sign * 1.52, 3.45 + i * 1.32, 0.23, 0.23);
        }
        put(resonance_bell_exports, sign * 4.6, -2);
        block(sign * 4.6, -2, 0.44, 0.2);
        cutObject2(put(wall_panel_exports, sign * 9.67, 0, { model: "relief" }, -sign * half, 2));
      }
      floor = (u, v) => {
        const r = Math.hypot(u, v);
        return r < 2.54 ? 0.6 : r < 2.77 ? 0.4 : r < 3 ? 0.2 : Math.abs(u) < 1.2 && v > 3 ? 0.06 : 0;
      };
      light(0, 0, 5.8, "#6ce7ff", 5, 0.87);
    } else if (id === "orrery") {
      each(4, (a, b) => stone(beam([a * 0.32, 9.5, b * 0.32], [a * 0.85, 14, b * 0.85], 0.062)), pi / 4);
      put(mirror_basin_exports);
      put(dome_orrery_exports, 0, 0, {}, 0, 7.56);
      ringAt("meridian");
      put(zenith_telescope_exports, -5.65, 0);
      block(-5.65, 0, 0.58, 0.42);
      put(zenith_telescope_exports, 4, 3, { model: "theodolite" });
      block(4, 3, 0.43, 0.43);
      consoleAt(5.8, 0, "observation", -half);
      put(winch_exports, 7.31, 0, {}, -half, 0.8);
      put(observation_pod_exports, 6.7, 0, { model: "hanging" }, -half, 2);
      light(0, 0, 9.5, "#ffc56c", 7, 1.45);
    } else {
      put(trial_dais_exports, 0, -10, { model: "gate" });
      put(processional_path_exports, 0, -5.8, { model: "gate" });
      const portal = create52({ seed, state: "dormant", probe: "off" }, { walkway: 0.9 });
      portal.position.z = -10;
      decor.add(portal);
      counts.furniture++;
      story.gate = portal.userData;
      let previousZ;
      updates.push((time, target) => {
        const z2 = localZ(target.x, target.z) + 10;
        const u = localX(target.x, target.z);
        if (story.opened && previousZ !== void 0 && previousZ < 0 !== z2 < 0 && Math.abs(u) < 1.08) {
          portal.userData.touch(u, portal.userData.walkway + 0.95, z2 - previousZ);
        }
        previousZ = z2;
      });
      put(measuring_frame_exports, 0, -9.22);
      for (const sign of sides) block(sign * 3.8, -9.22, 0.28, 0.5, 7);
      story.circle = put(alignment_circle_exports, 0, 1, { state: "sleep" }, 0, -0.145).userData;
      each(
        6,
        (a, b, angle, i) => {
          const u = a * 2.6, v = 1 + b * 2.6;
          story.steles.push(put(coordinate_stele_exports, u, v, { seed: seed + i, state: "sleep" }, angle + pi).userData);
          block(u, v, 0.25, 0.25);
        },
        pi / 6
      );
      put(control_cabin_exports, 6.86, 0, {}, -half);
      put(straight_stair_exports, 7.95, 5.52, { height: 3.5, width: 1.1, landing: 0 });
      put(recording_console_exports, 5.76, 0, { model: "observation" }, half, 3.5);
      kit.model("wire", braided_cable_exports, { seed, layout: "floor", gauge: "study", length: 4 }, { castShadow: false });
      for (let i = 0; i < 3; i++) {
        kit.place("wire", 4.28 + i * 0.27, -7.41, half);
        kit.place("wire", 4.28 + i * 0.27, -3.45, half);
      }
      put(hoist_gantry_exports, 0, -3, { model: "crane", span: 16.4, railHeight: 9.55, load: "none" });
      floor = (u, v, y) => u > 4.9 && u < 8.86 && Math.abs(v) < 3.05 && y > 3 ? 3.5 : Math.abs(u) <= 3.5 && Math.abs(v + 10) <= 1.2 ? 0.9 : Math.abs(u) < 1.5 && v >= -8.8 && v <= -2.8 ? (-2.8 - v) * 0.15 : 0;
      light(0, -9, 3, "#63d6ff", 7, 1.1);
    }
  }
  kit.build();
  group.updateMatrixWorld(true);
  const innerRadius = { heart: 3.23, tree: 0.62, oracle: 1.5, orrery: 3 }[id] || -1;
  walk.add(
    {
      heightAt(u, v, y, up) {
        if (!inside(u, v)) return 0;
        const top = floor(u, v, y);
        return top <= y + up ? top : 0;
      },
      occupied(u, v, r, y0) {
        if (!inside(u, v, -0.8)) return false;
        if (v < end - (ray ? 0.3 : 0.06) && !inside(u, v, r)) return true;
        if (gates.some((g) => g.door.blocking && Math.abs(v - g.v) < r + 0.15 && Math.abs(u) < gap)) return true;
        if (obstacles.some((o) => y0 < o.top && Math.abs(u - o.u) < o.a + r && Math.abs(v - o.v) < o.b + r))
          return true;
        const dist = Math.hypot(u, v);
        if (id === "oracle" && dist > 7.3 - r && (v < 0 || Math.abs(u) > v * 0.19 - r)) return true;
        if (id === "gate" && y0 > 3.5 && u > 4.5 && u < 9 && Math.abs(v) < 3.5) {
          if (Math.abs(v) > 3 - r && !(v > 0 && u > 7.23 && u < 8.72)) return true;
          if (u < 5 + r || u > 8.75 - r || u < 6.25 + r && Math.abs(v) < 0.88 + r) return true;
        }
        if (id === "gate" && (Math.abs(v + 10) < 0.61 + r && Math.abs(u) < 3.35 + r && (!story.opened || Math.abs(u) > 1.08 - r) || floor(u, v, y0) > y0))
          return true;
        return dist < innerRadius + r && y0 < 3.6;
      }
    },
    x,
    z,
    yaw
  );
  return {
    id,
    x,
    z,
    h,
    group,
    ceiling,
    contains,
    clearance(X, Z) {
      const v = localZ(X, Z);
      return ray && v > d || id === "heart" && v < -7 ? 5.5 : h;
    },
    update(target, dt) {
      const u = localX(target.x, target.z), v = localZ(target.x, target.z);
      for (const { door, v: at, internal } of gates) {
        if (!internal) continue;
        const near = Math.abs(u) < 2 && Math.abs(v - at) < 2.45;
        if (door.openness !== Number(near))
          door.setOpen(THREE33.MathUtils.clamp(door.openness + (near ? 1 : -1) * dt / door.duration, 0, 1));
      }
      if (group.visible) {
        kit.update();
        for (const update of updates) update(sharedUniforms.uTime.value, target);
      }
    },
    stats: () => kit.stats(),
    dispose() {
      kit.dispose();
      disposeObject(decor);
      disposeObject(ceiling);
    }
  };
}
function glow(color) {
  return createToonMaterial({ ramp: [color, color], unlit: true, outline: false, id: 36 });
}
function addPrismBeams(decor) {
  function mesh(geometry, material) {
    decor.add(new THREE33.Mesh(geometry, material));
  }
  mesh(beam([0, 1.25, 1.77], [0, 1.22, -0.8], 0.035), glow("#ffb050"));
  for (let i = 0; i < 6; i++)
    mesh(
      beam([0, 1.22, -0.8], [(i - 2.5) * 0.29, 1.22, -3.88], 0.04),
      glow(["#8ff5ee", "#52dbef", "#49b1fb", "#6181e0", "#8c69ef", "#c494fc"][i])
    );
}
function addImpact(decor, hammer) {
  const stone = (geometry) => decor.add(new THREE33.Mesh(geometry, stoneMaterial(STONES.blackBasalt)));
  stone(buildBlock([1.2, 0.4, 1.2], [0, 0.2, 0]));
  stone(buildBlock([0.6, 0.5, 0.6], [0, 0.65, 0]));
  const wave = new THREE33.Mesh(ring({ radius: 1, height: 0.024, thickness: 0.025, segments: 36 }), glow("#6eefff"));
  decor.add(wave);
  return (t) => {
    const a = 0.34 * Math.cos(pi * t), r = 0.3 + t % 2 * 2;
    hammer.rotation.x = pi + a;
    hammer.position.set(
      0,
      1.65 - 0.78 * Math.sin(a) + 0.067 * Math.cos(a),
      -0.78 + 0.78 * Math.cos(a) + 0.11 * Math.sin(a)
    );
    wave.position.y = 0.025;
    wave.scale.set(r, 1, r);
    wave.visible = r < 3.15;
  };
}

// src/worlds/ancient-complex-studies.js
import * as THREE43 from "three";

// src/assets/props/machines/test-altar.js
var test_altar_exports = {};
__export(test_altar_exports, {
  create: () => create65,
  dispose: () => disposeObject,
  meta: () => meta65,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE34 from "three";
var params30 = {
  seed: seedParam("\xC9clats du socle et usure des ar\xEAtes."),
  model: choiceParam(
    "Forme",
    { active: "\xC9veill\xE9", folded: "Repli\xE9", cycle: "Retrait en boucle" },
    "Basalte \xE0 deux \xE9tages et cuvette cyan de 34 cm. Les trois pointes se replient au retrait de la Clef. E1-01."
  )
};
var meta65 = {
  id: "props/machines/test-altar",
  name: "Autel d\u2019essai",
  nameEn: "Test altar",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Basalte \xE0 deux \xE9tages et cuvette cyan de 34 cm. Les trois pointes se replient au retrait de la Clef. E1-01.",
  tags: [
    "autel",
    "basalte",
    "clef",
    "pointes",
    "bronze",
    "altar",
    "key",
    "basalt",
    "animated",
    "complexe",
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.66, height: 1.14 },
  animated: ["pins"],
  params: params30,
  variants: variantsOf("model", params30.model)
};
function create65(given = {}) {
  const { p, group, rng, box: box3, add, finish: finish2 } = instrument(meta65, given);
  const stone = [];
  for (const [w, y, h, t] of [
    [0.9, 0.08, 0.16, 0.08],
    [0.82, 0.29, 0.26, -0.04],
    [0.86, 0.46, 0.08, 0.2],
    [0.62, 0.69, 0.38, 0],
    [0.76, 0.91, 0.08, 0.14]
  ]) {
    stone.push(withTone(buildBlock([w, h, w], [0, y, 0]), t));
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      stone.push(
        withTone(
          buildBlock([rng.range(0.025, 0.085), rng.range(0.02, 0.07), 9e-3], [rng.range(-0.39, 0.39), 0.44, s * 0.43]),
          -0.36
        )
      );
    for (const x of [-0.25, 0.25]) box3(brass, [0.056, 0.38, 0.056], [x, 0.69, s * 0.31], 0.13);
  }
  const base = new THREE34.Mesh(mergeToned(stone), stoneMaterial(STONES.blackBasalt, { seed: p.seed }));
  base.castShadow = base.receiveShadow = true;
  group.add(base);
  add(brass, ring({ radius: 0.17, thickness: 0.15, y: 0.95, height: 0.05, segments: 24 }), 0.1);
  add(brass, ring({ radius: 0.17, thickness: 0.02, y: 1, height: 0.01, segments: 24 }), 0.34);
  add("cyan", ring({ radius: 0.104, thickness: 0.041, y: 0.951, height: 6e-3 }));
  for (let i = 0; i < 3; i++) {
    add(
      brass,
      buildLathe(
        [
          [0, 0],
          [0.045, 0],
          [0.04, 0.04],
          [0.012, 0.12],
          [0, 0.12]
        ],
        { segments: 6 }
      ),
      0.26,
      i
    );
  }
  const apply = finish2(3), light = group.getObjectByName("cyan"), tilt = new THREE34.Matrix4();
  let cycle = p.model === "cycle";
  function fold(t) {
    t = THREE34.MathUtils.clamp(t, 0, 1);
    light.visible = t < 0.5;
    tilt.makeRotationX(t * 1.52);
    apply((m) => {
      for (let i = 0; i < 3; i++) {
        const a = i * 2 * Math.PI / 3;
        m[i].makeRotationY(a).multiply(tilt).setPosition(0.205 * Math.sin(a), 1, 0.205 * Math.cos(a));
      }
    });
  }
  fold(p.model === "folded" ? 1 : 0);
  animate(group, (time) => {
    if (cycle) fold(0.5 - 0.7 * Math.cos(time * 1.5));
  });
  group.userData.altar = {
    discCenter: new THREE34.Vector3(0, 1.05, 0),
    setFold(t) {
      cycle = false;
      fold(t);
    }
  };
  return group;
}

// src/assets/props/machines/glass-bell.js
var glass_bell_exports = {};
__export(glass_bell_exports, {
  create: () => create66,
  dispose: () => disposeObject,
  meta: () => meta66,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE35 from "three";
var params31 = {
  seed: seedParam("Taille du renfort et position des frettes."),
  model: choiceParam(
    "Forme",
    { closed: "Abaiss\xE9e", raised: "Lev\xE9e", cycle: "Levage en boucle" },
    "Verre souffl\xE9 tram\xE9 et poign\xE9e en anneau sur potence de bronze. Plaque ajour\xE9e \xE0 poser sur l\u2019autel. E1-04."
  )
};
var meta66 = {
  id: "props/machines/glass-bell",
  name: "Cloche de confinement",
  nameEn: "Glass bell",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Verre souffl\xE9 tram\xE9 et poign\xE9e en anneau sur potence de bronze. Plaque ajour\xE9e \xE0 poser sur l\u2019autel. E1-04.",
  tags: [
    "cloche",
    "verre",
    "confinement",
    "potence",
    "levage",
    "bell",
    "glass",
    "hoist",
    "complexe",
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.54, height: 1.22 },
  animated: ["lift"],
  params: params31,
  variants: variantsOf("model", params31.model)
};
function create66(given = {}) {
  const { p, group, rng, add, box: box3, finish: finish2 } = instrument(meta66, given);
  add(brass, ring({ radius: 0.26, thickness: 0.09, height: 0.036, segments: 24 }), 0.23);
  box3(dark, [0.18, 0.065, 0.16], [0, 0.0325, -0.37]);
  box3(brass, [0.076, 1.16, 0.076], [0, 0.58, -0.38], 0.08);
  box3(brass, [0.092, 0.078, 0.51], [0, 1.161, -0.18], 0.2);
  const b = rng.range(0.12, 0.25);
  add(dark, beam([0, 1.13 - b, -0.38], [0, 1.13, -0.38 + b], 0.045));
  for (const y of [0.13, rng.range(0.4, 0.72), 1.12]) box3(dark, [0.1, 0.06, 0.105], [0, y, -0.38]);
  add(brass, ring({ radius: 0.282, thickness: 0.032, height: 0.043, y: 0.036, segments: 24 }), 0.1, 0);
  add(
    brass,
    ring({ radius: 0.05, thickness: 0.022, height: 0.034, segments: 14 }).rotateX(Math.PI / 2).translate(0, 0.69, -0.017),
    0.26,
    0
  );
  box3(brass, [0.115, 0.046, 0.09], [0, 0.63, 0], 0.22, 0);
  box3(dark, [0.073, 0.08, 0.075], [0, 0.758, 0], 0, 0);
  box3(dark, [0.035, 1, 0.035], [0, 0, 0], 0, 1);
  const apply = finish2(2);
  const glass = withTone(
    buildLathe(
      [
        [0.3, 0.063],
        [0.3, 0.39],
        [0.282, 0.48],
        [0.22, 0.56],
        [0.115, 0.615],
        [0, 0.63],
        [0, 0.605],
        [0.11, 0.59],
        [0.205, 0.54],
        [0.26, 0.47],
        [0.278, 0.39],
        [0.278, 0.063]
      ],
      { segments: 24, facets: true }
    ),
    0.12
  );
  const pos = glass.attributes.position, cover3 = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) cover3[i] = pos.getZ(i) > 0.2 && Math.abs(pos.getX(i) - 0.08) < 0.042 ? 0.98 : 0.36;
  glass.setAttribute("aCover", new THREE35.BufferAttribute(cover3, 1));
  const dome = new THREE35.Mesh(
    glass,
    createToonMaterial({
      ramp: GLASSES.clear.ramp,
      ink: GLASSES.clear.ink,
      steps: [0.25, 0.5, 0.75],
      tone: true,
      dither: true,
      outline: false,
      id: 34
    })
  );
  group.add(dome);
  let cycle = p.model === "cycle";
  function lift(t) {
    const y = 0.315 * THREE35.MathUtils.clamp(t, 0, 1);
    dome.position.y = y;
    const length = 0.39 - y;
    apply(([m, rod]) => {
      m.makeTranslation(0, y, 0);
      rod.makeScale(1, length, 1).setPosition(0, 1.15 - length / 2, 0);
    });
  }
  lift(p.model === "raised" ? 1 : 0);
  animate(group, (time) => {
    if (cycle) lift(0.5 - 0.6 * Math.cos(time * 1.35));
  });
  group.userData.bell = {
    setLift(t) {
      cycle = false;
      lift(t);
    }
  };
  return group;
}

// src/assets/props/machines/sensor-crown.js
var sensor_crown_exports = {};
__export(sensor_crown_exports, {
  create: () => create67,
  dispose: () => disposeObject,
  meta: () => meta67,
  setWind: () => setWind,
  tick: () => tick
});
var params32 = {
  seed: seedParam("Courbure et profondeur des boucles de c\xE2ble."),
  model: choiceParam(
    "Forme",
    { active: "Mesure", off: "En veille" },
    "Six sondes de laiton sur quatre pieds. Les optiques convergent vers la Clef au centre de l\u2019autel. E1-03."
  ),
  target: numberParam("Hauteur de vis\xE9e", 1.05, 0.75, 1.5, "Hauteur de la cible au centre de la couronne.", {
    step: 0.05,
    unit: "m"
  })
};
var meta67 = {
  id: "props/machines/sensor-crown",
  name: "Couronne de capteurs",
  nameEn: "Sensor crown",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Six sondes de laiton sur quatre pieds. Les optiques convergent vers la Clef au centre de l\u2019autel. E1-03.",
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
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.95, height: 0.85 },
  animated: [],
  params: params32,
  variants: variantsOf("model", params32.model)
};
function create67(given = {}) {
  const { p, group, rng, add, box: box3, finish: finish2 } = instrument(meta67, given);
  add(brass, ring({ radius: 0.73, thickness: 0.07, height: 0.066, y: 0.47, segments: 36 }), 0.17);
  for (const x of [-0.54, 0.54])
    for (const z of [-0.54, 0.54]) {
      box3(brass, [0.071, 0.5, 0.071], [x, 0.25, z], 0.05);
      box3(dark, [0.145, 0.07, 0.145], [x, 0.035, z]);
      box3(dark, [0.105, 0.1, 0.105], [x, 0.45, z]);
    }
  const angle = Math.atan2(p.target - 0.61, 0.765);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, x = 0.765 * Math.sin(a), z = 0.765 * Math.cos(a);
    const point = (g) => g.rotateX(-angle).rotateY(a + Math.PI).translate(x, 0.61, z);
    box3(dark, [0.105, 0.1, 0.105], [x, 0.565, z], 0, 255, [0, a, 0]);
    add(
      brass,
      point(
        barrel([
          [0, -0.12],
          [0.063, -0.12],
          [0.063, 0.055],
          [0.082, 0.055],
          [0.082, 0.115],
          [0, 0.115]
        ])
      ),
      0.2
    );
    add(
      dark,
      point(
        barrel([
          [0.06, -0.075],
          [0.072, -0.075],
          [0.072, -0.03],
          [0.06, -0.03]
        ])
      ),
      -0.25
    );
    add(
      p.model === "active" ? "cyan" : dark,
      point(
        barrel([
          [0, 0.115],
          [0.056, 0.115],
          [0.041, 0.14],
          [0, 0.14]
        ])
      )
    );
    const end = a + 0.72;
    add(
      dark,
      cable(
        [
          [x * 1.1, 0.56, z * 1.1],
          [0.85 * Math.sin(a + 0.3), rng.range(0.12, 0.34), 0.85 * Math.cos(a + 0.3)],
          [0.77 * Math.sin(end), 0.49, 0.77 * Math.cos(end)]
        ],
        { segments: 10, radius: 0.024 }
      ),
      -0.22
    );
  }
  finish2();
  group.userData.targetHeight = p.target;
  return group;
}

// src/assets/props/machines/torsion-balance.js
var torsion_balance_exports = {};
__export(torsion_balance_exports, {
  create: () => create68,
  dispose: () => disposeObject,
  meta: () => meta68,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE36 from "three";
var params33 = {
  seed: seedParam("Phase du miroir et patine."),
  model: choiceParam(
    "Forme",
    { swing: "Oscillation", fixed: "Au repos" },
    "Miroir suspendu \xE0 un fil dans un bo\xEEtier de verre, sur socle gradu\xE9. E1-05."
  )
};
var meta68 = {
  id: "props/machines/torsion-balance",
  name: "Balance de torsion",
  nameEn: "Torsion balance",
  category: "props",
  subcategory: "machines",
  version: 1,
  added: "2026-12-12",
  description: "Miroir suspendu \xE0 un fil dans un bo\xEEtier de verre, sur socle gradu\xE9. E1-05.",
  tags: [
    "balance",
    "torsion",
    "miroir",
    "verre",
    "mirror",
    "scale",
    "glass",
    "complexe",
    "\xE9tude",
    "int\xE9rieur",
    "ancient complex",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  units: "1 unit\xE9 = 1 m\xE8tre, origine au centre de la base, face vers +z",
  footprint: { radius: 0.35, height: 0.8 },
  animated: ["mirror"],
  params: params33,
  variants: variantsOf("model", params33.model)
};
function create68(given = {}) {
  const { group, p, rng, box: box3, finish: finish2 } = instrument(meta68, given);
  const phase = rng.range(0, 6.28);
  box3(dark, [0.5, 0.1, 0.3], [0, 0.05, 0]);
  box3(brass, [0.49, 0.045, 0.29], [0, 0.7775, 0], 0.22);
  for (const x of [-0.21, 0.21])
    for (const z of [-0.11, 0.11]) {
      box3(brass, [0.034, 0.67, 0.034], [x, 0.43, z], rng.range(-0.1, 0.24));
      box3(dark, [0.06, rng.range(0.055, 0.15), 0.06], [x, 0.126, z]);
    }
  box3(brass, [0.44, 0.115, 0.045], [0, 0.18, 0.107], 0.32);
  for (let i = -5; i <= 5; i++) box3(dark, [0.013, i % 5 ? 0.046 : 0.088, 0.012], [i * 0.038, 0.18, 0.132], -0.4);
  box3(brass, [0.012, 0.29, 0.012], [0, 0.62, 0], 0.42);
  box3(dark, [0.17, 0.19, 0.04], [0, 0.39, 0], 0, 0);
  box3(brass, [0.14, 0.16, 0.018], [0, 0.39, 0.025], 0.65, 0);
  box3(dark, [0.014, 0.14, 0.012], [0, 0.27, 0.02], 0, 0);
  const apply = finish2(1);
  const glass = buildBlock([0.446, 0.65, 0.23], [0, 0.43, 0]);
  glass.setAttribute("aCover", new THREE36.BufferAttribute(new Float32Array(24).fill(0.24), 1));
  group.add(
    new THREE36.Mesh(
      glass,
      createToonMaterial({ ramp: GLASSES.clear.ramp, steps: [0.25, 0.5, 0.75], dither: true, outline: false, id: 38 })
    )
  );
  animate(group, (t) => {
    if (p.model === "swing") apply(([m]) => m.makeRotationY(Math.sin(t * 2 + phase) * 1.12));
  });
  return group;
}

// src/assets/furniture/tables/stone-table.js
var stone_table_exports = {};
__export(stone_table_exports, {
  create: () => create69,
  dispose: () => disposeObject,
  meta: () => meta69,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE37 from "three";
var KINDS = {
  reading: "Lecture (Archives)",
  observation: "Observation (salle d'\xE9tude)",
  transcription: "Transcription (salle 2)",
  dissection: "Dissection (salle 5)",
  support: "Support (salle 6)"
};
var SIZES4 = {
  reading: [2.4, 1, 0.85],
  observation: [1.6, 0.8, 0.9],
  transcription: [1.4, 0.7, 0.85],
  dissection: [2, 0.8, 0.9],
  support: [1.2, 0.6, 0.9]
};
var TOP = 0.08;
var params34 = {
  seed: seedParam("Change les dalles du plateau, l'angle \xE9corn\xE9, l'usure, le code des glyphes, la place des carnets et de l'encrier."),
  kind: choiceParam("Mod\xE8le", KINDS, "Lecture (Archives), observation (feutre et rebord), transcription (bois, carnets, encrier), dissection (rigoles, feutre), support (nue)."),
  glow: glowParam("Couleur du trait de glyphes de la tranche.", { only: ["amber", "cyan"] })
};
var meta69 = {
  id: "furniture/tables/stone-table",
  name: "Table de pierre",
  nameEn: "Stone table",
  category: "furniture",
  subcategory: "tables",
  description: "Table du Complexe : plateau \xE9pais de pierre fum\xE9e sur deux pieds de bronze en patte, tiroir au milieu, trait de glyphes lumineux sur la tranche. Table de lecture des Archives, table d'observation (feutre, rebord), de transcription (bois noirci, carnets, plume, encrier), de dissection (rigoles, feutre) ou simple support. Fiches ARC-05, ETU-10, E2-04, E5-05, E6-06.",
  tags: [
    "table",
    "table de lecture",
    "\xE9tabli",
    "plateau",
    "pierre fum\xE9e",
    "bronze",
    "pattes",
    "tiroir",
    "glyphes",
    "feutre",
    "carnets",
    "encrier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "mobilier",
    "int\xE9rieur",
    "reading table",
    "desk",
    "stone top",
    "smoked stone",
    "bronze legs",
    "paw feet",
    "drawer",
    "glyphs",
    "felt mat",
    "notebooks",
    "inkwell",
    "ancient complex",
    "ancient-tech",
    "furniture",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre de la table (le tiroir et la tranche \xE0 glyphes regardent +z)",
  footprint: { radius: 1.3, height: 0.95 },
  animated: [],
  params: params34,
  variants: variantsOf("kind", params34.kind)
};
function create69(given = {}) {
  const p = resolveParams(meta69.params, given);
  const rng = createRng(p.seed * 7919 + 131);
  const [W4, D2, H2] = SIZES4[p.kind];
  const wooden = p.kind === "transcription";
  const top = [], bronze = [], glow2 = [];
  const y0 = H2 - TOP;
  const slabs = wooden ? 1 : rng.int(1, p.kind === "reading" ? 3 : 2);
  const joints = Array.from({ length: slabs - 1 }, (_, i) => -W4 / 2 + (i + 1) * W4 / slabs + rng.range(-0.08, 0.08));
  const chip = { x: rng.chance(0.5) ? 1 : -1, z: rng.chance(0.6) ? 1 : -1, size: rng.range(0.05, 0.1) };
  const wear = { x: rng.range(-0.25, 0.25) * W4, z: D2 * 0.18 };
  const mat = { observation: [0.82, 0.7], dissection: [0.45, 0.72] }[p.kind];
  const matX = p.kind === "dissection" ? (rng.chance(0.5) ? 1 : -1) * W4 * 0.22 : 0;
  const slab = gridBlock([W4, TOP, D2], [0, y0 + TOP / 2, 0], { cell: 0.08 });
  const pos = slab.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (x * chip.x > W4 / 2 - chip.size && z * chip.z > D2 / 2 - chip.size && y > y0 + TOP / 2) pos.setY(i, y - 0.035);
  }
  slab.computeVertexNormals();
  const slabTone = Array.from({ length: slabs }, () => rng.range(-0.06, 0.06));
  withTone(slab, (x, y, z, nx, ny) => {
    let t = slabTone[joints.filter((j) => x > j).length];
    if (joints.some((j) => Math.abs(x - j) < 0.03)) t -= 0.45;
    if (ny > 0.5) {
      t -= 0.12;
      const d = Math.hypot((x - wear.x) / (W4 * 0.35), (z - wear.z) / (D2 * 0.4));
      if (!wooden && d < 1) t += 0.1 * (1 - d);
      if (mat && Math.abs(x - matX) < W4 * mat[0] / 2 && Math.abs(z) < D2 * mat[1] / 2) t = -0.75;
    }
    if (x * chip.x > W4 / 2 - chip.size - 0.02 && z * chip.z > D2 / 2 - chip.size - 0.02) t -= 0.25;
    return t;
  });
  top.push(slab);
  if (joints.length) {
    top.push(buildQuads(joints.map((j) => ({ position: [j, H2 + 1e-3, 0], size: [PX * 0.5, D2 - 0.01], normal: [0, 1, 0], tone: -0.6 }))));
  }
  if (p.kind === "dissection") {
    const x0 = matX > 0 ? -W4 / 2 + 0.08 : -W4 / 2 + W4 * 0.5, x1 = matX > 0 ? W4 * 0 - 0.02 : W4 / 2 - 0.08;
    const lines = [];
    for (let k = 0; k < 4; k++) lines.push({ position: [(x0 + x1) / 2, H2 + 15e-4, -D2 * 0.3 + k * D2 * 0.2], size: [x1 - x0, PX * 0.5], normal: [0, 1, 0], tone: -0.7 });
    lines.push({ position: [x0 + 0.03, H2 + 15e-4, 0], size: [PX * 0.6, D2 * 0.65], normal: [0, 1, 0], tone: -0.7 });
    top.push(buildQuads(lines));
  }
  const legX = W4 / 2 - Math.min(0.28, W4 * 0.14);
  const footD = D2 * 0.82;
  for (const s of [-1, 1]) {
    const x = s * legX;
    bronze.push(withTone(buildBlock([0.11, y0 - 0.16, 0.15], [x, 0.08 + (y0 - 0.16) / 2 + 0.02, 0], [0, 0, 0], { taper: 0.3 }), -0.02));
    bronze.push(withTone(buildBlock([0.12, 0.09, footD], [x, 0.065, 0]), (px, py, pz, nx, ny) => ny > 0.5 ? 0.12 : -0.05));
    for (const e of [-1, 1]) {
      const zEnd = e * footD / 2;
      bronze.push(withTone(buildBlock([0.15, 0.08, 0.08], [x, 0.05, zEnd + e * 0.02]), 0.05));
      for (const t of [-1, 0, 1]) {
        bronze.push(withTone(buildBlock([0.035, 0.045, 0.07], [x + t * 0.05, 0.0225, zEnd + e * 0.08], [0, t * e * 0.25, 0]), t ? -0.1 : 0.2));
      }
    }
    bronze.push(withTone(buildBlock([0.14, 0.07, D2 * 0.72], [x, y0 - 0.035, 0]), -0.15));
    bronze.push(withTone(buildBlock([0.14, 0.05, 0.05], [x, y0 - 0.1, 0]), 0.1));
  }
  bronze.push(withTone(beam([-legX, 0.24, 0], [legX, 0.24, 0], 0.05, 0.06), (x, y, z, nx, ny) => ny > 0.5 ? 0.1 : -0.12));
  if (p.kind !== "support") {
    const dw = Math.min(0.55, W4 * 0.3);
    bronze.push(withTone(buildBlock([dw, 0.1, D2 * 0.62], [0, y0 - 0.05, D2 * 0.12]), -0.3));
    bronze.push(withTone(buildBlock([dw - 0.02, 0.08, 0.015], [0, y0 - 0.05, D2 * 0.43 + 8e-3]), 0.08));
    bronze.push(withTone(buildBlock([PX * 1.6, PX * 0.6, 0.02], [0, y0 - 0.055, D2 * 0.43 + 0.02]), 0.5));
  }
  if (p.kind === "observation") {
    const b = PX * 0.6, h = 0.03;
    bronze.push(withTone(buildBlock([W4 + 0.01, h, b], [0, H2 + h / 2, D2 / 2 - b / 2]), 0.15));
    bronze.push(withTone(buildBlock([W4 + 0.01, h, b], [0, H2 + h / 2, -D2 / 2 + b / 2]), 0.05));
    for (const s of [-1, 1]) bronze.push(withTone(buildBlock([b, h, D2 - 2 * b], [s * (W4 / 2 - b / 2), H2 + h / 2, 0]), 0.1));
  }
  if (wooden) {
    const piles = rng.int(1, 2);
    for (let k = 0; k < piles; k++) {
      const px = -W4 * 0.32 + k * 0.24 + rng.range(-0.04, 0.04), pz = -D2 * 0.18 + rng.range(-0.05, 0.05);
      const spin = rng.range(-0.3, 0.3);
      const n = rng.int(1, 3);
      for (let i = 0; i < n; i++) {
        const y = H2 + 0.016 + i * 0.032;
        const r = spin + rng.range(-0.12, 0.12);
        bronze.push(withTone(buildBlock([0.17, 0.032, 0.23], [px, y, pz], [0, r, 0]), -0.62 + i % 2 * 0.08));
        bronze.push(withTone(buildBlock([0.155, 0.022, 0.235], [px + 8e-3, y, pz], [0, r, 0]), 0.42));
      }
    }
    const ox = rng.range(-0.05, 0.12), oz = D2 * 0.16;
    bronze.push(withTone(buildBlock([0.36, 0.012, 0.24], [ox, H2 + 6e-3, oz], [0, rng.range(-0.15, 0.15), 0]), -0.62));
    for (const s of [-1, 1]) bronze.push(withTone(buildBlock([0.165, 0.012, 0.22], [ox + s * 0.085, H2 + 0.018, oz], [0, 0, -s * 0.08]), 0.48));
    const lines = [];
    for (const s of [-1, 1]) for (let l = 0; l < 3; l++) lines.push({ position: [ox + s * 0.085, H2 + 0.0262 + s * 0, oz - 0.06 + l * 0.05], size: [0.11, PX * 0.35], normal: [0, 1, 0], tone: -0.55 });
    bronze.push(buildQuads(lines));
    const ix = W4 * 0.3 + rng.range(-0.05, 0.05), iz = -D2 * 0.12;
    const well = plain(new THREE37.CylinderGeometry(0.035, 0.045, 0.06, 6));
    well.translate(ix, H2 + 0.03, iz);
    bronze.push(withTone(well, -0.7));
    const cap = plain(new THREE37.CylinderGeometry(0.02, 0.02, 0.02, 6));
    cap.translate(ix, H2 + 0.07, iz);
    bronze.push(withTone(cap, 0.3));
    bronze.push(withTone(beam([ix - 0.02, H2 + 0.075, iz + 0.01], [ix - 0.2, H2 + 0.012, iz + 0.12], PX * 0.5, PX * 0.35), 0.55));
  }
  const strip = glyphStrip(rng, { length: W4 - 0.16, rows: 1, depth: 6e-3 });
  strip.translate(0, y0 + TOP / 2 - PX / 2, D2 / 2);
  glow2.push(strip);
  const group = new THREE37.Group();
  group.name = meta69.name;
  const topMaterial = wooden ? createToonMaterial({ ramp: WOODS.blackenedOak.ramp, ink: WOODS.blackenedOak.ink, steps: [0.3, 0.52, 0.78], tone: true, crease: true, pattern: "speckle", patternParams: [16, 0.05, 0.12, 1], seed: p.seed % 97, id: 20 }) : stoneMaterial(STONES.smoked, { seed: p.seed % 97, id: 20 });
  const topMesh = new THREE37.Mesh(mergeToned(top), topMaterial);
  topMesh.name = "top";
  const bronzeMesh = new THREE37.Mesh(mergeToned(bronze), metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  bronzeMesh.name = "bronze";
  for (const mesh of [topMesh, bronzeMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const glyphs = new THREE37.Mesh(mergeToned(glow2), glowMaterial(p.glow, { level: 2, id: 40 }));
  glyphs.name = "glyphs";
  group.add(glyphs);
  group.userData.surface = { y: H2, size: [W4, D2] };
  group.userData.asset = { id: meta69.id, params: p };
  return group;
}

// src/assets/buildings/structure/bronze-railing.js
var bronze_railing_exports = {};
__export(bronze_railing_exports, {
  create: () => create70,
  dispose: () => disposeObject,
  meta: () => meta70,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE38 from "three";
var KINDS2 = {
  chain: "Balisage (poteaux et cha\xEEne)",
  rail: "Garde-corps (lisse et cha\xEEne lourde)",
  barrier: "Barri\xE8re (bandes ambre)"
};
var LAYOUTS2 = { line: "En ligne", circle: "En cercle" };
var OPENINGS3 = { closed: "Ferm\xE9", open: "Un passage ouvert (face \xE0 +z)" };
var HEIGHTS = { chain: 0.9, rail: 1, barrier: 1 };
var AMBER_PAINT = { ramp: ["#4a2412", "#8a4a1c", "#c8782c", "#eaa850"], ink: "#24120a" };
var params35 = {
  seed: seedParam("Change l'affaissement des cha\xEEnes, le poteau pench\xE9, l'usure des bandes et des lisses, les tons du bronze."),
  kind: choiceParam("Sorte", KINDS2, "Balisage (poteaux de 0,9 m et cha\xEEne pendante), garde-corps de fosse (lisse de laiton et cha\xEEne lourde), ou barri\xE8re \xE0 bandes ambre."),
  layout: choiceParam("Trac\xE9", LAYOUTS2, "En ligne droite (centr\xE9e sur l'origine, le long de x), ou en cercle autour de l'origine."),
  segments: { type: "int", default: 3, min: 1, max: 16, label: "Segments", description: "Nombre d'intervalles entre deux poteaux (en cercle : tout le tour, passage compris)." },
  span: numberParam("\xC9cart des poteaux", 2, 0.8, 2.5, "En ligne : la distance entre deux poteaux.", { step: 0.05, unit: "m" }),
  radius: numberParam("Rayon", 3.2, 1, 8, "En cercle : le rayon du cercle des poteaux (3,2 m autour de la fosse du C\u0153ur, 2,75 m pour un p\xE9rim\xE8tre d'\xE9tude).", { step: 0.05, unit: "m" }),
  opening: choiceParam("Passage", OPENINGS3, "En cercle : tout ferm\xE9, ou un intervalle laiss\xE9 ouvert face \xE0 +z.")
};
var meta70 = {
  id: "buildings/structure/bronze-railing",
  name: "Rambarde de bronze",
  nameEn: "Bronze railing",
  category: "buildings",
  subcategory: "structure",
  description: "Poteaux de bronze du Complexe reli\xE9s en ligne ou en cercle : balisage \xE0 cha\xEEne pendante sur disques, garde-corps de fosse \xE0 lisse de laiton et cha\xEEne lourde, barri\xE8re \xE0 bandes ambre us\xE9es. Passage ouvert possible ; segments bloquants fournis au monde. Fiches SAS-15, ETU-15, COE-03, COE-15.",
  tags: [
    "rambarde",
    "balisage",
    "poteau",
    "cha\xEEne",
    "garde-corps",
    "barri\xE8re",
    "lisse",
    "p\xE9rim\xE8tre",
    "bronze",
    "bandes ambre",
    "le complexe",
    "complexe",
    "ancien-tech",
    "modulaire",
    "obstacle",
    "int\xE9rieur",
    "railing",
    "stanchion",
    "post",
    "chain",
    "guard rail",
    "barrier",
    "handrail",
    "perimeter",
    "brass",
    "amber stripes",
    "ancient complex",
    "ancient-tech",
    "modular",
    "barricade",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au milieu de la ligne ou au centre du cercle",
  footprint: { radius: 3.1, height: 1 },
  animated: [],
  params: params35,
  variants: variantsOf("kind", params35.kind)
};
function create70(given = {}) {
  const p = resolveParams(meta70.params, given);
  const rng = createRng(p.seed * 7919 + 61);
  const H2 = HEIGHTS[p.kind];
  const bronze = [];
  const brass2 = [];
  const paint = [];
  const posts = [];
  const links = [];
  if (p.layout === "circle") {
    const n = Math.max(3, p.segments);
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 + Math.PI / n + i * Math.PI * 2 / n;
      posts.push(new THREE38.Vector3(Math.cos(a) * p.radius, 0, Math.sin(a) * p.radius));
    }
    for (let i = 0; i < n; i++) if (!(p.opening === "open" && i === n - 1)) links.push([i, (i + 1) % n]);
  } else {
    const length = p.segments * p.span;
    for (let i = 0; i <= p.segments; i++) posts.push(new THREE38.Vector3(-length / 2 + i * p.span, 0, 0));
    for (let i = 0; i < p.segments; i++) links.push([i, i + 1]);
  }
  const leaning = rng.chance(0.6) ? rng.int(0, posts.length - 1) : -1;
  const tops = posts.map((base, i) => {
    const top = base.clone().setY(H2);
    if (i === leaning) {
      const lean = rng.range(0.04, 0.08);
      const a = rng.range(0, Math.PI * 2);
      top.x += Math.cos(a) * lean;
      top.z += Math.sin(a) * lean;
    }
    return top;
  });
  const at = (i, y) => posts[i].clone().lerp(tops[i], y / H2);
  posts.forEach((base, i) => {
    const top = tops[i];
    const tone = rng.range(-0.06, 0.06);
    if (p.kind === "chain") {
      const disc = buildLathe([[0, 0], [0.125, 0], [0.12, 0.025], [0.05, 0.05], [0, 0.05]], { segments: 10, facets: true });
      disc.translate(base.x, 0, base.z);
      bronze.push(withTone(disc, tone - 0.05));
      bronze.push(withTone(beam(base.clone().setY(0.04), top, PX * 1.1, PX * 1.1), tone));
      const knob = buildLathe([[0, 0], [0.04, 0], [0.05, 0.035], [0.03, 0.07], [0, 0.075]], { segments: 6, facets: true });
      knob.translate(top.x, top.y - 0.01, top.z);
      brass2.push(withTone(knob, 0.15));
      const ringAt = at(i, H2 - 0.08);
      brass2.push(withTone(buildBlock([PX * 1.6, PX * 0.8, PX * 1.6], [ringAt.x, ringAt.y, ringAt.z]), 0.05));
    } else {
      const w = p.kind === "rail" ? PX * 1.2 : PX * 1.4;
      const foot = p.kind === "rail" ? [0.16, 0.02, 0.16] : [0.22, 0.05, 0.22];
      brass2.push(withTone(buildBlock(foot, [base.x, foot[1] / 2, base.z], [0, rng.range(0, 0.3), 0]), -0.15));
      bronze.push(withTone(beam(base.clone().setY(foot[1]), top, w, w), tone));
      bronze.push(withTone(buildBlock([w + 0.03, 0.03, w + 0.03], [top.x, top.y + 0.01, top.z]), tone + 0.12));
      const collar = at(i, 0.25);
      bronze.push(withTone(buildBlock([w + 0.02, PX, w + 0.02], [collar.x, collar.y, collar.z]), tone + 0.05));
    }
  });
  for (const [i, j] of links) {
    const a = tops[i], b = tops[j];
    const length = a.distanceTo(b);
    if (p.kind === "chain") {
      const sag = length * rng.range(0.07, 0.13);
      bronze.push(withTone(chain(at(i, H2 - 0.08), at(j, H2 - 0.08), { sag, link: 0.075, width: PX * 0.85 }), 0.12));
    } else if (p.kind === "rail") {
      const lisse = beam(a.clone().setY(a.y + 0.04), b.clone().setY(b.y + 0.04), PX * 1.4, PX, 0);
      brass2.push(withTone(lisse, (x, y, z, nx, ny) => (ny > 0.5 ? 0.18 : 0) + rng.range(-0.03, 0.03)));
      const sag = 0.06 + length * rng.range(0.03, 0.06);
      bronze.push(withTone(chain(at(i, 0.58), at(j, 0.58), { sag, link: 0.1, width: PX * 1.15 }), 0.05));
    } else {
      const y0 = H2 - 0.1;
      const da = at(i, y0), db = at(j, y0);
      const dir = db.clone().sub(da);
      const len = dir.length();
      dir.normalize();
      bronze.push(withTone(beam(da, db, 0.035, 0.15), -0.3));
      const bands = Math.max(2, Math.round(len / 0.12));
      for (let k = 0; k < bands; k += 2) {
        if (rng.chance(0.12)) continue;
        const worn = rng.chance(0.25) ? rng.range(0.55, 0.85) : 1;
        const c = da.clone().addScaledVector(dir, (k + 0.5) / bands * len);
        const band = beam(c.clone().addScaledVector(dir, -len / bands / 2), c.clone().addScaledVector(dir, len / bands / 2), 0.042, 0.15 * worn);
        band.translate(0, -0.075 * (1 - worn), 0);
        paint.push(withTone(band, rng.range(-0.08, 0.06)));
      }
      bronze.push(withTone(beam(at(i, 0.42), at(j, 0.42), PX, PX * 1.2), 0));
    }
  }
  const group = new THREE38.Group();
  group.name = meta70.name;
  const add = (parts, material, name) => {
    if (!parts.length) return;
    const mesh = new THREE38.Mesh(mergeToned(parts), material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add(bronze, metalMaterial(METALS.patinatedBronze, { id: 21, tone: true }), "bronze");
  add(brass2, metalMaterial(METALS.blackenedBrass, { id: 22, tone: true }), "brass");
  add(paint, createToonMaterial({ ramp: AMBER_PAINT.ramp, ink: AMBER_PAINT.ink, steps: [0.3, 0.52, 0.78], tone: true, crease: true, id: 23 }), "paint");
  group.userData.blocking = links.map(([i, j]) => [posts[i].x, posts[i].z, posts[j].x, posts[j].z]);
  group.userData.posts = posts.map((v) => [v.x, v.z]);
  group.userData.asset = { id: meta70.id, params: p };
  return group;
}

// src/assets/furniture/storage/parts-shelf.js
var parts_shelf_exports = {};
__export(parts_shelf_exports, {
  create: () => create71,
  dispose: () => disposeObject,
  meta: () => meta71,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE39 from "three";
var MODELS13 = {
  parts: "Pi\xE8ces d\xE9tach\xE9es (Atelier, 2 m)",
  prints: "Tirages (salle 2, 0,9 m)",
  standards: "Armoire d'\xE9talons (kit d'\xE9tude)"
};
var FILLS = { full: "Plein", some: "Entam\xE9", empty: "Presque vide" };
var DOORS = { closed: "Ferm\xE9e", open: "Ouverte" };
var PRINT = { ramp: ["#5a3418", "#b06a28", "#d8c9a0", "#f1e7c8"], ink: "#3a2412" };
var GLASS = { ramp: ["#3a4a4e", "#6c8888", "#a9c8c4", "#dcf4f0"], ink: "#1c2628" };
var params36 = {
  seed: seedParam("Change les bacs tir\xE9s ou manquants et leur contenu, les piles de cadres, les rangs de poids et de diapasons, les tons du bois."),
  model: choiceParam("Mod\xE8le", MODELS13, "Grande \xE9tag\xE8re \xE0 bacs de l'Atelier, \xE9tag\xE8re de tirages encadr\xE9s, ou armoire vitr\xE9e d'\xE9talons."),
  fill: choiceParam("Garni", FILLS, "Tout est en place, une partie a servi, ou presque tout a \xE9t\xE9 pris."),
  door: choiceParam("Porte", DOORS, "Armoire d'\xE9talons : porte vitr\xE9e ferm\xE9e ou ouverte (userData.shelf.setDoor).")
};
var meta71 = {
  id: "furniture/storage/parts-shelf",
  name: "\xC9tag\xE8re \xE0 pi\xE8ces",
  nameEn: "Parts shelf",
  category: "furniture",
  subcategory: "storage",
  description: "R\xE9serves du Complexe : grande \xE9tag\xE8re de l'Atelier \xE0 bacs de bois \xE9tiquet\xE9s (rouages, ressorts, bobines de cuivre, cristaux bruts) ; \xE9tag\xE8re de tirages en cadres de verre couch\xE9s en piles ; armoire vitr\xE9e d'\xE9talons (poids de laiton, diapasons, cristaux de r\xE9f\xE9rence). Plein, entam\xE9, presque vide. Fiches ATE-07, E2-05, ETU-14.",
  tags: [
    "\xE9tag\xE8re",
    "bacs",
    "pi\xE8ces d\xE9tach\xE9es",
    "rouages",
    "ressorts",
    "bobines",
    "cuivre",
    "cristaux",
    "\xE9tiquettes",
    "tirages",
    "cadres",
    "verre",
    "armoire",
    "\xE9talons",
    "poids",
    "diapasons",
    "porte vitr\xE9e",
    "tiroir",
    "bronze",
    "ch\xEAne noirci",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "rangement",
    "int\xE9rieur",
    "shelf",
    "bins",
    "spare parts",
    "gears",
    "springs",
    "coils",
    "copper wire",
    "crystals",
    "labels",
    "prints",
    "picture frames",
    "glass",
    "cabinet",
    "standards",
    "brass weights",
    "tuning forks",
    "glass door",
    "drawer",
    "bronze fittings",
    "blackened oak",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "storage",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au milieu du dos (contre le mur, z = 0), la fa\xE7ade vers +z",
  footprint: { radius: 1.1, height: 2.5 },
  animated: [],
  params: params36,
  variants: [
    { id: "parts", name: "Pi\xE8ces d\xE9tach\xE9es", params: {} },
    { id: "parts-empty", name: "Pi\xE8ces, presque vide", params: { fill: "empty" } },
    { id: "prints", name: "Tirages", params: { model: "prints" } },
    { id: "standards", name: "\xC9talons", params: { model: "standards" } },
    { id: "standards-open", name: "\xC9talons, porte ouverte", params: { model: "standards", door: "open", fill: "some" } }
  ]
};
var lit = (t = 0, top = 0.14) => (x, y, z, nx, ny) => t + (ny > 0.5 ? top : ny < -0.5 ? -0.3 : 0);
var box = (size, position, rotation) => buildBlock(size, position, rotation);
var cylinder = (r, h, x, y, z, sides = 8) => plain(new THREE39.CylinderGeometry(r, r, h, sides)).translate(x, y + h / 2, z);
var woodMaterial = (entry, seed) => createToonMaterial({
  ramp: entry.ramp,
  ink: entry.ink,
  steps: [0.26, 0.48, 0.74],
  tone: true,
  crease: true,
  pattern: "speckle",
  patternParams: [16, 0.05, 0.12, 1],
  seed: seed % 97,
  id: 20
});
function create71(given = {}) {
  const p = resolveParams(meta71.params, given);
  const rng = createRng(p.seed * 6151 + 211);
  const group = new THREE39.Group();
  group.name = meta71.name;
  if (p.model === "prints") buildPrints(group, p, rng);
  else if (p.model === "standards") buildStandards(group, p, rng);
  else buildParts(group, p, rng);
  group.userData.asset = { id: meta71.id, params: p };
  return group;
}
function addMeshes(group, entries) {
  const meshes = [];
  for (const [name, geometry, material, shadow] of entries) {
    if (!geometry) continue;
    const mesh = new THREE39.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    meshes.push(mesh);
  }
  return meshes;
}
function buildParts(group, p, rng) {
  const W4 = 2, D2 = 0.5, H2 = 2.2;
  const fixedWood = [], fixedMetal = [];
  const tone = rng.range(-0.06, 0.06);
  for (const x of [-W4 / 2 + 0.025, W4 / 2 - 0.025]) {
    for (const z of [0.025, D2 - 0.025]) fixedMetal.push(withTone(box([0.05, H2, 0.05], [x, H2 / 2, z]), lit(0.05)));
    fixedMetal.push(withTone(box([0.03, 0.05, D2 - 0.05], [x, H2 - 0.08, D2 / 2]), 0));
    fixedMetal.push(withTone(box([0.03, 0.05, D2 - 0.05], [x, 0.12, D2 / 2]), 0));
  }
  fixedMetal.push(withTone(beam([-W4 / 2 + 0.05, 0.12, 0.015], [W4 / 2 - 0.05, H2 - 0.1, 0.015], 0.025, 0.025), -0.2));
  fixedMetal.push(withTone(beam([-W4 / 2 + 0.05, H2 - 0.1, 0.012], [W4 / 2 - 0.05, 0.12, 0.012], 0.025, 0.025), -0.2));
  const levels = [0.08, 0.5, 0.92, 1.34, 1.76];
  for (const y of [...levels, H2 - 0.03]) {
    fixedWood.push(withTone(box([W4 - 0.1, 0.03, D2 - 0.02], [0, y, D2 / 2]), lit(-0.78 + tone + rng.range(-0.04, 0.04), 0.1)));
    fixedMetal.push(withTone(box([W4 - 0.1, 0.012, 0.01], [0, y - 4e-3, D2 - 5e-3]), 0.1));
  }
  const KINDS10 = ["gears", "springs", "coils", "crystals", "gears", "coils"];
  const missChance = { full: 0.03, some: 0.22, empty: 0.7 }[p.fill];
  const fullness = { full: 1, some: 0.6, empty: 0.25 }[p.fill];
  const bins = [];
  const binWood = [], binMetal = [], binGlow = [];
  const BW = 0.25, BD = 0.35, BH = 0.15;
  const gap = (W4 - 0.1 - 7 * BW) / 6;
  levels.forEach((ly, level) => {
    for (let i = 0; i < 7; i++) {
      const k = bins.length;
      const x = -W4 / 2 + 0.05 + BW / 2 + i * (BW + gap);
      const y = ly + 0.015;
      const present = !rng.chance(missChance);
      const pulled = present && rng.chance(0.14) ? rng.range(0.08, 0.2) : 0;
      const kind = rng.pick(KINDS10);
      const z0 = 0.06;
      bins.push({ kind, present, position: new THREE39.Vector3(x, y, z0 + BD / 2 + pulled), pulled });
      if (!present) continue;
      const t = tone + rng.range(-0.08, 0.08);
      const zc = z0 + BD / 2;
      binWood.push([withTone(box([BW, BH - 0.03, BD - 0.02], [x, y + (BH - 0.03) / 2, zc - 0.01]), (xx, yy, zz, nx, ny) => ny > 0.5 ? -0.7 : t + 0.05), k]);
      binWood.push([withTone(box([BW, BH, 0.02], [x, y + BH / 2, z0 + BD - 0.01]), lit(t + 0.22, 0.2)), k]);
      binMetal.push([withTone(box([0.07, 0.045, 8e-3], [x, y + BH * 0.6, z0 + BD + 4e-3]), 0.7), k]);
      const top = y + BH - 0.03;
      const count = Math.max(0, Math.round(rng.range(1.6, 3.4) * fullness));
      for (let c = 0; c < count; c++) {
        const cx = x + rng.range(-0.08, 0.08), cz = zc + rng.range(-0.11, 0.11);
        if (kind === "gears") {
          const g = plain(new THREE39.CylinderGeometry(0.055, 0.055, 0.016, 7));
          g.rotateX(rng.range(-0.3, 0.3));
          g.translate(cx, top + 0.012 + c * 6e-3, cz);
          binMetal.push([withTone(g, lit(0.3, 0.15)), k]);
        } else if (kind === "springs") {
          binMetal.push([withTone(cylinder(0.02, rng.range(0.05, 0.08), cx, top - 0.02, cz, 5), (xx, yy) => Math.floor(yy / 0.012) % 2 ? -0.35 : -0.1), k]);
        } else if (kind === "coils") {
          const g = plain(new THREE39.CylinderGeometry(0.045, 0.045, 0.05, 7));
          g.rotateZ(Math.PI / 2);
          g.rotateY(rng.range(-0.6, 0.6));
          g.translate(cx, top + 0.03, cz);
          binWood.push([withTone(g, lit(0.32, 0.12)), k]);
        } else {
          const g = plain(buildGem({ length: rng.range(0.06, 0.1), radius: 0.022, sides: 5, waist: 0.3, position: new THREE39.Vector3(cx, top + 0.02, cz), direction: new THREE39.Vector3(rng.range(-0.5, 0.5), 1, rng.range(-0.5, 0.5)) }));
          binGlow.push([g, k]);
        }
      }
    }
  });
  if (rng.chance(0.6)) fixedWood.push(withTone(box([0.5, 0.3, 0.4], [rng.range(-0.6, 0.6), H2 + 0.15, D2 / 2]), lit(-0.15)));
  else {
    const g = plain(new THREE39.CylinderGeometry(0.16, 0.16, 0.22, 10));
    g.rotateZ(Math.PI / 2);
    g.translate(rng.range(-0.6, 0.6), H2 + 0.16, D2 / 2);
    fixedWood.push(withTone(g, lit(0.3, 0.1)));
  }
  const n = bins.length;
  const woodParts = mergeParts([...fixedWood.map((g) => [g, 255]), ...binWood]);
  const metalParts = mergeParts([...fixedMetal.map((g) => [g, 255]), ...binMetal]);
  const glowParts = binGlow.length ? mergeParts(binGlow) : null;
  const [woodMesh, metalMesh, glowMesh] = addMeshes(group, [
    ["wood", woodParts.geometry, woodMaterial(WOODS.oak, p.seed), true],
    ["bronze", metalParts.geometry, metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }), true],
    ["crystals", glowParts?.geometry, glowMaterial("cyan", { level: 2, id: 40 }), false]
  ]);
  const rigs = [createRigidParts(woodMesh.geometry, woodParts.partOf, n), createRigidParts(metalMesh.geometry, metalParts.partOf, n)];
  if (glowMesh) rigs.push(createRigidParts(glowMesh.geometry, glowParts.partOf, n));
  const slide = (i, d) => {
    const bin = bins[i];
    if (!bin) return;
    bin.pulled = THREE39.MathUtils.clamp(d, 0, 0.3);
    bin.position.z = 0.06 + BD / 2 + bin.pulled;
    for (const rig of rigs) {
      rig.matrices[i].makeTranslation(0, 0, bin.pulled);
      rig.apply();
    }
  };
  bins.forEach((bin, i) => {
    for (const rig of rigs) rig.matrices[i].makeTranslation(0, 0, bin.pulled);
  });
  for (const rig of rigs) rig.apply();
  group.userData.shelf = { bins, slide };
  group.userData.surface = { y: H2, size: [W4, D2] };
}
function buildPrints(group, p, rng) {
  const W4 = 0.9, D2 = 0.3, H2 = 1.5;
  const wood = [], metal = [], paper = [];
  const tone = rng.range(-0.05, 0.08);
  for (const s of [-1, 1]) wood.push(withTone(box([0.03, H2, D2], [s * (W4 / 2 - 0.015), H2 / 2, D2 / 2]), lit(tone)));
  wood.push(withTone(box([W4 - 0.06, H2 - 0.04, 0.015], [0, H2 / 2, 75e-4]), -0.5));
  const levels = [0.05, 0.34, 0.63, 0.92, 1.21];
  for (const y of [...levels, H2 - 0.02]) wood.push(withTone(box([W4 - 0.06, 0.025, D2 - 0.01], [0, y, D2 / 2]), lit(tone + 0.05, 0.12)));
  wood.push(withTone(box([W4 + 0.02, 0.03, D2 + 0.02], [0, H2 + 0.015, D2 / 2]), lit(tone + 0.1)));
  const fullness = { full: [3, 6], some: [1, 4], empty: [0, 1] }[p.fill];
  const stacks = [];
  const frame = (x, y, z, ry, showPrint) => {
    metal.push(withTone(box([0.4, 0.022, 0.26], [x, y + 0.011, z], [0, ry, 0]), lit(-0.05, 0.25)));
    const label = box([0.05, 0.012, 4e-3], [0, 0, 0]);
    label.rotateY(ry);
    label.translate(x + Math.sin(ry) * 0.13, y + 0.011, z + Math.cos(ry) * 0.132);
    paper.push(withTone(label, 0.3));
    if (showPrint) printFace(paper, rng, new THREE39.Matrix4().makeRotationY(ry).setPosition(x, y + 0.023, z));
  };
  levels.forEach((ly) => {
    for (const sx of [-0.215, 0.215]) {
      const count = rng.int(fullness[0], fullness[1]);
      stacks.push({ x: sx, y: ly + 0.0125, count });
      for (let c = 0; c < count; c++) frame(sx + rng.range(-0.012, 0.012), ly + 0.0125 + c * 0.024, D2 / 2 + 5e-3, rng.range(-0.04, 0.04), c === count - 1);
    }
  });
  for (let i = 0; i < rng.int(p.fill === "full" ? 0 : 1, 2); i++) {
    const m = new THREE39.Matrix4().makeTranslation(rng.range(-0.3, 0.3), 0, D2 + 0.08 + i * 0.03).multiply(new THREE39.Matrix4().makeRotationY(rng.range(-0.15, 0.15))).multiply(new THREE39.Matrix4().makeRotationX(Math.PI / 2 - 0.22)).multiply(new THREE39.Matrix4().makeTranslation(0, 0, -0.15));
    metal.push(withTone(box([0.4, 0.022, 0.3], [0, 0.011, 0]).applyMatrix4(m), lit(-0.05, 0.25)));
    printFace(paper, rng, m.clone().multiply(new THREE39.Matrix4().makeTranslation(0, 0.023, 0)), 0.3);
  }
  addMeshes(group, [
    ["wood", mergeToned2(wood), woodMaterial(WOODS.blackenedOak, p.seed), true],
    ["frames", mergeToned2(metal), metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }), true],
    ["prints", mergeToned2(paper), createToonMaterial({ ramp: PRINT.ramp, ink: PRINT.ink, steps: [0.2, 0.42, 0.7], tone: true, id: 21 }), false]
  ]);
  group.userData.shelf = { stacks };
  group.userData.surface = { y: H2 + 0.03, size: [W4 + 0.02, D2 + 0.02] };
}
function printFace(paper, rng, m, depth = 0.22) {
  paper.push(withTone(box([0.34, 4e-3, depth], [0, 2e-3, 0]).applyMatrix4(m), 0.15));
  const n = rng.int(3, 5);
  for (let i = 0; i < n; i++) {
    const horizontal = rng.chance(0.6);
    const len = rng.range(0.1, 0.26);
    const size = horizontal ? [len, 3e-3, 0.016] : [0.016, 3e-3, Math.min(len, depth - 0.06)];
    const pos = [rng.range(-0.15 + size[0] / 2, 0.15 - size[0] / 2), 5e-3, rng.range(-depth / 2 + 0.03 + size[2] / 2, depth / 2 - 0.03 - size[2] / 2)];
    paper.push(withTone(box(size, pos).applyMatrix4(m), -0.75));
  }
}
function buildStandards(group, p, rng) {
  const W4 = 0.7, D2 = 0.4, H2 = 1.6;
  const wood = [], metal = [], glass = [];
  const doorWood = [], doorMetal = [], doorGlass = [];
  const tone = rng.range(-0.05, 0.08);
  for (const s of [-1, 1]) wood.push(withTone(box([0.03, H2 - 0.06, D2], [s * (W4 / 2 - 0.015), (H2 - 0.06) / 2 + 0.06, D2 / 2]), lit(tone)));
  wood.push(withTone(box([W4 - 0.06, H2 - 0.1, 0.015], [0, H2 / 2, 75e-4]), -0.25));
  wood.push(withTone(box([W4 + 0.02, 0.06, D2 + 0.01], [0, 0.03, D2 / 2]), lit(tone - 0.1)));
  wood.push(withTone(box([W4 + 0.04, 0.04, D2 + 0.03], [0, H2 - 0.02, D2 / 2 + 0.01]), lit(tone + 0.1)));
  wood.push(withTone(box([W4 - 0.06, 0.22, D2 - 0.02], [0, 0.17, D2 / 2 - 0.01]), lit(tone - 0.05)));
  wood.push(withTone(box([W4 - 0.08, 0.18, 0.015], [0, 0.17, D2 - 0.012]), lit(tone + 0.14, 0.2)));
  metal.push(withTone(box([0.12, 0.025, 0.02], [0, 0.18, D2 + 5e-3]), lit(0.3)));
  const shelves = [0.28, 0.6, 0.92, 1.24];
  for (const y of shelves) wood.push(withTone(box([W4 - 0.06, 0.02, D2 - 0.06], [0, y, D2 / 2 - 0.02]), lit(tone + 0.05, 0.12)));
  const kinds = ["weights", "weights", "forks", "crystals"];
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  const keep = { full: 1, some: 0.65, empty: 0.2 }[p.fill];
  shelves.forEach((sy, level) => {
    const y = sy + 0.01;
    const kind = kinds[level];
    if (kind === "weights") {
      const count = rng.int(5, 7);
      let x = -W4 / 2 + 0.08;
      for (let i = 0; i < count; i++) {
        const r = 0.055 - i * 65e-4;
        if (rng.chance(keep)) {
          const h = r * 1.5;
          metal.push(withTone(plain(buildLathe([[0, 0], [r, 0], [r, h * 0.8], [r * 0.45, h * 0.85], [r * 0.45, h], [0, h]], { segments: 8, facets: true })).translate(x + r, y, D2 / 2 - 0.02 + rng.range(-0.03, 0.03)), lit(0.2, 0.15)));
        }
        x += r * 2 + 0.018;
      }
    } else if (kind === "forks") {
      for (let i = 0; i < 4; i++) {
        if (!rng.chance(keep)) continue;
        const x = -W4 / 2 + 0.11 + i * 0.155, z = D2 / 2 - 0.02;
        const h = 0.22 - i * 0.03;
        wood.push(withTone(box([0.1, 0.03, 0.08], [x, y + 0.015, z]), lit(tone + 0.2)));
        metal.push(withTone(box([0.012, 0.05, 0.012], [x, y + 0.055, z]), 0.2));
        metal.push(withTone(box([0.05, 0.012, 0.012], [x, y + 0.085, z]), 0.2));
        for (const s of [-1, 1]) metal.push(withTone(box([0.012, h, 0.012], [x + s * 0.019, y + 0.09 + h / 2, z]), lit(0.25)));
      }
    } else {
      wood.push(withTone(box([W4 - 0.16, 0.025, D2 - 0.14], [0, y + 0.0125, D2 / 2 - 0.02]), -0.85));
      for (let i = 0; i < 6; i++) {
        if (!rng.chance(keep)) continue;
        const x = -W4 / 2 + 0.13 + i * 0.09;
        const len = rng.range(0.06, 0.11);
        const g = plain(buildGem({ length: len, radius: 0.022, sides: 6, waist: 0.4, position: new THREE39.Vector3(x, y + 0.025 + len * 0.4, D2 / 2 - 0.02 + rng.range(-0.04, 0.04)), direction: new THREE39.Vector3(rng.range(-0.2, 0.2), 1, 0) }));
        glass.push(cover(withTone(g, 0.25), 1));
      }
    }
  });
  const y0 = 0.29, y1 = H2 - 0.045, dz = D2 + 0.012;
  const dh = y1 - y0, dw = W4 - 0.04;
  for (const [w, h, x, y] of [[0.05, dh, -dw / 2 + 0.025, y0 + dh / 2], [0.05, dh, dw / 2 - 0.025, y0 + dh / 2], [dw, 0.05, 0, y0 + 0.025], [dw, 0.05, 0, y1 - 0.025], [dw, 0.03, 0, y0 + dh * 0.5]]) {
    doorWood.push(withTone(box([w, h, 0.025], [x, y, dz]), lit(tone + 0.08)));
  }
  doorMetal.push(withTone(plain(new THREE39.SphereGeometry(0.016, 6, 4)).translate(dw / 2 - 0.03, y0 + dh * 0.55, dz + 0.025), 0.3));
  for (const y of [y0 + 0.12, y1 - 0.12]) metal.push(withTone(box([0.02, 0.06, 0.02], [-W4 / 2 + 0.01, y, dz]), 0.1));
  doorGlass.push(cover(withTone(box([dw - 0.08, dh - 0.08, 6e-3], [0, y0 + dh / 2, dz]), -0.2), 0.24));
  const woodParts = mergeParts([...wood.map((g) => [g, 255]), ...doorWood.map((g) => [g, 0])]);
  const metalParts = mergeParts([...metal.map((g) => [g, 255]), ...doorMetal.map((g) => [g, 0])]);
  const glassParts = mergeParts([...glass.map((g) => [g, 255]), ...doorGlass.map((g) => [g, 0])]);
  const [woodMesh, metalMesh, glassMesh2] = addMeshes(group, [
    ["wood", woodParts.geometry, woodMaterial(WOODS.walnut, p.seed), true],
    ["brass", metalParts.geometry, metalMaterial(METALS.bronze, { id: 30, tone: true }), true],
    ["glass", glassParts.geometry, createToonMaterial({ ramp: GLASS.ramp, ink: GLASS.ink, steps: [0.25, 0.5, 0.8], tone: true, dither: true, outline: false, id: 32 }), false]
  ]);
  const rigs = [
    createRigidParts(woodMesh.geometry, woodParts.partOf, 1),
    createRigidParts(metalMesh.geometry, metalParts.partOf, 1),
    createRigidParts(glassMesh2.geometry, glassParts.partOf, 1)
  ];
  const hinge = new THREE39.Vector3(-W4 / 2 + 0.01, 0, dz);
  const setDoor = (t) => {
    const a = -THREE39.MathUtils.clamp(t, 0, 1) * 1.9;
    const m = new THREE39.Matrix4().makeTranslation(hinge.x, 0, hinge.z).multiply(new THREE39.Matrix4().makeRotationY(a)).multiply(new THREE39.Matrix4().makeTranslation(-hinge.x, 0, -hinge.z));
    for (const rig of rigs) {
      rig.matrices[0].copy(m);
      rig.apply();
    }
  };
  setDoor(p.door === "open" ? 1 : 0);
  group.userData.shelf = { setDoor };
  group.userData.surface = { y: H2, size: [W4 + 0.04, D2 + 0.03] };
}
function cover(geometry, value) {
  geometry.setAttribute("aCover", new THREE39.BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(value), 1));
  return geometry;
}
function mergeToned2(list) {
  return mergeParts(list.map((g) => [g, 255])).geometry;
}

// src/assets/furniture/lighting/articulated-lamp.js
var articulated_lamp_exports = {};
__export(articulated_lamp_exports, {
  create: () => create72,
  dispose: () => disposeObject,
  meta: () => meta72,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE40 from "three";
var KINDS3 = { reading: "Lecture (cloche ambre, 3 segments)", workshop: "Atelier (c\xF4ne noir, contrepoids)" };
var MOUNTS2 = { desk: "Pos\xE9e sur un socle", clamp: "Serr\xE9e par un \xE9tau (bord de table)", hanging: "Suspendue sous une tige" };
var STATES5 = { lit: "Allum\xE9e", dim: "En veille", off: "\xC9teinte" };
var HALOS3 = { off: "Sans halo", on: "\xC9claire le d\xE9cor (dans le noir)" };
var BASE4 = { lit: 2, dim: 1, off: 0 };
var FIXED4 = 255;
var PALE = { ramp: ["#4a3f22", "#a08c4a", "#f2e2a0", "#fff8dc"], light: "#ffe9a8" };
var params37 = {
  seed: seedParam("Change la pose du bras (angles des articulations), son orientation, la patine, le rythme du scintillement."),
  kind: choiceParam("Mod\xE8le", KINDS3, "Lampe de lecture des Archives (3 segments, cloche ambre) ou lampe d'atelier (2 bras, contrepoids, c\xF4ne noir)."),
  mount: choiceParam("Pose", MOUNTS2, "Sur un socle, serr\xE9e par un \xE9tau au bord d'une table (origine au ras du plateau), ou suspendue sous une tige (au-dessus du catalogue)."),
  state: choiceParam("\xC9tat", STATES5, "Allum\xE9e (scintillement lent), en veille (lueur faible) ou \xE9teinte."),
  halo: choiceParam("Halo", HALOS3, "\xC9claire le d\xE9cor autour d'elle dans le noir (une des 12 lumi\xE8res de halo de la sc\xE8ne)."),
  height: numberParam("Hauteur", 1.8, 1, 4, "Lampe suspendue : hauteur du point d'attache du bras au-dessus du sol (la tige monte au-dessus).", { step: 0.1, unit: "m" }),
  chain: numberParam("Tige", 1, 0.2, 4, "Lampe suspendue : longueur de la tige jusqu'au plafond.", { step: 0.1, unit: "m" })
};
var meta72 = {
  id: "furniture/lighting/articulated-lamp",
  name: "Lampe articul\xE9e",
  nameEn: "Articulated lamp",
  category: "furniture",
  subcategory: "lighting",
  description: "Lampe \xE0 bras articul\xE9 du Complexe : lampe de lecture des Archives (socle rond, trois segments de laiton, plots d'articulation, cloche de verre ambre qui luit) ou lampe d'atelier (deux bras, contrepoids, c\xF4ne noir \xE0 l'int\xE9rieur jaune p\xE2le). Pos\xE9e, serr\xE9e \xE0 un \xE9tau ou suspendue ; allum\xE9e, en veille ou \xE9teinte ; le bras se replie \xE0 la demande. Fiches ARC-06, ATE-09.",
  tags: [
    "lampe",
    "lampe de bureau",
    "lampe articul\xE9e",
    "bras",
    "abat-jour",
    "cloche",
    "contrepoids",
    "\xE9tau",
    "laiton",
    "ambre",
    "lecture",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "\xE9clairage",
    "lumineux",
    "pilotable",
    "int\xE9rieur",
    "desk lamp",
    "articulated lamp",
    "task lamp",
    "arm",
    "lampshade",
    "bell shade",
    "counterweight",
    "clamp",
    "brass",
    "amber",
    "reading",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "lighting",
    "glowing",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine sous le socle (sur le plateau), au ras du bord de la table pour l'\xE9tau (le plateau est en y = 0, z < 0), ou au sol \xE0 l'aplomb de la tige pour la lampe suspendue",
  footprint: { radius: 0.9, height: 2.8 },
  animated: ["flicker", "arm"],
  params: params37,
  variants: [
    { id: "reading", name: "Lecture, pos\xE9e", params: {} },
    { id: "workshop", name: "Atelier, \xE0 l'\xE9tau", params: { kind: "workshop", mount: "clamp" } },
    { id: "hanging", name: "Lecture, suspendue", params: { mount: "hanging" } },
    { id: "off", name: "Atelier \xE9teinte", params: { kind: "workshop", state: "off" } }
  ]
};
function create72(given = {}) {
  const p = resolveParams(meta72.params, given);
  const rng = createRng(p.seed * 7919 + 151);
  const reading = p.kind === "reading";
  const hanging = p.mount === "hanging";
  const lengths = reading ? [0.35, 0.35, 0.35] : [0.6, 0.6];
  const metal = [], glow2 = [];
  const rod = PX * (reading ? 0.6 : 0.75);
  let p0y;
  if (p.mount === "clamp") {
    metal.push([withTone(buildBlock([0.07, 0.04, 0.1], [0, 0.02, -0.04]), 0.05), FIXED4]);
    metal.push([withTone(buildBlock([0.07, 0.17, 0.04], [0, -0.045, 0.02]), -0.1), FIXED4]);
    metal.push([withTone(buildBlock([0.07, 0.03, 0.08], [0, -0.115, -0.02]), -0.05), FIXED4]);
    metal.push([withTone(beam([0, -0.17, -0.04], [0, -0.1, -0.04], PX * 0.5, PX * 0.5), 0.3), FIXED4]);
    metal.push([withTone(beam([-0.04, -0.17, -0.04], [0.04, -0.17, -0.04], PX * 0.5, PX * 0.5), 0.2), FIXED4]);
    p0y = 0.07;
    metal.push([withTone(buildBlock([0.05, 0.04, 0.05], [0, 0.055, -0.04]), 0.15), FIXED4]);
  } else if (hanging) {
    p0y = 0;
  } else {
    const r = reading ? 0.075 : 0.11;
    metal.push([withTone(buildLathe([[0, 0], [r, 0], [r, 0.022], [r * 0.6, 0.04], [0.02, 0.05], [0, 0.05]], { segments: 10, facets: true }), (x, y, z, nx, ny) => ny > 0.5 ? 0.1 : -0.1), FIXED4]);
    p0y = 0.06;
  }
  const P = [new THREE40.Vector3(0, p0y, 0)];
  for (const l of lengths) P.push(P[P.length - 1].clone().add(new THREE40.Vector3(0, l, 0)));
  lengths.forEach((l, k) => {
    const a = P[k], b = P[k + 1];
    const tone = k % 2 ? 0.05 : -0.05;
    if (reading) {
      metal.push([withTone(beam([0, a.y + 0.03, 0], [0, b.y - 0.02, 0], rod, rod), tone), k]);
    } else {
      for (const s of [-1, 1]) metal.push([withTone(beam([s * 0.025, a.y + 0.03, 0], [s * 0.025, b.y - 0.02, 0], rod * 0.7, rod), tone), k]);
      if (k === 0) metal.push([withTone(beam([0, a.y + 0.12, 0.035], [0, b.y - 0.12, 0.035], PX * 0.45, PX * 0.45), 0.35), k]);
      if (k === 1) {
        for (const s of [-1, 1]) metal.push([withTone(beam([s * 0.025, a.y - 0.24, 0], [s * 0.025, a.y, 0], rod * 0.7, rod), tone), k]);
        const weight = plain(new THREE40.CylinderGeometry(0.05, 0.05, 0.13, 8));
        weight.translate(0, a.y - 0.3, 0);
        metal.push([withTone(weight, -0.55), k]);
      }
    }
    const knuckle = plain(new THREE40.CylinderGeometry(PX * 0.9, PX * 0.9, reading ? 0.05 : 0.08, 8));
    knuckle.rotateZ(Math.PI / 2);
    knuckle.translate(0, a.y, 0);
    metal.push([withTone(knuckle, 0.25), k]);
  });
  const last = lengths.length - 1;
  const end = P[P.length - 1];
  const lightLocal = new THREE40.Vector3();
  if (reading) {
    const y = end.y;
    metal.push([withTone(buildLathe([[0, y - 0.02], [0.035, y - 0.02], [0.035, y + 0.02], [0, y + 0.02]], { segments: 8, facets: true }), 0.1), last]);
    const bell = buildLathe([[0.03, y + 0.015], [0.055, y + 0.05], [0.08, y + 0.11], [0.095, y + 0.135], [0, y + 0.135]], { segments: 10, facets: true });
    glow2.push([bell, last]);
    metal.push([withTone(ring({ radius: 0.093, height: PX * 0.4, y: y + 0.13, thickness: PX * 0.4, segments: 10 }), 0.3), last]);
    lightLocal.set(0, y + 0.1, 0);
  } else {
    const y = end.y;
    const cone = buildLathe([[0.03, y], [0.05, y + 0.04], [0.14, y + 0.17], [0.175, y + 0.22], [0.165, y + 0.22], [0.13, y + 0.17], [0.04, y + 0.05], [0.02, y + 0.04]], { segments: 10, facets: true });
    metal.push([withTone(cone, -0.7), last]);
    metal.push([withTone(ring({ radius: 0.172, height: PX * 0.5, y: y + 0.215, thickness: PX * 0.35, segments: 10 }), 0.1), last]);
    const inner = buildLathe([[0.04, y + 0.06], [0.125, y + 0.17], [0.155, y + 0.205], [0, y + 0.205]], { segments: 10, facets: true });
    glow2.push([inner, last]);
    glow2.push([bulb({ radius: PX * 0.9, position: [0, y + 0.15, 0], segments: 6 }), last]);
    lightLocal.set(0, y + 0.18, 0);
  }
  if (hanging) {
    metal.push([withTone(beam([0, 0.04, 0], [0, p.chain, 0], PX * 0.6, PX * 0.6), 0.05), FIXED4]);
    metal.push([withTone(buildLathe([[0, p.chain], [0.08, p.chain], [0.08, p.chain + 0.03], [0, p.chain + 0.04]], { segments: 8, facets: true }), 0.1), FIXED4]);
    metal.push([withTone(buildBlock([0.06, 0.05, 0.06], [0, 0.03, 0]), 0.15), FIXED4]);
  }
  const group = new THREE40.Group();
  group.name = meta72.name;
  const metalMerged = mergeParts(metal);
  const entry = reading ? METALS.blackenedBrass : METALS.castIron;
  const metalMesh = new THREE40.Mesh(metalMerged.geometry, metalMaterial(entry, { id: 30, tone: true }));
  metalMesh.name = "arm";
  metalMesh.castShadow = true;
  metalMesh.receiveShadow = true;
  const glowMerged = mergeParts(glow2);
  withShade(glowMerged.geometry, BASE4[p.state], 4);
  const light = reading ? GLOWS.amber : PALE;
  const glowMat = glowMixMaterial(reading ? glowLevels("amber") : [0, 1, 2, 3].map((l) => [PALE, l]), { id: 31 });
  const glowMesh = new THREE40.Mesh(glowMerged.geometry, glowMat);
  glowMesh.name = "shade";
  const holder = new THREE40.Group();
  holder.add(metalMesh, glowMesh);
  if (hanging) {
    holder.position.y = p.height;
    holder.rotation.z = Math.PI;
  }
  group.add(holder);
  const flicker = createFlicker(glowMerged.geometry, [{ start: 0, count: glowMerged.geometry.attributes.position.count, base: BASE4[p.state], phase: rng.next() }]);
  const rigs = [createRigidParts(metalMerged.geometry, metalMerged.partOf, lengths.length), createRigidParts(glowMerged.geometry, glowMerged.partOf, lengths.length)];
  const tmp = new THREE40.Matrix4();
  const arm = {
    yaw: 0,
    angles: [],
    lightPoint: new THREE40.Vector3(),
    setPose({ yaw: yaw2 = arm.yaw, angles: angles2 = arm.angles } = {}) {
      arm.yaw = yaw2;
      arm.angles = angles2.slice(0, lengths.length);
      const m = new THREE40.Matrix4().makeRotationY(yaw2);
      arm.angles.forEach((a, k) => {
        m.multiply(tmp.makeTranslation(0, P[k].y, 0)).multiply(tmp.makeRotationX(a)).multiply(tmp.makeTranslation(0, -P[k].y, 0));
        for (const rig of rigs) rig.matrices[k].copy(m);
      });
      for (const rig of rigs) rig.apply();
      arm.lightPoint.copy(lightLocal).applyMatrix4(rigs[0].matrices[last]);
      if (hanging) arm.lightPoint.set(-arm.lightPoint.x, p.height - arm.lightPoint.y, arm.lightPoint.z);
    }
  };
  const yaw = rng.range(-0.8, 0.8);
  let angles;
  if (hanging) {
    const a1 = rng.range(-0.35, 0.35), a2 = rng.range(0.6, 1.1) * (rng.chance(0.5) ? 1 : -1);
    angles = reading ? [a1, a2, -(a1 + a2) + rng.range(-0.15, 0.15)] : [a1, -a1 + rng.range(-0.2, 0.2)];
  } else if (reading) {
    const a1 = rng.range(-0.25, 0.08), a2 = rng.range(0.65, 1.05);
    angles = [a1, a2, rng.range(1.9, 2.35) - a1 - a2];
  } else {
    const a1 = rng.range(-0.35, 0.05);
    angles = [a1, rng.range(1.55, 1.85) - a1];
  }
  arm.setPose({ yaw, angles });
  const halo = p.halo === "on" && p.state !== "off" ? createGlowLight() : null;
  if (halo) glowMat.addEventListener("dispose", () => halo.release());
  const haloColor = rgb(light.light);
  const haloAt = new THREE40.Vector3();
  const reach = (p.state === "lit" ? 2.2 : 1.3) * (reading ? 1 : 1.3);
  const baseUpdate = group.updateMatrixWorld.bind(group);
  let lastTime = -1;
  group.updateMatrixWorld = (force) => {
    const time = sharedUniforms.uTime.value;
    if (time !== lastTime) {
      lastTime = time;
      flicker(time);
    }
    baseUpdate(force);
    if (halo) {
      const level = glowMerged.geometry.attributes.aShade.array[0] * 4 - 0.5;
      halo.set(group.localToWorld(haloAt.copy(arm.lightPoint)), haloColor, reach * (0.85 + 0.08 * level), 1 + 0.15 * level);
    }
  };
  group.userData.arm = arm;
  group.userData.lightPoint = arm.lightPoint;
  group.userData.asset = { id: meta72.id, params: p };
  return group;
}

// src/assets/props/machines/cable-tray.js
var cable_tray_exports = {};
__export(cable_tray_exports, {
  create: () => create73,
  createRun: () => createRun,
  dispose: () => disposeObject,
  meta: () => meta73,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE41 from "three";
var MOUNTS3 = { wall: "Mural (goulotte ouverte)", floor: "Au sol (\xE0 couvercle)" };
var PIECES = { straight: "Droit", elbow: "Coude", tee: "En T" };
var SHEATH = { ramp: ["#b8621f", "#141016", "#2a2226", "#463a36", "#6a5848"], ink: "#0a0809" };
var AMBER2 = -3;
var W = 0.3;
var GAP2 = 0.05;
var RAMP = 0.12;
var params38 = {
  seed: seedParam("Change le nombre (2 \xE0 4) et la couleur des c\xE2bles, le collier ouvert, la plaque de couvercle manquante ou d\xE9cal\xE9e, les tons."),
  mount: choiceParam("Pose", MOUNTS3, "Goulotte ouverte au mur sur des pattes (galerie, couloirs), ou goulotte basse \xE0 couvercle au sol (salles d'\xE9tude)."),
  piece: choiceParam("Module", PIECES, "Droit ; coude (mural : angle rentrant de deux murs ; sol : virage \xE0 90\xB0) ; T (mural : descente de 1 m le long du mur ; sol : d\xE9part sur le c\xF4t\xE9)."),
  length: numberParam("Longueur", 2, 1, 4, "Longueur du module droit et du tronc du T (les bras du coude font 1 m).", { step: 0.5, unit: "m" }),
  height: numberParam("Hauteur", 2.4, 0.4, 6, "Mural : hauteur du fond de la goulotte (2,4 et 2,8 m dans la Galerie, 3,0 m dans les couloirs de liaison).", { step: 0.1, unit: "m" })
};
var meta73 = {
  id: "props/machines/cable-tray",
  name: "Chemin de c\xE2bles",
  nameEn: "Cable tray",
  category: "props",
  subcategory: "machines",
  description: "Chemin de c\xE2bles du Complexe en modules de 2 m : goulotte de bronze ouverte au mur sur des pattes, 2 \xE0 4 c\xE2bles d'un pixel serr\xE9s par des colliers de cuir ; ou goulotte basse au sol \xE0 couvercles \xE0 charni\xE8res et pentes d'acc\xE8s. Droit, coude, T ; parcours entier par points (createRun). Fiches GAL-04, ETU-06.",
  tags: [
    "chemin de c\xE2bles",
    "goulotte",
    "c\xE2bles",
    "cuivre",
    "gaine",
    "collier",
    "cuir",
    "couvercle",
    "charni\xE8res",
    "pente d'acc\xE8s",
    "patte",
    "coude",
    "module",
    "galerie",
    "salle d'\xE9tude",
    "le complexe",
    "complexe",
    "ancien-tech",
    "praticable",
    "int\xE9rieur",
    "cable tray",
    "cable trunking",
    "cables",
    "copper wire",
    "sheath",
    "leather strap",
    "lid plates",
    "hinges",
    "access ramp",
    "wall bracket",
    "elbow",
    "modular",
    "gallery",
    "study room",
    "ancient complex",
    "ancient-tech",
    "walkable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; le module suit x, centr\xE9 sur l'origine au sol. Mural : le mur est le plan z = 0, la goulotte avance vers +z ; coude : le second mur est le plan x = 0 (c\xF4t\xE9 x < 0). Au sol : la goulotte est centr\xE9e sur son trac\xE9",
  footprint: { radius: 1.2, height: 2.5 },
  animated: [],
  params: params38,
  variants: [
    { id: "wall", name: "Mural, droit", params: {} },
    { id: "wall-elbow", name: "Mural, coude", params: { piece: "elbow" } },
    { id: "wall-tee", name: "Mural, descente", params: { piece: "tee" } },
    { id: "floor", name: "Au sol, droit", params: { mount: "floor" } },
    { id: "floor-tee", name: "Au sol, en T", params: { mount: "floor", piece: "tee" } }
  ]
};
function create73(given = {}) {
  const p = resolveParams(meta73.params, given);
  const rng = createRng(p.seed * 3373 + 59);
  const L2 = p.length;
  const out = { metal: [], sheath: [] };
  const cables = pickCables(rng);
  if (p.mount === "wall") {
    const path = p.piece === "elbow" ? [[-1, 0], [0, 0], [0, 1]] : [[-L2 / 2, 0], [L2 / 2, 0]];
    wallRun(out, rng, path, p.height, cables);
    if (p.piece === "tee") wallDrop(out, rng, 0, p.height, cables);
  } else {
    const path = p.piece === "elbow" ? [[-1, 0], [0, 0], [0, 1]] : [[-L2 / 2, 0], [L2 / 2, 0]];
    const openings = p.piece === "tee" ? [{ s0: L2 / 2 - W / 2 - RAMP, s1: L2 / 2 + W / 2 + RAMP, side: 1 }] : [];
    floorRun(out, rng, path, cables, openings);
    if (p.piece === "tee") floorRun(out, rng, [[0, W / 2 - 0.015], [0, 1]], cables, [], { startOpen: true });
  }
  return finish(out, p, { length: p.piece === "elbow" ? 2 : L2 + (p.piece === "tee" ? 1 : 0), mount: p.mount });
}
function createRun(points, given = {}) {
  const p = resolveParams(meta73.params, given);
  const rng = createRng(p.seed * 3373 + 59);
  const out = { metal: [], sheath: [] };
  const cables = pickCables(rng);
  if (p.mount === "wall") wallRun(out, rng, points, p.height, cables);
  else floorRun(out, rng, points, cables, []);
  return finish(out, p, { length: measurePath(points).length, mount: p.mount });
}
function pickCables(rng) {
  const n = rng.int(2, 4);
  const amber = rng.next() < 0.5 ? rng.int(0, n - 1) : -1;
  return Array.from({ length: n }, (_, i) => i === amber ? "amber" : rng.next() < 0.45 ? "copper" : "black");
}
function pushCable(out, kind, geometry) {
  if (kind === "copper") out.metal.push(withTone(geometry, 0.35));
  else out.sheath.push(withTone(geometry, kind === "amber" ? AMBER2 : (x, y, z, nx, ny) => ny > 0.5 ? 0.05 : -0.1));
}
function wallRun(out, rng, path, h, cables) {
  const t = rng.range(-0.06, 0.06);
  const sweep = (section, tone) => out.metal.push(withTone(buildSweep(path, section), tone));
  sweep([[GAP2, h], [GAP2 + W, h], [GAP2 + W, h + 0.012], [GAP2, h + 0.012]], (x, y, z, nx, ny) => t + (ny > 0.5 ? -0.25 : 0));
  sweep([[GAP2, h], [GAP2 + 0.012, h], [GAP2 + 0.012, h + 0.08], [GAP2, h + 0.08]], t - 0.05);
  sweep([[GAP2 + W - 0.012, h], [GAP2 + W, h], [GAP2 + W, h + 0.08], [GAP2 + W - 0.012, h + 0.08]], (x, y, z, nx, ny) => t + (ny > 0.5 ? 0.3 : 0.05));
  cables.forEach((kind, i) => {
    const u = GAP2 + 0.045 + i * 0.065;
    pushCable(out, kind, buildSweep(path, [[u - 0.026, h + 0.012], [u + 0.026, h + 0.012], [u + 0.026, h + 0.062], [u - 0.026, h + 0.062]]));
  });
  const { length, pointAt } = measurePath(path);
  const frame = (s) => {
    const { point: [x, z], direction: [dx, dz] } = pointAt(s);
    return { x, z, dx, dz, nx: -dz, nz: dx };
  };
  const stations = [];
  let s0 = 0;
  for (let j = 1; j < path.length; j++) {
    const l = Math.hypot(path[j][0] - path[j - 1][0], path[j][1] - path[j - 1][1]);
    const nb = Math.max(1, Math.round(l));
    for (let i = 0; i < nb; i++) stations.push(s0 + (nb === 1 ? l / 2 : 0.3 + i * (l - 0.6) / (nb - 1)));
    s0 += l;
  }
  for (const s of stations) {
    const f = frame(s);
    const P = (u, y) => [f.x + f.nx * u, y, f.z + f.nz * u];
    out.metal.push(withTone(beam(P(6e-3, h - 0.13), P(6e-3, h + 0.01), 0.07, 0.012, 0, new THREE41.Vector3(f.nx, 0, f.nz)), t - 0.1));
    out.metal.push(withTone(beam(P(0.012, h - 0.016), P(GAP2 + W, h - 0.016), 0.035, 0.03), t));
    out.metal.push(withTone(beam(P(0.012, h - 0.2), P(GAP2 + W * 0.62, h - 0.03), 0.03, 0.025), t - 0.08));
  }
  const top = h + 0.062;
  const open = rng.next() < 0.6 ? rng.int(0, Math.floor(length / 0.5) - 1) : -1;
  const shift = rng.range(-0.08, 0.08);
  for (let k = 0; k * 0.5 + 0.25 < length; k++) {
    const f = frame(k * 0.5 + 0.25 + shift);
    const P = (u, y) => [f.x + f.nx * u, y, f.z + f.nz * u];
    const reach = GAP2 + 0.03 + cables.length * 0.065;
    if (k === open) {
      out.sheath.push(withTone(beam(P(GAP2 + W + 0.012, h + 0.07), P(GAP2 + W + 0.02, h - 0.12), 0.035, 0.012), 0.15));
      continue;
    }
    out.sheath.push(withTone(beam(P(GAP2 + 0.02, top + 6e-3), P(reach, top + 6e-3), 0.035, 0.012), 0.2));
    out.metal.push(withTone(buildBlock([0.02, 0.016, 0.02], P(reach - 0.01, top + 0.012)), 0.5));
  }
}
function wallDrop(out, rng, x, h, cables) {
  const t = rng.range(-0.06, 0.06);
  const y0 = h - 1, y1 = h, cy = (y0 + y1) / 2;
  out.metal.push(withTone(buildBlock([W, 1, 0.012], [x, cy, GAP2 + 6e-3]), t - 0.2));
  for (const s of [-1, 1]) out.metal.push(withTone(buildBlock([0.012, 1, 0.08], [x + s * (W / 2 - 6e-3), cy, GAP2 + 0.04]), t + 0.05));
  out.metal.push(withTone(buildBlock([W + 0.04, 0.03, 0.1], [x, y0 - 0.015, GAP2 + 0.05]), t));
  cables.slice(0, 2).forEach((kind, i) => {
    const g = buildBlock([0.05, 1.04, 0.05], [x - 0.05 + i * 0.1, cy + 0.04, GAP2 + 0.04]);
    pushCable(out, kind, g);
  });
  for (const y of [h - 0.35, h - 0.75]) out.sheath.push(withTone(buildBlock([W - 0.04, 0.035, 0.012], [x, y, GAP2 + 0.072]), 0.2));
}
function floorRun(out, rng, path, cables, openings, { startOpen = false } = {}) {
  const t = rng.range(-0.05, 0.05);
  const h = 0.06;
  const { length } = measurePath(path);
  for (const side of [-1, 1]) {
    const cuts = openings.filter((o) => o.side === side).sort((a, b) => a.s0 - b.s0);
    let s = 0;
    const spans = [];
    for (const o of cuts) {
      if (o.s0 > s) spans.push([s, o.s0]);
      s = Math.max(s, o.s1);
    }
    if (s < length) spans.push([s, length]);
    for (const [a, b] of spans) {
      const sub = slicePath(path, a, b);
      const u0 = side * (W / 2 - 0.015), u1 = side * (W / 2);
      out.metal.push(withTone(buildSweep(sub, [[u0, 0], [u1, 0], [u1, h - 0.012], [u0, h - 0.012]]), t - 0.05));
      out.metal.push(withTone(buildSweep(sub, [[u1, 0], [side * (W / 2 + RAMP), 0], [u1, h - 0.012]]), (x, y, z, nx, ny) => t + (ny > 0.5 ? -0.05 : -0.2)));
    }
  }
  out.sheath.push(withTone(buildSweep(path, [[-W / 2 + 0.015, 0], [W / 2 - 0.015, 0], [W / 2 - 0.015, 4e-3], [-W / 2 + 0.015, 4e-3]]), -0.6));
  const n = Math.max(3, cables.length + 1);
  for (let i = 0; i < n; i++) {
    const u = -W / 2 + 0.05 + i * ((W - 0.1) / (n - 1));
    pushCable(out, cables[i % cables.length], buildSweep(path, [[u - 0.022, 4e-3], [u + 0.022, 4e-3], [u + 0.022, 0.044], [u - 0.022, 0.044]]));
  }
  const plates = Math.max(1, Math.round(length / 0.5));
  const step = length / plates;
  const odd = rng.next() < 0.8 ? rng.int(0, plates - 1) : -1;
  const mode = rng.next() < 0.55 ? "missing" : "shifted";
  const { pointAt } = measurePath(path);
  const dots = [];
  for (let k = 0; k < plates; k++) {
    let a = k * step + 4e-3, b = (k + 1) * step - 4e-3;
    if (k === 0 && startOpen) a = 0;
    let lift = 0;
    if (k === odd && mode === "missing") continue;
    if (k === odd) a += 0.09, b = Math.min(length, b + 0.09), lift = 6e-3;
    const pt = rng.range(-0.07, 0.07);
    out.metal.push(withTone(buildSweep(slicePath(path, a, b), [[-W / 2, h - 0.012 + lift], [W / 2, h - 0.012 + lift], [W / 2, h + lift], [-W / 2, h + lift]]), (x, y, z, nx, ny) => t + pt + (ny > 0.5 ? -0.2 : 0)));
    for (const f of [0.25, 0.75]) {
      const { point: [x, z], direction: [dx, dz] } = pointAt(a + (b - a) * f);
      dots.push({ position: [x - dz * (W / 2 - 0.035), h + lift + 2e-3, z + dx * (W / 2 - 0.035)], size: [PX * 0.8, PX * 0.8], normal: [0, 1, 0], tone: 0.35 });
    }
  }
  if (dots.length) out.metal.push(buildQuads(dots));
}
function finish(out, p, tray) {
  const group = new THREE41.Group();
  group.name = meta73.name;
  const add = (name, list, material) => {
    if (!list.length) return;
    const mesh = new THREE41.Mesh(mergeToned(list), material);
    mesh.name = name;
    mesh.castShadow = p.mount === "wall";
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add("bronze", out.metal, metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  add("sheath", out.sheath, createToonMaterial({ ramp: SHEATH.ramp, ink: SHEATH.ink, steps: [0.03, 0.3, 0.52, 0.76], tone: true, crease: true, id: 33 }));
  group.userData.tray = tray;
  if (p.mount === "floor") group.userData.walkable = { top: 0.06 };
  group.userData.asset = { id: meta73.id, params: p };
  return group;
}

// src/assets/props/tools/artisan-tools.js
var artisan_tools_exports = {};
__export(artisan_tools_exports, {
  create: () => create74,
  dispose: () => disposeObject,
  meta: () => meta74,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE42 from "three";
var TOOLS = {
  kit: "Trousse de cuir (les 12 outils)",
  "chasing-hammer": "Marteau de ciselage",
  "side-cutters": "Pince coupante",
  screwdriver: "Tournevis",
  "adjustable-wrench": "Cl\xE9 \xE0 molette",
  "soldering-iron": "Fer \xE0 souder",
  chisel: "Burin",
  file: "Lime",
  "folding-rule": "M\xE8tre pliant",
  compass: "Compas",
  "feeler-gauge": "Calibre \xE0 lames",
  hacksaw: "Scie \xE0 m\xE9taux",
  "wire-stripper": "Pince \xE0 d\xE9nuder",
  "survey-staff": "Mire de 2 m (kit d'\xE9tude)",
  "brass-rule": "R\xE8gle de laiton (kit d'\xE9tude)",
  "listening-rod": "Sonde d'\xE9coute \xE0 tige (salle 6)"
};
var KIT = ["chasing-hammer", "side-cutters", "screwdriver", "adjustable-wrench", "soldering-iron", "chisel", "file", "folding-rule", "compass", "feeler-gauge", "hacksaw", "wire-stripper"];
var LONG = /* @__PURE__ */ new Set(["survey-staff", "brass-rule", "listening-rod"]);
var POSES = {
  lying: "Couch\xE9 (sur une surface)",
  upright: "Debout (mire sur tr\xE9pied ; r\xE8gle et sonde appuy\xE9es au mur)",
  hand: "En main (origine au point de prise)"
};
var PAINT = { ramp: ["#121117", "#3a3640", "#b9b3a2", "#e6dfc8"], ink: "#0b0a0e" };
var params39 = {
  seed: seedParam("Change l'usure et les tons, l'ouverture des pinces, du compas et du calibre, les plis du m\xE8tre, l'angle de pose ; dans la trousse, l'ordre des outils et ceux qui manquent."),
  tool: choiceParam("Outil", TOOLS, "Un des 12 outils de l'Atelier, la mire, la r\xE8gle ou la sonde d'\xE9coute, ou la trousse qui range les 12 outils."),
  pose: choiceParam("Pose", POSES, "Couch\xE9, debout (mire, r\xE8gle et sonde ; les petits outils restent couch\xE9s) ou en main : origine au point de prise, outil vers +y (userData.grip, userData.tip).")
};
var meta74 = {
  id: "props/tools/artisan-tools",
  name: "Outils d'artisan",
  nameEn: "Artisan tools",
  category: "props",
  subcategory: "tools",
  description: "Outils \xE0 main de l'Atelier du Complexe : marteau de ciselage, pinces, tournevis, cl\xE9 \xE0 molette, fer \xE0 souder, burin, lime, m\xE8tre pliant, compas, calibre \xE0 lames, scie \xE0 m\xE9taux, un par un ou rang\xE9s dans une trousse de cuir ; et la mire \xE0 bandes, la r\xE8gle de laiton, la sonde d'\xE9coute \xE0 pavillon. Couch\xE9s, debout ou en main. Fiches ATE-06, ETU-12, E6-07.",
  tags: [
    "outils",
    "outil \xE0 main",
    "trousse",
    "marteau",
    "pince",
    "tournevis",
    "cl\xE9 \xE0 molette",
    "fer \xE0 souder",
    "burin",
    "lime",
    "m\xE8tre pliant",
    "compas",
    "calibre",
    "scie \xE0 m\xE9taux",
    "pince \xE0 d\xE9nuder",
    "mire",
    "r\xE8gle",
    "sonde d'\xE9coute",
    "pavillon",
    "acier",
    "laiton",
    "cuir",
    "objet de main",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "int\xE9rieur",
    "tools",
    "hand tool",
    "tool roll",
    "hammer",
    "pliers",
    "screwdriver",
    "adjustable wrench",
    "soldering iron",
    "cold chisel",
    "metal file",
    "folding rule",
    "drafting compass",
    "feeler gauge",
    "hacksaw",
    "wire stripper",
    "survey staff",
    "ruler",
    "listening rod",
    "ear trumpet",
    "steel",
    "brass",
    "leather",
    "handheld",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; couch\xE9 : origine au sol, au milieu de l'outil (ou de la trousse) ; debout : origine au pied ; en main : origine au point de prise, l'outil vers +y, sa face vers +z",
  footprint: { radius: 1, height: 0.2 },
  animated: [],
  params: params39,
  variants: variantsOf("tool", params39.tool)
};
var lit2 = (t = 0) => (x, y, z, nx, ny) => t + (ny > 0.5 ? 0.14 : ny < -0.5 ? -0.3 : 0);
function rodX(r0, x0, x1, y = r0, z = 0, sides = 6, r1 = r0) {
  const g = plain(new THREE42.CylinderGeometry(r1, r0, x1 - x0, sides));
  g.rotateZ(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, z);
  return g;
}
function post(r, h, x, y, z, sides = 8) {
  return plain(new THREE42.CylinderGeometry(r, r, h, sides)).translate(x, y, z);
}
var box2 = (size, position, ry = 0) => buildBlock(size, position, [0, ry, 0]);
var DRAW = {
  "chasing-hammer"(add, rng) {
    add.wood(withTone(rodX(0.016, 0, 0.29, 0.02), lit2(0.35 + rng.range(-0.05, 0.05))));
    add.wood(withTone(rodX(0.022, 0, 0.075, 0.022, 0, 6, 0.018), lit2(0.3)));
    add.steel(withTone(box2([0.042, 0.042, 0.11], [0.305, 0.021, 0]), lit2(0.05)));
    add.steel(withTone(plain(new THREE42.CylinderGeometry(0.026, 0.024, 0.03, 8)).rotateX(Math.PI / 2).translate(0.305, 0.024, 0.065), lit2(0.2)));
    add.steel(withTone(plain(new THREE42.SphereGeometry(0.024, 6, 4)).translate(0.305, 0.024, -0.065), lit2(0.1)));
    return { length: 0.33, grip: 0.07, tip: 0.305 };
  },
  "side-cutters"(add, rng, o) {
    pliers(add, rng, { jaw: 0.065, pointed: true, sleeve: -0.55, stowed: o.stowed });
    return { length: 0.23, grip: 0.06, tip: 0.225 };
  },
  "wire-stripper"(add, rng, o) {
    pliers(add, rng, { jaw: 0.08, pointed: false, sleeve: 0.15, stowed: o.stowed });
    return { length: 0.24, grip: 0.06, tip: 0.235 };
  },
  screwdriver(add, rng) {
    add.wood(withTone(rodX(0.026, 0, 0.12, 0.026, 0, 6, 0.022), lit2(0.3 + rng.range(-0.08, 0.05))));
    add.brass(withTone(rodX(0.019, 0.12, 0.138, 0.026), lit2(0.1)));
    add.steel(withTone(rodX(0.012, 0.138, 0.29, 0.026, 0, 6), lit2(0.15)));
    add.steel(withTone(box2([0.022, 8e-3, 0.03], [0.298, 0.026, 0]), lit2(0.25)));
    return { length: 0.31, grip: 0.06, tip: 0.305 };
  },
  "adjustable-wrench"(add, rng) {
    const open = rng.range(0.012, 0.03);
    add.steel(withTone(box2([0.22, 0.016, 0.038], [0.11, 8e-3, 0]), lit2(0)));
    add.steel(withTone(box2([0.016, 5e-3, 0.016], [0.03, 0.017, 0]), lit2(-0.7)));
    add.steel(withTone(box2([0.07, 0.02, 0.07], [0.245, 0.01, 0.01]), lit2(0.05)));
    add.steel(withTone(box2([0.055, 0.02, 0.02], [0.3, 0.01, 0.034]), lit2(0.15)));
    add.steel(withTone(box2([0.05, 0.02, 0.02], [0.298, 0.01, 0.024 - open - 0.02]), lit2(0.15)));
    add.brass(withTone(rodX(0.013, 0.225, 0.262, 0.012, -0.03, 6), lit2(0.2)));
    return { length: 0.33, grip: 0.08, tip: 0.31 };
  },
  "soldering-iron"(add, rng) {
    add.wood(withTone(rodX(0.022, 0, 0.13, 0.024, 0, 6, 0.024), lit2(0.25 + rng.range(-0.05, 0.08))));
    add.brass(withTone(rodX(0.017, 0.13, 0.145, 0.024), lit2(0.15)));
    add.steel(withTone(rodX(0.01, 0.145, 0.27, 0.024, 0, 5), lit2(0.1)));
    add.brass(withTone(box2([0.075, 0.03, 0.03], [0.3, 0.024, 0]), lit2(-0.2)));
    add.brass(withTone(box2([0.02, 0.016, 0.03], [0.345, 0.024, 0]), lit2(-0.05)));
    return { length: 0.36, grip: 0.065, tip: 0.35 };
  },
  chisel(add, rng) {
    add.steel(withTone(plain(new THREE42.CylinderGeometry(0.022, 0.018, 0.02, 8)).rotateZ(-Math.PI / 2).translate(0.01, 0.019, 0), lit2(-0.25 + rng.range(-0.05, 0.05))));
    add.steel(withTone(rodX(0.017, 0.02, 0.2, 0.019, 0, 8), lit2(0.05)));
    add.steel(withTone(box2([0.055, 0.012, 0.034], [0.225, 0.019, 0]), lit2(0.25)));
    return { length: 0.25, grip: 0.1, tip: 0.25 };
  },
  file(add, rng) {
    add.wood(withTone(rodX(0.022, 0, 0.1, 0.022, 0, 6, 0.019), lit2(0.3 + rng.range(-0.05, 0.05))));
    add.brass(withTone(rodX(0.017, 0.1, 0.114, 0.022), lit2(0.1)));
    const n = 10;
    for (let i = 0; i < n; i++) {
      const w = 0.036 - i / n * 0.014;
      add.steel(withTone(box2([0.02, 0.012, w], [0.124 + i * 0.02, 0.022, 0]), lit2(i % 2 ? 0.12 : -0.15)));
    }
    return { length: 0.32, grip: 0.05, tip: 0.31 };
  },
  "folding-rule"(add, rng, { stowed }) {
    const n = rng.int(4, 6);
    const L2 = 0.15;
    let x = 0, z = 0, a = rng.range(-0.2, 0.2);
    const points = [[x, z]];
    for (let i = 0; i < n; i++) {
      const x1 = x + Math.cos(a) * L2, z1 = z + Math.sin(a) * L2;
      const y = 6e-3 + (stowed ? i : i % 2) * 9e-3;
      const seg = box2([L2 + 0.012, 0.01, 0.032], [0, 0, 0]);
      seg.rotateY(-a);
      seg.translate((x + x1) / 2, y, (z + z1) / 2);
      add.wood(withTone(seg, lit2(0.55)));
      for (let k = 1; k < 4; k++) {
        const t = k / 4;
        const tick2 = box2([8e-3, 4e-3, 0.012], [0, 0, 0]);
        tick2.rotateY(-a);
        tick2.translate(x + (x1 - x) * t + Math.sin(a) * 9e-3, y + 6e-3, z + (z1 - z) * t - Math.cos(a) * 9e-3);
        add.wood(withTone(tick2, -0.7));
      }
      if (i > 0) add.brass(withTone(post(0.012, 0.026, x, 0.013, z, 6), lit2(0.2)));
      x = x1;
      z = z1;
      points.push([x, z]);
      a += stowed ? (i % 2 ? -1 : 1) * (Math.PI - 0.06) : (i % 2 ? 1 : -1) * rng.range(0.4, 2.4) * (rng.chance(0.5) ? 1 : -1);
    }
    const cx = points.reduce((s, q) => s + q[0], 0) / points.length;
    const cz = points.reduce((s, q) => s + q[1], 0) / points.length;
    add.shift(-cx + 0, -cz);
    return { length: L2 * n, grip: 0.07 - cx, tip: points[points.length - 1][0] - cx };
  },
  compass(add, rng, { stowed }) {
    const half2 = stowed ? 0.07 : rng.range(0.08, 0.32);
    add.brass(withTone(post(0.024, 0.022, 0, 0.011, 0, 8), lit2(0.2)));
    add.brass(withTone(post(9e-3, 0.03, -0.025, 0.012, 0, 6), lit2(0.1)));
    const L2 = 0.2;
    for (const s of [-1, 1]) {
      const end = [Math.cos(half2) * L2, 0.01, s * Math.sin(half2) * L2];
      const mid = [end[0] * 0.85, 0.01, end[2] * 0.85];
      add.brass(withTone(beam([0.01, 0.01, s * 8e-3], mid, 0.016, 0.014), lit2(0.1)));
      add.steel(withTone(beam(mid, [end[0] + 0.02, 8e-3, end[2] + s * 3e-3], 9e-3, 9e-3), lit2(0.2)));
    }
    const r = L2 * 0.55;
    add.brass(withTone(beam([Math.cos(half2) * r, 0.016, Math.sin(half2) * r], [Math.cos(-half2) * r, 0.016, Math.sin(-half2) * r], 8e-3, 6e-3), lit2(0)));
    return { length: L2 + 0.03, grip: 0, tip: L2 };
  },
  "feeler-gauge"(add, rng, { stowed }) {
    const spread = stowed ? 0.08 : rng.range(0, 1.1);
    add.brass(withTone(box2([0.13, 0.014, 0.034], [0.06, 7e-3, 0]), lit2(0)));
    add.brass(withTone(post(0.011, 0.04, 8e-3, 0.02, 0, 6), lit2(0.25)));
    const n = 7;
    for (let k = 0; k < n; k++) {
      const a = (k / (n - 1) - 0.5) * spread + spread * 0.25;
      const leaf = box2([0.13, 3e-3, 0.02 - k * 15e-4], [0.075, 0, 0]);
      leaf.rotateY(a);
      leaf.translate(8e-3, 0.016 + k * 32e-4, 0);
      add.steel(withTone(leaf, lit2(k % 2 ? 0.18 : 0)));
    }
    return { length: 0.16, grip: 0.05, tip: 0.14 };
  },
  hacksaw(add, rng) {
    const y = 0.012;
    add.steel(withTone(box2([0.36, 0.018, 0.018], [0.24, y, 0.06]), lit2(0.05)));
    for (const x of [0.065, 0.415]) add.steel(withTone(box2([0.018, 0.018, 0.11], [x, y, 0.014]), lit2(0.05)));
    add.steel(withTone(box2([0.34, 6e-3, 0.024], [0.24, 6e-3, -0.036]), lit2(0.3)));
    add.brass(withTone(box2([0.03, 0.016, 0.03], [0.44, y, -0.036]), lit2(0.2)));
    add.wood(withTone(beam([0.065, 0.016, -0.03], [0, 0.016, -0.085], 0.04, 0.032), lit2(0.3 + rng.range(-0.05, 0.05))));
    return { length: 0.46, grip: 0.03, tip: 0.24 };
  },
  "survey-staff"(add, rng, { upright = false }) {
    add.brass(withTone(rodX(0.018, 0, 2, 0.018, -0.05, 6), lit2(0.05)));
    add.brass(withTone(rodX(0.024, 0, 0.06, 0.024, -0.05, 6), lit2(0.2)));
    add.brass(withTone(box2([0.05, 0.03, 0.11], [1.975, 0.022, -0.01]), lit2(0.15)));
    const start = 0.3;
    const worn = rng.range(-0.08, 0.04);
    for (let i = 0; i < 13; i++) {
      const dark2 = i % 2 === 1;
      add.paint(withTone(box2([0.125, 0.022, 0.09], [start + 0.0625 + i * 0.125, 0.022, 0]), dark2 ? -1.2 : lit2(worn + (rng.chance(0.15) ? -0.12 : 0))));
    }
    for (let k = 0; k < 3; k++) {
      if (upright) {
        const a = k / 3 * Math.PI * 2 + 0.4;
        add.brass(withTone(beam([0.55, 0.018, -0.05], [0, 0.018 + Math.cos(a) * 0.32, -0.05 + Math.sin(a) * 0.32], 0.014, 0.014), 0.05));
      } else {
        add.brass(withTone(rodX(7e-3, 0.05, 0.55, 8e-3 + k * 0.012, -0.08 - k * 6e-3, 4), 0));
      }
    }
    return { length: 2, grip: 1.15, tip: 2 };
  },
  "brass-rule"(add, rng) {
    add.brass(withTone(box2([1, 0.012, 0.1], [0.5, 6e-3, 0]), (x, y, z, nx, ny) => ny > 0.5 ? 0.08 + rng.range(-0.02, 0.02) : -0.2));
    for (let i = 1; i < 20; i++) {
      const long = i % 2 === 0;
      add.brass(withTone(box2([0.012, 4e-3, long ? 0.034 : 0.018], [i * 0.05, 0.013, 0.05 - (long ? 0.017 : 9e-3) - 4e-3]), -0.85));
      if (long && i % 4 === 0) add.brass(withTone(box2([0.014, 4e-3, 0.014], [i * 0.05, 0.013, -0.02]), -0.7));
    }
    return { length: 1, grip: 0.5, tip: 1 };
  },
  "listening-rod"(add, rng) {
    add.steel(withTone(rodX(4e-3, 0, 0.06, 0.018, 0, 5, 0.016), lit2(0.2)));
    add.brass(withTone(rodX(0.016, 0.06, 1.88, 0.018, 0, 6), lit2(0.05 + rng.range(-0.04, 0.04))));
    add.wood(withTone(rodX(0.026, 0.92, 1.18, 0.026, 0, 6), lit2(-0.5)));
    for (const x of [0.92, 1.18]) add.brass(withTone(rodX(0.03, x - 8e-3, x + 8e-3, 0.026, 0, 6), lit2(0.2)));
    const horn = plain(buildLathe([[0.016, 0], [0.024, 0.06], [0.045, 0.12], [0.075, 0.16], [0.075, 0.17], [0.012, 0.17]], { segments: 8, facets: true }));
    horn.rotateZ(-Math.PI / 2);
    horn.translate(1.84, 0.075, 0);
    add.brass(withTone(horn, (x, y, z, nx, ny, nz) => nx > 0.6 ? -0.7 : ny > 0.4 ? 0.2 : 0));
    return { length: 2.01, grip: 1.05, tip: 2 };
  }
};
function pliers(add, rng, { jaw, pointed, sleeve, stowed }) {
  const pivot = 0.15;
  const open = stowed ? 8e-3 : rng.range(0.02, 0.06);
  const y = 0.01;
  for (const s of [-1, 1]) {
    const end = [0, y, s * (0.022 + open)];
    add.steel(withTone(beam([pivot, y, 0], end, 0.014, 0.016), lit2(0.05)));
    add.wood(withTone(beam([0.115, y + 2e-3, s * (0.022 + open) * (0.115 / pivot) * 0.75 + s * 6e-3], [0, y + 2e-3, s * (0.025 + open)], 0.024, 0.022), lit2(sleeve)));
    if (pointed) add.steel(withTone(beam([pivot, y, s * 6e-3], [pivot + jaw, y, s * 2e-3], 0.016, 0.016), lit2(0.15)));
    else {
      add.steel(withTone(box2([jaw, 0.016, 0.014], [pivot + jaw / 2, y, s * 8e-3]), lit2(0.15)));
    }
  }
  if (!pointed) add.steel(withTone(box2([0.012, 4e-3, 0.03], [pivot + jaw * 0.45, y + 9e-3, 0]), -0.8));
  if (!pointed) add.brass(withTone(beam([0.09, y, 0.03 + open * 0.5], [0.09, y, -0.03 - open * 0.5], 8e-3, 8e-3), 0.1));
  add.brass(withTone(post(0.013, 0.03, pivot, y, 0, 8), lit2(0.25)));
}
function drawTool(name, rng, options = {}) {
  const lists = { steel: [], brass: [], wood: [], paint: [] };
  const add = {};
  for (const key of Object.keys(lists)) add[key] = (g) => lists[key].push(g);
  let shift = null;
  add.shift = (dx, dz) => shift = [dx, dz];
  const info = DRAW[name](add, rng, options);
  if (shift) for (const list of Object.values(lists)) for (const g of list) g.translate(shift[0], 0, shift[1]);
  return { lists, info };
}
function bounds(lists) {
  const b = new THREE42.Box3();
  for (const list of Object.values(lists)) for (const g of list) {
    g.computeBoundingBox();
    b.union(g.boundingBox);
  }
  return b;
}
function create74(given = {}) {
  const p = resolveParams(meta74.params, given);
  const rng = createRng(p.seed * 4111 + 59);
  const all = { steel: [], brass: [], wood: [], paint: [] };
  const merge = (lists, m) => {
    for (const [key, list] of Object.entries(lists)) for (const g of list) all[key].push(m ? g.applyMatrix4(m) : g);
  };
  const group = new THREE42.Group();
  group.name = meta74.name;
  let grip = new THREE42.Vector3(), tip = new THREE42.Vector3();
  if (p.tool === "kit") {
    const W4 = 0.92;
    const order = KIT.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [order[i], order[j]] = [order[j], order[i]];
    }
    const missing = /* @__PURE__ */ new Set();
    const nMissing = rng.int(0, 2);
    while (missing.size < nMissing) missing.add(rng.int(0, 11));
    const columns = [order.slice(0, 6), order.slice(6)].map((names) => {
      const drawn = names.map((name) => drawTool(name, rng, { stowed: true }));
      const extents = drawn.map((d) => bounds(d.lists));
      return { names, drawn, extents, total: extents.reduce((s, b) => s + (b.max.z - b.min.z), 0) };
    });
    const D2 = Math.max(0.6, Math.max(...columns.map((c) => c.total)) + 5 * 0.025 + 0.1);
    all.wood.push(withTone(buildBlock([W4, 0.01, D2], [0, 5e-3, 0]), (x, y, z, nx, ny) => ny > 0.5 ? -0.55 + (Math.abs(x) < 0.02 ? -0.15 : 0) : -0.8));
    all.wood.push(withTone(rodX(0.03, -W4 / 2, W4 / 2, 0.03, -D2 / 2 - 5e-3, 8), lit2(-0.45)));
    all.wood.push(withTone(beam([0.25, 0.012, D2 / 2 - 0.03], [0.5, 4e-3, D2 / 2 + 0.08 + rng.range(0, 0.06)], 0.022, 6e-3), lit2(-0.5)));
    const slots = [];
    columns.forEach(({ names, drawn, extents, total }, c) => {
      const gap = (D2 - 0.1 - total) / 5;
      let z = -D2 / 2 + 0.05;
      drawn.forEach((d, i) => {
        const b = extents[i];
        const index = c * 6 + i;
        const x0 = (c === 0 ? -W4 / 2 + 0.025 : 0.015) + (0.43 - (b.max.x - b.min.x)) / 2;
        const m = new THREE42.Matrix4().makeTranslation(x0 - b.min.x, 0.01, z - b.min.z);
        const zc = z + (b.max.z - b.min.z) / 2;
        const present = !missing.has(index);
        if (present) merge(d.lists, m);
        else for (const list of Object.values(d.lists)) for (const g of list) g.dispose();
        const gx = x0 + (d.info.grip - b.min.x);
        const top = present ? 0.01 + b.max.y + 3e-3 : 0.016;
        all.wood.push(withTone(buildBlock([0.03, 6e-3, b.max.z - b.min.z + 0.02], [gx, top, zc]), lit2(-0.62)));
        slots.push({ tool: names[i], present, position: new THREE42.Vector3(gx, 0.01, zc) });
        z += b.max.z - b.min.z + gap;
      });
    });
    group.userData.kit = { slots };
    grip.set(0, 0.02, 0);
    tip.set(0, 0.02, 0);
  } else {
    const upright = p.pose === "upright" && LONG.has(p.tool);
    const { lists, info } = drawTool(p.tool, rng, { upright });
    const m = new THREE42.Matrix4();
    const stand = new THREE42.Matrix4().makeBasis(new THREE42.Vector3(0, 1, 0), new THREE42.Vector3(0, 0, 1), new THREE42.Vector3(1, 0, 0));
    if (p.pose === "hand") {
      m.copy(stand).multiply(new THREE42.Matrix4().makeTranslation(-info.grip, -0.02, 0));
      grip.set(0, 0, 0);
      tip.set(0, info.tip - info.grip, 0);
    } else if (upright) {
      const lean = p.tool === "survey-staff" ? 0 : -0.14 - rng.range(0, 0.05);
      m.makeRotationX(lean).multiply(stand);
      grip.set(0, info.grip, 0).applyMatrix4(new THREE42.Matrix4().makeRotationX(lean));
      tip.set(0, info.tip, 0).applyMatrix4(new THREE42.Matrix4().makeRotationX(lean));
    } else {
      const yaw = rng.range(-0.45, 0.45);
      const center = info.length / 2 * (p.tool === "folding-rule" ? 0 : 1);
      m.makeRotationY(yaw).multiply(new THREE42.Matrix4().makeTranslation(-center, 0, 0));
      grip.set(info.grip, 0.02, 0).applyMatrix4(m);
      tip.set(info.tip, 0.02, 0).applyMatrix4(m);
    }
    merge(lists, m);
  }
  const wood = p.tool === "survey-staff" ? null : WOODS.oak;
  const materials = {
    steel: () => metalMaterial(METALS.iron, { id: 30, tone: true }),
    brass: () => metalMaterial(METALS.bronze, { id: 31, tone: true }),
    wood: () => createToonMaterial({ ramp: wood.ramp, ink: wood.ink, steps: [0.26, 0.48, 0.74], tone: true, crease: true, id: 20 }),
    paint: () => createToonMaterial({ ramp: PAINT.ramp, ink: PAINT.ink, steps: [0.25, 0.45, 0.7], tone: true, crease: true, id: 21 })
  };
  for (const key of ["wood", "paint", "brass", "steel"]) {
    if (all[key].length === 0) continue;
    const mesh = new THREE42.Mesh(mergeToned(all[key]), materials[key]());
    mesh.name = key;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.userData.grip = grip;
  group.userData.tip = tip;
  group.userData.asset = { id: meta74.id, params: p };
  return group;
}

// src/worlds/ancient-complex-studies.js
function buildStudy({ id, z, seed, state, colliders, counts, sources, cutObject: cutObject2 }) {
  const key = id === "key", w = key ? 8 : 7, d = key ? 8 : 6, h = key ? 4.5 : 4, x = 18.4 - w / 2;
  const group = new THREE43.Group(), kit = new InteriorKit(), decor = new THREE43.Group();
  group.add(kit.group, decor);
  const wall = { cut: { rule: "wall", height: -1 } };
  const half2 = Math.PI / 2;
  const east = new THREE43.Group();
  group.add(east);
  for (const s of [-1, 1]) {
    const panel = create6({ seed, width: d / 2 - 1, height: h, lining: key ? "stone" : "copper", glyphs: "dim" });
    panel.traverse((child) => {
      if (child.isMesh) child.castShadow = false;
    });
    panel.rotation.y = -half2;
    panel.position.set(18.7, 0, z + s * (d / 4 + 0.5));
    cutObject2(panel);
    east.add(panel);
  }
  const block = (u, v, a, b) => colliders.add(x + u, z + v, a, b);
  function place(asset, u, v, params66 = {}, yaw = 0, y = 0) {
    const obj = asset.create({ seed: seed + counts.furniture, ...params66 });
    if (![test_altar_exports, isolation_cage_exports, stone_table_exports, recording_console_exports].includes(asset))
      obj.traverse((child) => {
        if (child.isMesh) child.castShadow = false;
      });
    obj.position.set(x + u, y, z + v);
    obj.rotation.y = yaw;
    decor.add(obj);
    counts.furniture++;
    return obj;
  }
  function light(u, v, y, color, radius, strength) {
    sources.push({ position: new THREE43.Vector3(x + u, y, z + v), color, radius, strength, dust: 3, on: true });
  }
  kit.model("floor", glyph_floor_slab_exports, { seed, groove: "dark" }, { castShadow: false });
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < d / 2; j++) {
      kit.place("floor", x - 3 + i * 2, z - d / 2 + 1 + j * 2, 0, -0.2);
      counts.slabs++;
    }
  for (const width of /* @__PURE__ */ new Set([w / 2, d / 2])) {
    kit.model(
      "wall" + width,
      glyph_wall_exports,
      { seed, width, height: h, lining: key ? "stone" : "copper", glyphs: state === "asleep" ? "off" : "dim" },
      wall
    );
  }
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) kit.place("wall" + w / 2, x + t * w / 4, z + s * (d / 2 + 0.3), s === 1 ? Math.PI : 0);
    kit.place("wall" + d / 2, x - w / 2 - 0.3, z + s * d / 4, half2);
    block(0, s * (d / 2 + 0.3), w / 2, 0.3);
    block(w / 2 + 0.3, s * (d / 4 + 0.35), 0.3, d / 4 - 0.35);
  }
  block(-w / 2 - 0.3, 0, 0.3, d / 2);
  counts.walls += 6;
  const ceiling = new THREE43.Mesh(new THREE43.BoxGeometry(w, 0.15, d), stoneMaterial(STONES.blackBasalt));
  ceiling.position.set(x, h + 0.075, z);
  kit.model("lamp", filament_lamp_exports, { seed, height: h - 0.9, chain: 0.68, state: key ? "lit" : "dim" }, { castShadow: false });
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      kit.place("lamp", x + s * 2, z + t * 1.85);
      light(s * 2, t * 1.85, h - 1.1, "#ffb566", 4, key ? 0.65 : 0.28);
      counts.lamps++;
    }
  kit.model("tray", cable_tray_exports, { seed, mount: "floor" }, { castShadow: false });
  kit.model("wire", braided_cable_exports, { seed, layout: "floor", gauge: "study", length: 2 }, { castShadow: false });
  for (const s of [-1, 1])
    for (let i = 0; i < (key ? 3 : 2); i++) {
      const v = z - d / 2 + 1 + 2 * i;
      kit.place("tray", x + s * 2.7, v, half2);
      kit.place("wire", x + s * 2.7, v, half2, 0.064);
    }
  kit.build();
  place(recording_console_exports, 0, -d / 2 + 0.5);
  block(0, -d / 2 + 0.5, 0.74, 0.38);
  const board = place(chalk_board_exports, key ? -3.93 : 1.75, key ? 0 : -2.93, {}, key ? half2 : 0, 1.05);
  cutObject2(board);
  let update = () => {
  };
  if (key) {
    place(brass_floor_ring_exports, 0, 0);
    place(brass_floor_ring_exports, 0, 0, { model: "boundary", radius: 1.6 });
    place(bronze_railing_exports, 0, 0, { layout: "circle", radius: 1.6, opening: "open" }, half2);
    block(0, 0, 1.51, 1.51);
    const altar = place(test_altar_exports, 0, 0);
    place(sensor_crown_exports, 0, 0);
    place(key_disc_exports, 0, 0, { model: "study" }, 0, altar.userData.altar.discCenter.y - 0.02);
    const bell = place(glass_bell_exports, 0, 0, {}, 0, 1).userData.bell;
    light(0, 0, 1.3, "#60eaff", 2.1, 0.55);
    place(stone_table_exports, -3.25, 1.95, { kind: "observation" }, half2);
    block(-3.25, 1.95, 0.43, 0.84);
    place(torsion_balance_exports, -3.25, 1.95, {}, half2, 0.91);
    for (const s of [-1, 1]) {
      place(sensor_tripod_exports, s * 2.24, -2.16, { pitch: -10 }, -s * 0.8);
      block(s * 2.24, -2.16, 0.33, 0.33);
    }
    place(artisan_tools_exports, -3.6, -2, { tool: "survey-staff", pose: "upright" });
    let last = -1;
    update = (t) => {
      const frame = Math.floor(12 * t);
      if (frame !== last) {
        bell.setLift(THREE43.MathUtils.clamp(0.55 - 0.7 * Math.cos(frame / 16), 0, 1));
        last = frame;
      }
    };
  } else {
    place(isolation_cage_exports, 0, 0, { door: "open" }, half2);
    block(0, 0, 1.03, 1.03);
    const reader = place(lever_desk_exports, 0, 0.44, { model: "reader", cassette: "loaded" }, half2, 0.07);
    const cassette = place(master_cassette_exports, 0.057, 0.44, { model: "reader" }, half2, 1.075);
    cassette.rotateX(25 * Math.PI / 180);
    const screen = place(projection_screen_exports, -3.42, 0, {}, half2, 0.9);
    cutObject2(screen);
    const lamp = place(arc_projector_exports, 0.58, -0.34, { model: "lantern", pitch: 10 }, -half2, 0.07);
    lamp.userData.projector.aim(0.085, 0.15);
    lamp.children.at(-1).scale.z = 1.5;
    const folds = [];
    for (const side of [-1, 1])
      for (let i = 0; i < 5; i++) {
        folds.push(buildBlock([0.065, 2.7, 0.095], [18.26 + 0.04 * (i % 2), 1.4, z + side * (0.78 + 0.075 * i)]));
      }
    const curtain = new THREE43.Mesh(mergeToned(folds), metalMaterial(FABRICS.tarredLeather));
    curtain.rotation.y = -half2;
    curtain.geometry.translate(-18.26, 0, -z).rotateY(half2);
    curtain.position.set(18.26, 0, z);
    cutObject2(curtain);
    decor.add(curtain);
    light(-2.85, 0, 1.75, "#ffaf45", 3, 0.37);
    light(0, 0.44, 1.3, "#69e7ff", 1.9, 0.75);
    place(stone_table_exports, -1.91, -2.47, { kind: "transcription" });
    block(-1.91, -2.47, 0.72, 0.4);
    place(articulated_lamp_exports, -2.39, -2.5, {}, 0, 0.86);
    place(parts_shelf_exports, 2.63, -2.56, { model: "prints" });
    block(2.63, -2.56, 0.5, 0.21);
    let reading;
    update = () => {
      const on = reader.userData.desk.cassette;
      if (on !== reading) {
        reading = on;
        cassette.visible = on;
        lamp.userData.projector.setBeam(on ? "on" : "off");
        screen.userData.screen.setReading(on, sharedUniforms.uTime.value);
      }
    };
  }
  return {
    id,
    x,
    z,
    h,
    group,
    east,
    ceiling,
    update,
    stats: () => kit.stats(),
    dispose() {
      kit.dispose();
      disposeObject(east);
      disposeObject(decor);
      disposeObject(ceiling);
    }
  };
}

// src/worlds/ancient-complex.js
import * as THREE74 from "three";

// src/assets/buildings/structure/coffered-vault.js
var coffered_vault_exports = {};
__export(coffered_vault_exports, {
  create: () => create75,
  dispose: () => disposeObject,
  meta: () => meta75,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE44 from "three";
var SIZE2 = 2;
var HEIGHT = 0.6;
var DEPTH4 = 0.4;
var DISPLAYS = { inspect: "Retourn\xE9e (pour la regarder)", ceiling: "Au plafond" };
var HOOKS = { hook: "Avec crochet de lampe", none: "Sans crochet" };
var params40 = {
  seed: seedParam("Change les tons de chaque caisson, les plots manquants ou d\xE9cal\xE9s, les \xE9caillures des nervures."),
  display: choiceParam("Pose", DISPLAYS, "Au plafond (caissons vers le bas, origine sous les nervures) ou retourn\xE9e au sol, pour la regarder."),
  hook: choiceParam("Crochet", HOOKS, "Un crochet de bronze au croisement des nervures, o\xF9 pend une lampe \xE0 filament."),
  stone: stoneParam("Pierre de la vo\xFBte.", { only: ["smoked", "blackBasalt"] })
};
var meta75 = {
  id: "buildings/structure/coffered-vault",
  name: "Vo\xFBte \xE0 caissons",
  nameEn: "Coffered vault",
  category: "buildings",
  subcategory: "structure",
  description: "Module de plafond du Complexe de 2 \xD7 2 m : quatre caissons de 0,4 m \xE0 ressaut, un plot de bronze au fond de chacun, un crochet de lampe au croisement des nervures ; suie au fond des caissons. Au plafond ou retourn\xE9e pour la regarder. Fiche SAS-04.",
  tags: [
    "vo\xFBte",
    "plafond",
    "caissons",
    "nervures",
    "crochet",
    "bronze",
    "pierre fum\xE9e",
    "le complexe",
    "complexe",
    "ancien-tech",
    "modulaire",
    "grille de 2 m",
    "int\xE9rieur",
    "vault",
    "ceiling",
    "coffers",
    "coffered ceiling",
    "ribs",
    "lamp hook",
    "smoked stone",
    "ancient complex",
    "ancient-tech",
    "modular",
    "2 m grid",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-17",
  units: "1 unit\xE9 = 1 m\xE8tre ; au plafond : origine sous les nervures, au centre, le module monte de 0,6 m (le monde le pose \xE0 la hauteur du plafond) ; retourn\xE9e : origine au sol",
  footprint: { radius: 1.42, height: 0.78 },
  animated: [],
  params: params40,
  variants: variantsOf("display", params40.display)
};
function create75(given = {}) {
  const p = resolveParams(meta75.params, given);
  const stone = STONES[p.stone];
  const shape = createRng(p.seed * 7919 + 17);
  const half2 = (SIZE2 - PX) / 2;
  const rib = 0.1;
  const cell = (SIZE2 - PX - rib * 4) / 2;
  const sootIn = (y) => -0.28 * THREE44.MathUtils.smoothstep(y, 0.05, DEPTH4);
  const stoneParts = [];
  const add = (g, tone = 0) => stoneParts.push(withTone(g, (x, y) => tone + sootIn(y)));
  add(buildBlock([half2 * 2, HEIGHT - DEPTH4, half2 * 2], [0, DEPTH4 + (HEIGHT - DEPTH4) / 2, 0]));
  add(buildBlock([half2 * 2, DEPTH4, rib], [0, DEPTH4 / 2, -half2 + rib / 2]));
  add(buildBlock([half2 * 2, DEPTH4, rib], [0, DEPTH4 / 2, half2 - rib / 2]));
  add(buildBlock([rib, DEPTH4, half2 * 2 - rib * 2], [-half2 + rib / 2, DEPTH4 / 2, 0]));
  add(buildBlock([rib, DEPTH4, half2 * 2 - rib * 2], [half2 - rib / 2, DEPTH4 / 2, 0]));
  add(buildBlock([rib * 2, DEPTH4, half2 * 2 - rib * 2], [0, DEPTH4 / 2, 0]));
  add(buildBlock([cell, DEPTH4, rib * 2], [-(rib + cell / 2), DEPTH4 / 2, 0]));
  add(buildBlock([cell, DEPTH4, rib * 2], [rib + cell / 2, DEPTH4 / 2, 0]));
  const bronzeParts = [];
  const step = 0.07;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (rib + cell / 2), cz = sz * (rib + cell / 2);
      const tone = shape.range(-0.08, 0.06);
      const y0 = DEPTH4 * 0.55;
      const inner = cell - step * 2;
      add(buildBlock([cell, DEPTH4 - y0, step], [cx, (y0 + DEPTH4) / 2, cz - cell / 2 + step / 2]), tone);
      add(buildBlock([cell, DEPTH4 - y0, step], [cx, (y0 + DEPTH4) / 2, cz + cell / 2 - step / 2]), tone);
      add(buildBlock([step, DEPTH4 - y0, inner], [cx - cell / 2 + step / 2, (y0 + DEPTH4) / 2, cz]), tone);
      add(buildBlock([step, DEPTH4 - y0, inner], [cx + cell / 2 - step / 2, (y0 + DEPTH4) / 2, cz]), tone);
      if (shape.chance(0.85)) {
        const ox = shape.chance(0.2) ? shape.range(-0.06, 0.06) : 0;
        const boss = buildLathe([[0, DEPTH4 - 0.09], [0.05, DEPTH4 - 0.07], [0.08, DEPTH4 - 0.02], [0.08, DEPTH4], [0, DEPTH4]], { segments: 8, facets: true });
        boss.translate(cx + ox, 0, cz);
        bronzeParts.push(boss);
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const along = shape.range(-half2 + 0.15, half2 - 0.15);
    const onX = shape.chance(0.5);
    const x = onX ? along : shape.pick([-half2 + rib / 2, 0, half2 - rib / 2]);
    const z = onX ? shape.pick([-half2 + rib / 2, 0, half2 - rib / 2]) : along;
    stoneParts.push(withTone(buildBlock([PX * shape.int(1, 3), PX * 0.6, PX * shape.int(1, 2)], [x, -PX * 0.25, z]), 0.3));
  }
  if (p.hook === "hook") {
    bronzeParts.push(buildBlock([0.16, PX * 0.8, 0.16], [0, -PX * 0.4, 0]));
    bronzeParts.push(buildBlock([PX, 0.06, PX], [0, -0.03 - PX * 0.8, 0]));
    const loop = ring({ radius: 0.035, height: PX * 0.8, thickness: PX * 0.8, segments: 8 });
    loop.rotateX(Math.PI / 2);
    loop.translate(0, -0.12, 0);
    bronzeParts.push(loop);
  }
  const group = new THREE44.Group();
  group.name = meta75.name;
  const body = new THREE44.Group();
  group.add(body);
  const stoneMesh = new THREE44.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: shape.int(0, 96), id: 20, grain: 0.06 }));
  stoneMesh.name = "vault";
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  body.add(stoneMesh);
  const bronze = new THREE44.Mesh(mergeToned(bronzeParts), metalMaterial(METALS.patinatedBronze, { id: 21 }));
  bronze.name = "bronze";
  bronze.castShadow = true;
  body.add(bronze);
  if (p.display === "inspect") {
    body.rotation.x = Math.PI;
    body.position.y = HEIGHT;
  }
  group.userData.asset = { id: meta75.id, params: p };
  group.userData.hookPoint = new THREE44.Vector3(0, -0.15, 0);
  return group;
}

// src/assets/buildings/structure/iris-door.js
import * as THREE45 from "three";
var DEG = Math.PI / 180;
var CY = 1.4;
var R_OPEN = 1.4;
var R_RING = 1.9;
var R_BAND = 2.05;
var R_FRAME = 2.3;
var HALF = 2.25;
var TOP2 = 3.65;
var SILL = 0.2;
var WALL = 6;
var DEPTH5 = 0.6;
var BAND4 = { y0: 1, y1: 1.25 };
var BLADES = 12;
var RING = 12;
var LOCK0 = 13;
var FIXED5 = 255;
var OPEN_ANGLE = -54 * DEG;
var RING_TURN = 15 * DEG;
var LOCK_TRAVEL = 0.6;
var OPEN_TIME = 5.2;
var CLOSE_TIME = 3.2;
var STATES6 = { closed: "Ferm\xE9e", open: "Ouverte", cycle: "S'ouvre et se ferme en boucle" };
var WEAR = { patinated: "Patin\xE9e", heavy: "Tr\xE8s us\xE9e (suie, lames ternies)" };
var params41 = {
  seed: seedParam("Change les glyphes des lames et des voussoirs, l'ordre et le sens de la cascade, l'appareil du mur, les tons des lames et des pierres."),
  state: choiceParam("\xC9tat", STATES6, "Ferm\xE9e (glyphes \xE9teints, m\xE9daillon qui respire), ouverte (lames repli\xE9es en couronne), ou en boucle pour regarder la s\xE9quence. Pilotable : group.userData.door."),
  glow: glowParam("Couleur des glyphes et du m\xE9daillon.", { only: ["amber", "cyan"] }),
  wear: choiceParam("Usure", WEAR, "Patin\xE9e, ou tr\xE8s us\xE9e : plus de suie sur le mur et le cadre, lames plus ternies et in\xE9gales."),
  wall: choiceParam("Mur", { on: "Avec son pan de mur (6 m)", off: "Cadre seul" }, "La porte livr\xE9e avec son pan de mur de 6 m, ou le seul bloc du cadre (pour l'encastrer ailleurs)."),
  height: numberParam("Hauteur du mur", 5, 4, 8, "Hauteur du pan de mur autour de la porte.", { step: 0.5, unit: "m" }),
  stone: stoneParam("Pierre du mur et du cadre.", { only: ["blackBasalt", "smoked"] })
};
var meta76 = {
  id: "buildings/structure/iris-door",
  name: "Porte-Iris",
  nameEn: "Iris door",
  category: "buildings",
  subcategory: "structure",
  description: "L'entr\xE9e du Sas du Complexe : anneau de basalte \xE0 voussoirs grav\xE9s encastr\xE9 dans un pan de mur de 6 m, anneau de bronze cr\xE9nel\xE9 qui tourne, douze lames de bronze en moulinet qui s'\xE9cartent en cascade pendant que leurs glyphes s'allument, m\xE9daillon de laiton \xE0 couronne de points qui respire, quatre verrous. Ferm\xE9e, ouverte, ou pilot\xE9e par le sc\xE9nario.",
  tags: [
    "porte-iris",
    "iris",
    "porte",
    "diaphragme",
    "lames",
    "anneau rotatif",
    "verrous",
    "m\xE9daillon",
    "voussoirs",
    "glyphes",
    "le complexe",
    "complexe",
    "ancien-tech",
    "entr\xE9e",
    "h\xE9ros",
    "anim\xE9",
    "pilotable",
    "int\xE9rieur",
    "iris door",
    "aperture",
    "doorway",
    "blades",
    "rotating ring",
    "bolts",
    "medallion",
    "arch stones",
    "glyph marks",
    "ancient complex",
    "ancient-tech",
    "entrance",
    "hero asset",
    "animated",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre de l'ouverture ; le mur suit l'axe x (6 m), face avant en +z ; centre de l'iris \xE0 1,40 m, seuil \xE0 0,20 m, bas de l'anneau sous le sol",
  footprint: { radius: 3.05, height: 5 },
  animated: ["door", "glow"],
  params: params41,
  variants: variantsOf("state", params41.state)
};
var polar = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
var clamp012 = (t) => Math.min(1, Math.max(0, t));
var ease = (t) => t * t * (3 - 2 * t);
function create76(given = {}) {
  const p = resolveParams(meta76.params, given);
  const stone = STONES[p.stone];
  const rng = createRng(p.seed * 7919 + 23);
  const masonryRng = createRng(p.seed * 104729 + 41);
  const glyphRng = createRng(p.seed * 15485863 + 11);
  const heavy = p.wear === "heavy";
  const H2 = Math.max(p.height, TOP2 + 0.35);
  const front = DEPTH5 / 2;
  const sootAt = soot(H2 * 0.45, H2, heavy ? -0.38 : -0.24);
  const stoneParts = [];
  const metal = [];
  const glow2 = [];
  const glowGroups = [];
  let glowCount = 0;
  const addGlow = (g, part, kind, index) => {
    const count = g.attributes.position.count;
    glow2.push([withShade(g, 0, 4), part]);
    glowGroups.push({ start: glowCount, count, kind, index });
    glowCount += count;
  };
  let bandFace = front - PX;
  if (p.wall === "on") {
    const masonry = buildMasonry(masonryRng, {
      width: WALL,
      height: H2,
      depth: DEPTH5,
      band: BAND4,
      soot: heavy ? -0.36 : -0.24,
      holes: [{ x0: -HALF, x1: HALF, y0: 0, y1: TOP2 }]
    });
    stoneParts.push(...masonry.parts);
    bandFace = masonry.bandFace;
  }
  const shape = new THREE45.Shape();
  shape.moveTo(-HALF, 0);
  shape.lineTo(HALF, 0);
  shape.lineTo(HALF, TOP2);
  shape.lineTo(-HALF, TOP2);
  shape.lineTo(-HALF, 0);
  const hole = new THREE45.Path();
  const a0 = Math.asin((SILL - CY) / R_RING);
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (Math.PI - 2 * a0) * i / steps;
    const [x, y] = polar(R_RING, a);
    if (i === 0) hole.moveTo(x, y + CY);
    else hole.lineTo(x, y + CY);
  }
  hole.closePath();
  shape.holes.push(hole);
  const frame = plain(new THREE45.ExtrudeGeometry(shape, { depth: DEPTH5, bevelEnabled: false, curveSegments: 1 }));
  frame.translate(0, 0, -DEPTH5 / 2);
  stoneParts.push(withTone(frame, (x, y) => 0.02 + sootAt(x, y)));
  const chord = Math.sqrt(R_RING * R_RING - (CY - SILL) ** 2);
  stoneParts.push(withTone(buildBlock([chord * 2 + 0.06, SILL + 0.01, DEPTH5 + PX * 2], [0, (SILL + 0.01) / 2, 0]), (x, y, z, nx, ny) => ny > 0.9 ? 0.16 - 0.1 * Math.min(1, Math.abs(x) / chord) : 0.04));
  const VOUSSOIRS = 16;
  for (let i = 0; i < VOUSSOIRS; i++) {
    const span = Math.PI * 2 / VOUSSOIRS;
    const mid = Math.PI / 2 + i * span;
    if (CY + Math.sin(mid) * (R_BAND + R_FRAME) / 2 < -0.1) continue;
    const gap = PX / R_FRAME;
    const g = arcBlock({ r0: R_BAND, r1: R_FRAME, a0: mid - span / 2 + gap / 2, a1: mid + span / 2 - gap / 2, z0: front - 0.02, z1: front + 0.06, segments: 2 });
    g.translate(0, CY, 0);
    const tone = 0.3 + rng.range(-0.1, 0.06);
    stoneParts.push(withTone(g, (x, y) => tone + sootAt(x, y) * 0.6));
    if (CY + Math.sin(mid) * R_FRAME < 0.35) continue;
    const strip = glyphStrip(glyphRng, { length: 0.42, rows: 2 });
    strip.translate(0, -PX, 0);
    strip.rotateZ(mid - Math.PI / 2);
    const [gx, gy] = polar((R_BAND + R_FRAME) / 2, mid);
    strip.translate(gx, gy + CY, front + 0.06);
    const order = Math.min(i, VOUSSOIRS - i);
    addGlow(strip, FIXED5, "frame", order / (VOUSSOIRS / 2));
  }
  if (p.wall === "on") {
    for (const s of [-1, 1]) {
      const strip = glyphStrip(glyphRng, { length: WALL / 2 - HALF - 0.16, rows: 2 });
      strip.translate(s * (WALL / 2 + HALF) / 2, 1.1 - PX, bandFace);
      addGlow(strip, FIXED5, "band", 0);
    }
  }
  const band = arcBlock({ r0: R_RING, r1: R_BAND, a0: 0, a1: Math.PI * 2, z0: front - 0.04, z1: front + 0.03, segments: 40 });
  band.translate(0, CY, 0);
  metal.push([withTone(band, 0.2), FIXED5]);
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2 + Math.PI / 24;
    const [x, y] = polar((R_RING + R_BAND) / 2, a);
    if (y + CY < 0.05) continue;
    metal.push([withTone(buildBlock([PX, PX, PX], [x, y + CY, front + 0.03 + PX / 2]), 0.3), FIXED5]);
  }
  const SEG = 24;
  for (const [z0, z1] of [[0.09, 0.22], [-0.22, -0.09]]) {
    const isFront = z0 > 0;
    for (let i = 0; i < SEG; i++) {
      const a = i / SEG * Math.PI * 2;
      const g = arcBlock({ r0: R_OPEN, r1: R_RING, a0: a, a1: a + Math.PI * 2 / SEG, z0, z1, segments: 1 });
      const tone = (i % 2 ? -0.12 : -0.24) + rng.range(-0.03, 0.03) - (heavy ? 0.06 : 0);
      withTone(g, (x, y, z, nx, ny) => nx * x + ny * y < -0.8 * Math.hypot(x, y) ? -0.75 : tone);
      g.translate(0, CY, 0);
      metal.push([g, RING]);
      const ta = a + Math.PI * 2 / SEG / 4;
      const tooth = arcBlock({ r0: R_OPEN - PX, r1: R_OPEN + 0.01, a0: ta, a1: ta + Math.PI * 2 / SEG / 2, z0: z0 + 0.01, z1: z1 - 0.01, segments: 1 });
      tooth.translate(0, CY, 0);
      metal.push([withTone(tooth, 0.14), RING]);
      if (isFront) {
        const [x, y] = polar(R_RING - 0.1, a + Math.PI / SEG);
        metal.push([withTone(buildBlock([PX, PX, PX * 0.6], [x, y + CY, z1 + PX * 0.3]), 0.32), RING]);
      }
    }
  }
  const locks = [];
  for (let m = 0; m < 4; m++) {
    const a = Math.PI / 2 - m * Math.PI / 2;
    const dir = new THREE45.Vector3(Math.cos(a), Math.sin(a), 0);
    const z = 0.25;
    const from = new THREE45.Vector3(0, CY, z).addScaledVector(dir, R_OPEN - 0.18);
    const to = new THREE45.Vector3(0, CY, z).addScaledVector(dir, R_RING + 0.1);
    metal.push([withTone(beam(from, to, 0.1, 0.06, 0, new THREE45.Vector3(0, 0, 1)), 0.1), LOCK0 + m]);
    const head = new THREE45.Vector3(0, CY, z + 0.01).addScaledVector(dir, R_OPEN - 0.14);
    metal.push([withTone(buildBlock([0.14, 0.14, 0.08], [head.x, head.y, head.z]), 0.22), LOCK0 + m]);
    const box3 = new THREE45.Vector3(0, CY, front + 0.05).addScaledVector(dir, (R_RING + R_BAND) / 2);
    metal.push([withTone(beam(box3.clone().addScaledVector(dir, -0.09), box3.clone().addScaledVector(dir, 0.09), 0.2, 0.06, 0, new THREE45.Vector3(0, 0, 1)), 0), FIXED5]);
    locks.push(dir);
  }
  const bladeOutline = [polar(1.62, -18 * DEG), polar(1.62, 0), polar(1.62, 18 * DEG), polar(0.14, 100 * DEG), polar(0.1, 40 * DEG)];
  const trailA = new THREE45.Vector2(...bladeOutline[0]);
  const trailB = new THREE45.Vector2(...bladeOutline[4]);
  const trailDir = trailB.clone().sub(trailA).normalize();
  const bladeFront = (x, y) => {
    const d = (x - trailA.x) * -trailDir.y + (y - trailA.y) * trailDir.x;
    return 0.03 + 0.045 * clamp012(Math.abs(d) / 0.95);
  };
  const pivots = [];
  const bladeTone = Array.from({ length: BLADES }, (_, k) => (k % 2 ? 0.05 : -0.04) + rng.range(-0.05, 0.05) - (heavy ? rng.range(0, 0.12) : 0));
  for (let k = 0; k < BLADES; k++) {
    const ak = Math.PI / 2 + k * Math.PI * 2 / BLADES;
    const place = (g) => {
      g.rotateZ(ak);
      g.translate(0, CY, 0);
      return g;
    };
    const back = k % 2 ? -0.045 : -0.035;
    const plate2 = slantPlate(bladeOutline, back, bladeFront);
    const tone = bladeTone[k];
    withTone(plate2, (x, y, z, nx, ny, nz) => tone + (nz > 0.5 ? 0.14 * (1 - Math.min(1, Math.hypot(x, y) / 1.5)) : -0.1));
    metal.push([place(plate2), k]);
    const la = new THREE45.Vector2(...polar(1.5, 18 * DEG));
    const lb = new THREE45.Vector2(...polar(0.32, 92 * DEG));
    const inset = new THREE45.Vector2(...polar(PX * 0.5, 18 * DEG - Math.PI / 2));
    const a3 = new THREE45.Vector3(la.x + inset.x, la.y + inset.y, 0);
    const b3 = new THREE45.Vector3(lb.x + inset.x, lb.y + inset.y, 0);
    a3.z = bladeFront(a3.x, a3.y) + 4e-3;
    b3.z = bladeFront(b3.x, b3.y) + 4e-3;
    metal.push([place(withTone(beam(a3, b3, PX, 0.012, 0, new THREE45.Vector3(0, 0, 1)), tone + 0.32)), k]);
    const runs = straightGlyphRuns(glyphRng, 3, 3);
    const cells = [];
    const gc = new THREE45.Vector2(...polar(1.05, 10 * DEG));
    const radial = gc.clone().normalize();
    const tangent = new THREE45.Vector2(-radial.y, radial.x);
    for (const [c, r, n] of runs) {
      const u = (c + n / 2 - 1.5) * PX, v = (1.5 - r - 0.5) * PX;
      const x = gc.x + tangent.x * u + radial.x * v, y = gc.y + tangent.y * u + radial.y * v;
      const cell = buildBlock([n * PX, PX, 0.016], [0, 0, 0]);
      cell.rotateZ(Math.atan2(tangent.y, tangent.x));
      cell.translate(x, y, bladeFront(x, y) + 6e-3);
      cells.push(cell);
    }
    if (cells.length) addGlow(place(mergeToned(cells)), k, "blade", k);
    const sa = 60 * DEG;
    const sector = slantPlate([[0, 0], polar(0.32, sa - 15 * DEG), polar(0.32, sa), polar(0.32, sa + 15 * DEG)], 0.08, () => 0.125);
    metal.push([place(withTone(sector, (x, y, z, nx, ny, nz) => nz > 0.5 ? 0.34 : 0.1)), k]);
    if (k === 0) {
      const needle = beam(new THREE45.Vector3(...polar(0.07, sa), 0.13), new THREE45.Vector3(...polar(0.28, sa), 0.13), PX * 0.8, 0.012, 0, new THREE45.Vector3(0, 0, 1));
      metal.push([place(withTone(needle, -0.85)), k]);
      addGlow(place(buildBlock([PX * 1.6, PX * 1.6, 0.03], [0, 0, 0.135])), k, "crown", k);
    }
    const [dx, dy] = polar(0.42, sa);
    addGlow(place(buildBlock([PX * 1.2, PX * 1.2, 0.02], [dx, dy, bladeFront(dx, dy) + 0.01])), k, "crown", k);
    pivots.push(new THREE45.Vector3(...polar(1.6, ak - 18 * DEG), 0).add(new THREE45.Vector3(0, CY, 0)));
  }
  const group = new THREE45.Group();
  group.name = meta76.name;
  const stoneMesh = new THREE45.Mesh(mergeToned(stoneParts), stoneMaterial(stone, { seed: rng.int(0, 96), id: 20, grain: 0.06 }));
  stoneMesh.name = "stone";
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  group.add(stoneMesh);
  const metalMerged = mergeParts(metal);
  const metalMesh = new THREE45.Mesh(metalMerged.geometry, metalMaterial(METALS.patinatedBronze, { id: 21, tone: true }));
  metalMesh.name = "bronze";
  metalMesh.castShadow = true;
  metalMesh.receiveShadow = true;
  group.add(metalMesh);
  const glowMerged = mergeParts(glow2);
  const glowMesh = new THREE45.Mesh(glowMerged.geometry, glowMixMaterial(glowLevels(p.glow), { id: 22 }));
  glowMesh.name = "glow";
  group.add(glowMesh);
  const metalRig = createRigidParts(metalMerged.geometry, metalMerged.partOf, LOCK0 + 4);
  const glowRig = createRigidParts(glowMerged.geometry, glowMerged.partOf, LOCK0 + 4);
  const shade = glowMerged.geometry.attributes.aShade;
  const firstBlade = rng.int(0, BLADES - 1);
  const sense = rng.chance(0.5) ? 1 : -1;
  const bladeStart = Array.from({ length: BLADES }, (_, k) => 0.24 + ((k - firstBlade) * sense + BLADES) % BLADES * 0.042);
  const BLADE_SPAN = 0.3;
  const center = new THREE45.Vector3(0, CY, 0);
  const tmp = new THREE45.Matrix4();
  const aroundZ = (m, pivot, angle) => {
    m.makeTranslation(pivot.x, pivot.y, 0);
    m.multiply(tmp.makeRotationZ(angle));
    m.multiply(tmp.makeTranslation(-pivot.x, -pivot.y, 0));
  };
  let shownPose = -1;
  const pose = (s) => {
    if (Math.abs(s - shownPose) < 1e-4) return;
    shownPose = s;
    const lockT = ease(clamp012(s / 0.11));
    const ringT = ease(clamp012((s - 0.11) / 0.12));
    for (const rig of [metalRig, glowRig]) {
      for (let k = 0; k < BLADES; k++) aroundZ(rig.matrices[k], pivots[k], OPEN_ANGLE * ease(clamp012((s - bladeStart[k]) / BLADE_SPAN)));
      aroundZ(rig.matrices[RING], center, -RING_TURN * ringT);
      locks.forEach((dir, m) => rig.matrices[LOCK0 + m].makeTranslation(dir.x * LOCK_TRAVEL * lockT, dir.y * LOCK_TRAVEL * lockT, 0));
      rig.apply();
    }
  };
  const levels = glowGroups.map(() => -1);
  const light = (s, time) => {
    const breath = Math.sin(time * Math.PI * 2 / 3.2) > 0.2 ? 2 : 1;
    let changed = false;
    glowGroups.forEach((g, i) => {
      let level;
      if (g.kind === "band") level = s > 0.5 ? 2 : 1;
      else if (g.kind === "frame") level = s > 0.01 + 0.2 * g.index ? 2 : 0;
      else if (g.kind === "blade") level = s > bladeStart[g.index] ? s >= 1 ? 2 : 3 : 0;
      else level = s <= 0 ? breath : s < 0.24 ? 3 : 2;
      if (heavy && g.kind === "frame" && g.index > 0.85) level = Math.min(level, 1);
      if (level === levels[i]) return;
      levels[i] = level;
      shade.array.fill((level + 0.5) / 4, g.start, g.start + g.count);
      changed = true;
    });
    if (changed) shade.needsUpdate = true;
  };
  let tween = null;
  let cycling = p.state === "cycle";
  const door = {
    opening: { width: 2 * Math.sqrt(R_OPEN * R_OPEN - (CY - SILL) ** 2), height: CY + R_OPEN, x0: -R_OPEN, x1: R_OPEN, sill: SILL, radius: R_OPEN, center: CY },
    openness: p.state === "open" ? 1 : 0,
    get blocking() {
      return this.openness < 0.9;
    },
    open() {
      tween = { from: door.openness, to: 1, start: sharedUniforms.uTime.value };
    },
    close() {
      tween = { from: door.openness, to: 0, start: sharedUniforms.uTime.value };
    },
    setOpen(t) {
      tween = null;
      cycling = false;
      door.openness = clamp012(t);
      pose(door.openness);
      light(door.openness, sharedUniforms.uTime.value);
    }
  };
  pose(door.openness);
  light(door.openness, 0);
  const baseUpdate = group.updateMatrixWorld.bind(group);
  let lastTime = -1;
  group.updateMatrixWorld = (force) => {
    const time = sharedUniforms.uTime.value;
    if (time !== lastTime) {
      lastTime = time;
      if (tween) {
        cycling = false;
        const duration = (tween.to > tween.from ? OPEN_TIME : CLOSE_TIME) * Math.abs(tween.to - tween.from) || 1;
        const k = Math.min(1, (time - tween.start) / duration);
        door.openness = tween.from + (tween.to - tween.from) * k;
        if (k >= 1) tween = null;
      } else if (cycling) {
        const u = time % 15;
        door.openness = u < 3 ? 0 : u < 8.2 ? (u - 3) / OPEN_TIME : u < 11.8 ? 1 : 1 - (u - 11.8) / CLOSE_TIME;
      }
      pose(door.openness);
      light(door.openness, time);
    }
    baseUpdate(force);
  };
  group.userData.door = door;
  group.userData.asset = { id: meta76.id, params: p };
  return group;
}

// src/assets/buildings/structure/vent-grate.js
var vent_grate_exports = {};
__export(vent_grate_exports, {
  create: () => create77,
  dispose: () => disposeObject,
  meta: () => meta77,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE46 from "three";
var MODELS14 = { wall: "Grille murale (0,8 m)", floor: "Caillebotis droit (2 \xD7 2 m)", "floor-curved": "Caillebotis courbe (anneau)" };
var LIGHTS = { on: "Allum\xE9e", standby: "En veille", off: "\xC9teinte" };
var LEVELS7 = { on: 2, standby: 1, off: 0 };
var params42 = {
  seed: seedParam("Change la patine barreau par barreau, les barreaux tordus ou noircis, le plot manquant."),
  model: choiceParam("Mod\xE8le", MODELS14, "Grille d'a\xE9ration murale du Sas, ou caillebotis de sol du C\u0153ur (droit ou courbe)."),
  light: choiceParam("Lueur derri\xE8re", LIGHTS, "La lueur vue au travers : allum\xE9e, en veille ou \xE9teinte (fond sombre)."),
  glow: glowParam("Couleur de la lueur : ambre (machines, Sas) ou cyan (fosse d'\xE9nergie du C\u0153ur).", { only: ["amber", "cyan"] }),
  height: numberParam("Hauteur", 0.6, 0.2, 3, "Grille murale : hauteur de son centre.", { step: 0.05, unit: "m" }),
  radius: numberParam("Rayon", 4, 2, 10, "Caillebotis courbe : rayon int\xE9rieur de l'anneau (le module couvre 2 m de large et environ 2 m d'arc).", { step: 0.25, unit: "m" })
};
var meta77 = {
  id: "buildings/structure/vent-grate",
  name: "Grille et caillebotis",
  nameEn: "Vent grate and floor grating",
  category: "buildings",
  subcategory: "structure",
  description: "Grilles de bronze du Complexe, perc\xE9es pour de vrai : grille d'a\xE9ration murale \xE0 damier d'un pixel et lueur ambre derri\xE8re (Sas), ou caillebotis de sol de 2 \xD7 2 m \xE0 quadrillage, droit ou courbe pour l'anneau autour de la fosse du C\u0153ur, praticable. Lueur ambre ou cyan, allum\xE9e, en veille ou \xE9teinte. Fiches SAS-12, COE-12.",
  tags: [
    "grille",
    "a\xE9ration",
    "ventilation",
    "caillebotis",
    "damier",
    "quadrillage",
    "bronze",
    "lueur",
    "anneau",
    "le complexe",
    "complexe",
    "ancien-tech",
    "modulaire",
    "praticable",
    "int\xE9rieur",
    "vent grate",
    "air vent",
    "floor grating",
    "checkerboard",
    "grid",
    "glow",
    "curved ring",
    "ancient complex",
    "ancient-tech",
    "modular",
    "walkable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; murale : origine au sol au pied du mur (mur en z = 0, la grille regarde +z), centre \xE0 `height` ; caillebotis : origine au sol, au centre, dessus \xE0 0,06 m ; courbe : l'anneau a son centre en z = +radius + 1 (c\xF4t\xE9 +z)",
  footprint: { radius: 1.45, height: 1.1 },
  animated: [],
  params: params42,
  variants: variantsOf("model", params42.model)
};
function create77(given = {}) {
  const p = resolveParams(meta77.params, given);
  const rng = createRng(p.seed * 7919 + 67);
  const bronze = [];
  const glowParts = [];
  const patina = () => rng.range(-0.12, 0.08);
  if (p.model === "wall") {
    const S = 0.8, T2 = 0.1, h = p.height;
    const zFront = T2;
    const f = PX * 2;
    bronze.push(withTone(buildBlock([S, f, T2], [0, h + S / 2 - f / 2, T2 / 2]), 0.1));
    bronze.push(withTone(buildBlock([S, f, T2], [0, h - S / 2 + f / 2, T2 / 2]), -0.05));
    for (const s of [-1, 1]) bronze.push(withTone(buildBlock([f, S - 2 * f, T2], [s * (S / 2 - f / 2), h, T2 / 2]), 0));
    bronze.push(withTone(buildBlock([S - 2 * f, S - 2 * f, 0.01], [0, h, 5e-3]), -0.8));
    const inner = S - 2 * f;
    const n = Math.floor(inner / PX);
    const cell = inner / n;
    const bent = rng.int(0, n - 1);
    const broken = new Set(Array.from({ length: rng.int(0, 3) }, () => `${rng.int(1, n - 2)},${rng.int(1, n - 2)}`));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if ((i + j) % 2 || broken.has(`${i},${j}`)) continue;
        const x = -inner / 2 + (i + 0.5) * cell, y = h - inner / 2 + (j + 0.5) * cell;
        const dent = j === bent && i > n * 0.3 && i < n * 0.7 ? 0.012 : 0;
        bronze.push(withTone(buildBlock([cell * 1.02, cell * 1.02, 0.02], [x, y, zFront - 0.02 - dent]), j / n * 0.12 - 0.08 - (dent ? 0.2 : 0)));
      }
    }
    const missing = rng.chance(0.35) ? rng.int(0, 3) : -1;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], k) => {
      const pos = [sx * (S / 2 - f / 2), h + sy * (S / 2 - f / 2), zFront];
      if (k === missing) bronze.push(withTone(buildBlock([PX * 0.8, PX * 0.8, 4e-3], [pos[0], pos[1], zFront + 2e-3]), -0.9));
      else bronze.push(withTone(orient(plain(new THREE46.CylinderGeometry(PX * 0.7, PX * 0.8, 0.03, 6)), [pos[0], pos[1], zFront + 0.015], [0, 0, 1]), 0.35));
    });
    glowParts.push(buildBlock([inner, inner, 5e-3], [0, h, 0.03]));
  } else if (p.model === "floor") {
    const S = 2 - PX, T2 = 0.06;
    const f = PX * 1.5;
    for (const s of [-1, 1]) {
      bronze.push(withTone(buildBlock([S, T2, f], [0, T2 / 2, s * (S / 2 - f / 2)]), 0.05));
      bronze.push(withTone(buildBlock([f, T2, S - 2 * f], [s * (S / 2 - f / 2), T2 / 2, 0]), 0));
    }
    const step = PX * 2;
    const n = Math.round((S - 2 * f) / step);
    const pitch = (S - 2 * f) / n;
    for (let i = 1; i < n; i++) {
      const x = -S / 2 + f + i * pitch;
      const dark2 = rng.chance(0.12) ? -0.3 : 0;
      bronze.push(withTone(buildBlock([PX * 0.5, T2 - 5e-3, S - 2 * f], [x + rng.range(-6e-3, 6e-3), (T2 - 5e-3) / 2, 0]), patina() + dark2));
    }
    const gone = rng.int(1, n - 1);
    const goneToo = rng.chance(0.5) ? gone : -1;
    for (let j = 1; j < n; j++) {
      if (j === goneToo) continue;
      const z = -S / 2 + f + j * pitch;
      bronze.push(withTone(buildBlock([S - 2 * f, T2 * 0.5, PX * 0.5], [0, T2 - T2 * 0.25, z]), patina() - 0.1));
    }
    glowParts.push(buildBlock([S - 2 * f, 4e-3, S - 2 * f], [0, 2e-3, 0]));
  } else {
    const R0 = p.radius, R1 = p.radius + 2 - PX, T2 = 0.06;
    const Rm = (R0 + R1) / 2;
    const span = 2 / Rm;
    const cz = Rm;
    const point = (r, a, y) => new THREE46.Vector3(Math.sin(a) * r, y, cz - Math.cos(a) * r);
    const arc = (r, y, w, h, tone, segments) => {
      for (let k = 0; k < segments; k++) {
        const a0 = -span / 2 + k / segments * span, a1 = -span / 2 + (k + 1) / segments * span;
        bronze.push(withTone(beam(point(r, a0, y), point(r, a1, y), w, h), tone));
      }
    };
    const f = PX * 1.5;
    arc(R0 + f / 2, T2 / 2, f, T2, 0.05, 8);
    arc(R1 - f / 2, T2 / 2, f, T2, 0.05, 8);
    for (const s of [-1, 1]) bronze.push(withTone(beam(point(R0, s * span / 2, T2 / 2), point(R1, s * span / 2, T2 / 2), f, T2), 0));
    const radials = Math.round(Rm * span / (PX * 2));
    for (let i = 1; i < radials; i++) {
      const a = -span / 2 + i / radials * span;
      bronze.push(withTone(beam(point(R0 + f, a, (T2 - 5e-3) / 2), point(R1 - f, a, (T2 - 5e-3) / 2), PX * 0.5, T2 - 5e-3), patina() + (rng.chance(0.12) ? -0.3 : 0)));
    }
    const rings = Math.round((R1 - R0 - 2 * f) / (PX * 2));
    const gone = rng.chance(0.5) ? rng.int(1, rings - 1) : -1;
    for (let j = 1; j < rings; j++) if (j !== gone) arc(R0 + f + j / rings * (R1 - R0 - 2 * f), T2 - T2 * 0.25, PX * 0.5, T2 * 0.5, patina() - 0.1, 6);
    const shape = [];
    const segs = 10;
    for (let k = 0; k <= segs; k++) shape.push(point(R0 + f, -span / 2 + k / segs * span, 0));
    for (let k = segs; k >= 0; k--) shape.push(point(R1 - f, -span / 2 + k / segs * span, 0));
    const positions = [], normals = [], index = [];
    for (const v of shape) positions.push(v.x, 2e-3, v.z), normals.push(0, 1, 0);
    const m = segs + 1;
    for (let k = 0; k < segs; k++) {
      const a = k, b = k + 1, c = 2 * m - 1 - (k + 1), d = 2 * m - 1 - k;
      index.push(a, b, c, a, c, d);
    }
    const g = new THREE46.BufferGeometry();
    g.setAttribute("position", new THREE46.Float32BufferAttribute(positions, 3));
    g.setAttribute("normal", new THREE46.Float32BufferAttribute(normals, 3));
    g.setIndex(index);
    glowParts.push(g);
  }
  const group = new THREE46.Group();
  group.name = meta77.name;
  const metal = new THREE46.Mesh(mergeToned(bronze), metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  metal.name = "grate";
  metal.castShadow = true;
  metal.receiveShadow = true;
  group.add(metal);
  const level = LEVELS7[p.light];
  const glow2 = new THREE46.Mesh(mergeToned(glowParts), glowMaterial(p.glow, { level, id: 40 }));
  glow2.name = "glow";
  if (level === 0) glow2.visible = p.model === "wall";
  group.add(glow2);
  if (p.model !== "wall") group.userData.walkable = { top: 0.06 };
  group.userData.asset = { id: meta77.id, params: p };
  return group;
}

// src/assets/furniture/storage/equipment-locker.js
var equipment_locker_exports = {};
__export(equipment_locker_exports, {
  create: () => create78,
  dispose: () => disposeObject,
  meta: () => meta78,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE47 from "three";
var MODELS15 = { locker: "Casier (6 compartiments)", "fuse-box": "Armoire \xE0 fusibles (24 fusibles)" };
var DOORS2 = { closed: "Ferm\xE9es", ajar: "Une entrouverte", open: "Toutes ouvertes" };
var SWITCHES = { on: "Sous tension", off: "Coup\xE9e" };
var SIZES5 = { locker: [1.8, 2.2, 0.4], "fuse-box": [0.8, 1.8, 0.3] };
var OILCLOTH = { ramp: ["#2a2117", "#4f3f2a", "#77623f", "#a08756"], ink: "#140f0a" };
var PORCELAIN = { ramp: ["#4f4a44", "#8a8274", "#c4baa6", "#ebe2cf"], ink: "#24201b" };
var params43 = {
  seed: seedParam("Change le mat\xE9riel rang\xE9 et les cases vides, les aiguilles, la patine, la porte entrouverte, les fusibles grill\xE9s."),
  model: choiceParam("Mod\xE8le", MODELS15, "Casier d'\xE9quipement du Sas, ou armoire \xE0 fusibles de la salle du C\u0153ur."),
  doors: choiceParam("Portes", DOORS2, "Ferm\xE9es (par d\xE9faut), une entrouverte choisie par la graine, ou toutes ouvertes. Pilotable : group.userData.locker."),
  power: choiceParam("Levier de coupure", SWITCHES, "Armoire \xE0 fusibles : levier lev\xE9 (sous tension) ou abaiss\xE9 (coup\xE9e).")
};
var meta78 = {
  id: "furniture/storage/equipment-locker",
  name: "Casier d'\xE9quipement",
  nameEn: "Equipment locker",
  category: "furniture",
  subcategory: "storage",
  description: "Casier mural du Complexe : caisson de bronze \xE0 portes grillag\xE9es de laiton, cadran et molette sur chaque porte, mat\xE9riel devin\xE9 derri\xE8re la grille. Casier du Sas (6 compartiments) ou armoire \xE0 fusibles du C\u0153ur (24 fusibles de porcelaine, levier de coupure). Portes ferm\xE9es par d\xE9faut, ouvertes une \xE0 une par le sc\xE9nario. Fiches SAS-07, COE-10.",
  tags: [
    "casier",
    "armoire",
    "vestiaire",
    "fusibles",
    "grillage",
    "laiton",
    "bronze",
    "cadran",
    "levier",
    "porcelaine",
    "le complexe",
    "complexe",
    "ancien-tech",
    "rangement",
    "pilotable",
    "int\xE9rieur",
    "locker",
    "cabinet",
    "fuse box",
    "mesh door",
    "brass",
    "gauge",
    "switch lever",
    "porcelain fuses",
    "ancient complex",
    "ancient-tech",
    "storage",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au milieu du dos (le mur est en z = 0, les portes regardent +z)",
  footprint: { radius: 1.45, height: 2.2 },
  animated: ["locker"],
  params: params43,
  variants: variantsOf("model", params43.model)
};
function create78(given = {}) {
  const p = resolveParams(meta78.params, given);
  const fuse = p.model === "fuse-box";
  const rng = createRng(p.seed * 7919 + 43);
  const [W4, H2, D2] = SIZES5[p.model];
  const bronzeParts = [];
  const contentParts = [];
  const t = 0.04;
  const plinth = fuse ? 0.25 : 0.12;
  const box3 = (size, pos, tone = 0) => bronzeParts.push(withTone(buildBlock(size, pos), tone));
  box3([W4, H2 - plinth, t], [0, plinth + (H2 - plinth) / 2, t / 2], -0.55);
  for (const s of [-1, 1]) box3([t, H2 - plinth, D2], [s * (W4 / 2 - t / 2), plinth + (H2 - plinth) / 2, D2 / 2], rng.range(-0.05, 0.05));
  box3([W4 + 0.06, 0.06, D2 + 0.04], [0, H2 - 0.03, D2 / 2 + 0.01], 0.1);
  box3([W4 - 0.08, plinth, D2 - 0.06], [0, plinth / 2, D2 / 2 - 0.02], -0.35);
  box3([W4, t, D2], [0, plinth + t / 2, D2 / 2]);
  bronzeParts.push(withTone(rivetRow([-W4 / 2 + 0.06, H2 - 0.03, D2 + 0.03], [W4 / 2 - 0.06, H2 - 0.03, D2 + 0.03], { spacing: 0.2, size: PX * 0.8 }), 0.25));
  const cols = fuse ? 1 : 3;
  const rows = fuse ? 1 : 2;
  const innerW = W4 - 2 * t, innerH = H2 - plinth - 2 * t - 0.06;
  const cellW = innerW / cols, cellH = innerH / rows;
  const y0 = plinth + t;
  for (let c = 1; c < cols; c++) box3([PX, innerH, D2 - 0.02], [-innerW / 2 + c * cellW, y0 + innerH / 2, D2 / 2], -0.1);
  for (let r = 1; r < rows; r++) box3([innerW, PX * 1.2, D2 - 0.02], [0, y0 + r * cellH, D2 / 2], -0.1);
  box3([innerW, 0.06, D2], [0, H2 - 0.09, D2 / 2], 0.05);
  const zIn = t + 0.02;
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ x: -innerW / 2 + (c + 0.5) * cellW, y: y0 + r * cellH, w: cellW, h: cellH });
  if (!fuse) {
    for (const cell of cells) {
      const kind = rng.pick(["empty", "coat", "coat", "boots", "coils"]);
      const { x, y, w, h } = cell;
      if (kind === "coat") {
        contentParts.push(withTone(buildBlock([PX * 2, PX, PX], [x, y + h - 0.12, zIn + 0.1]), 0.3));
        contentParts.push(withTone(buildBlock([w * 0.55, h * 0.62, 0.1], [x + rng.range(-0.04, 0.04), y + h - 0.16 - h * 0.31, zIn + 0.12], [0, 0, 0], { taper: -0.2 }), rng.range(-0.05, 0.15)));
        contentParts.push(withTone(buildBlock([w * 0.6, PX * 0.6, 0.11], [x, y + h - 0.16 - h * 0.25, zIn + 0.12]), -0.4));
      } else if (kind === "boots") {
        for (const s of [-1, 1]) contentParts.push(withTone(buildBlock([0.1, 0.24, 0.16], [x + s * 0.08, y + 0.12, zIn + 0.12]), s > 0 ? 0.1 : -0.1));
        contentParts.push(withTone(orient(plain(new THREE47.CylinderGeometry(0.05, 0.06, 0.16, 6)), [x, y + h * 0.55, zIn + 0.12], [0, 1, 0]), 0.4));
      } else if (kind === "coils") {
        const n = rng.int(2, 3);
        for (let i = 0; i < n; i++) {
          const g = plain(new THREE47.TorusGeometry(0.1, 0.035, 4, 8));
          contentParts.push(withTone(orient(g, [x + (i - (n - 1) / 2) * 0.12, y + 0.1 + i * 0.05, zIn + 0.14], [0, 0, 1]), i % 2 ? -0.1 : 0.15));
        }
      }
    }
  } else {
    const fx = 4, fy = 6;
    for (let j = 0; j < fy; j++) {
      const y = y0 + 0.18 + j * ((innerH - 0.36) / (fy - 1));
      box3([innerW - 0.12, PX * 0.8, PX], [0, y, zIn + 0.03], 0.1);
      for (let i = 0; i < fx; i++) {
        const x = -innerW / 2 + 0.14 + i * ((innerW - 0.28) / (fx - 1));
        const dead = rng.chance(0.12);
        contentParts.push(withTone(buildBlock([PX * 2, PX * 1.2, 0.07], [x, y, zIn + 0.08]), dead ? -1.1 : rng.range(-0.05, 0.1)));
      }
    }
  }
  const brassParts = [];
  const doorRanges = [];
  let vertexCount = 0;
  const zDoor = D2 + 0.012;
  for (const cell of cells) {
    const { x, y, w, h } = cell;
    const dw = w - 0.02, dh = h - 0.02;
    const left = x - dw / 2, cy = y + h / 2;
    const parts = [];
    const f = PX * 1.2;
    parts.push(buildBlock([dw, f, 0.02], [x, cy - dh / 2 + f / 2, zDoor]));
    parts.push(buildBlock([dw, f, 0.02], [x, cy + dh / 2 - f / 2, zDoor]));
    parts.push(buildBlock([f, dh, 0.02], [left + f / 2, cy, zDoor]));
    parts.push(buildBlock([f, dh, 0.02], [left + dw - f / 2, cy, zDoor]));
    const step = PX * 2;
    const nx = Math.floor((dw - 2 * f) / step), ny = Math.floor((dh - 2 * f) / step);
    for (let i = 1; i < nx; i++) parts.push(withTone(buildBlock([PX * 0.5, dh - 2 * f, 8e-3], [left + f + i * ((dw - 2 * f) / nx), cy, zDoor]), -0.15));
    for (let j = 1; j < ny; j++) parts.push(withTone(buildBlock([dw - 2 * f, PX * 0.5, 8e-3], [x, cy - dh / 2 + f + j * ((dh - 2 * f) / ny), zDoor + 6e-3]), -0.05));
    const px = left + dw - f - 0.07;
    const py = fuse ? cy + 0.1 : cy + dh * 0.12;
    parts.push(withTone(buildBlock([0.13, 0.2, 0.012], [px, py, zDoor + 0.012]), 0.1));
    const d = dial({ radius: PX * 1.1, position: [px, py + 0.04, zDoor + 0.018], normal: [0, 0, 1], ticks: 6, needle: rng.range(-2, 2), depth: PX * 0.3 });
    parts.push(withTone(d.face, 0.6), withTone(d.marks, -1));
    parts.push(withTone(orient(plain(new THREE47.CylinderGeometry(PX * 0.6, PX * 0.6, 0.03, 6)), [px, py - 0.05, zDoor + 0.02], [0, 0, 1]), 0.4));
    for (const k of [-1, 1]) parts.push(withTone(buildBlock([PX, PX * 1.6, 0.03], [left, cy + k * dh * 0.36, zDoor]), -0.4));
    const merged = mergeToned(parts.map((g) => g.attributes.aTone ? g : withTone(g, 0)));
    const count = merged.attributes.position.count;
    doorRanges.push({ start: vertexCount, count, hingeX: left, hingeZ: zDoor });
    vertexCount += count;
    brassParts.push(merged);
  }
  if (fuse) {
    const l = lever({ length: 0.22, angle: p.power === "on" ? -0.5 : 2.2, position: [W4 / 2, H2 * 0.62, D2 * 0.55], normal: [1, 0, 0], width: PX });
    bronzeParts.push(withTone(buildBlock([0.012, 0.32, 0.14], [W4 / 2 + 6e-3, H2 * 0.62, D2 * 0.55]), -0.15));
    bronzeParts.push(withTone(l.rod, 0.15), withTone(l.knob, -0.5));
    box3([0.24, 0.06, 0.01], [0, H2 - 0.12, D2 + 0.02], 0.3);
  }
  const group = new THREE47.Group();
  group.name = meta78.name;
  const body = new THREE47.Mesh(mergeToned(bronzeParts), metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  body.name = "body";
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  const brassGeometry = mergeToned(brassParts);
  const doors = new THREE47.Mesh(brassGeometry, metalMaterial(METALS.blackenedBrass, { id: 31, tone: true }));
  doors.name = "doors";
  doors.castShadow = true;
  group.add(doors);
  if (contentParts.length) {
    const entry = fuse ? PORCELAIN : OILCLOTH;
    const content = new THREE47.Mesh(mergeToned(contentParts), createToonMaterial({ ramp: entry.ramp, ink: entry.ink, steps: [0.3, 0.55, 0.8], tone: true, crease: true, id: 32 }));
    content.name = "content";
    content.castShadow = true;
    content.receiveShadow = true;
    group.add(content);
  }
  const position = brassGeometry.attributes.position;
  const normal = brassGeometry.attributes.normal;
  const basePos = position.array.slice();
  const baseNormal = normal.array.slice();
  const MAX = THREE47.MathUtils.degToRad(105);
  const open = doorRanges.map(() => 0);
  const pose = (i) => {
    const { start, count, hingeX, hingeZ } = doorRanges[i];
    const a = -open[i] * MAX;
    const c = Math.cos(a), s = Math.sin(a);
    for (let k = start; k < start + count; k++) {
      const x = basePos[k * 3] - hingeX, z = basePos[k * 3 + 2] - hingeZ;
      position.setXYZ(k, hingeX + x * c + z * s, basePos[k * 3 + 1], hingeZ - x * s + z * c);
      const nx = baseNormal[k * 3], nz = baseNormal[k * 3 + 2];
      normal.setXYZ(k, nx * c + nz * s, baseNormal[k * 3 + 1], -nx * s + nz * c);
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
    brassGeometry.computeBoundingSphere();
  };
  const locker = {
    count: doorRanges.length,
    open,
    setOpen(i, value) {
      if (i < 0 || i >= open.length) return;
      open[i] = THREE47.MathUtils.clamp(value, 0, 1);
      pose(i);
    },
    setAll(value) {
      for (let i = 0; i < open.length; i++) locker.setOpen(i, value);
    }
  };
  if (p.doors === "open") locker.setAll(1);
  else if (p.doors === "ajar") locker.setOpen(rng.int(0, open.length - 1), 0.35);
  group.userData.locker = locker;
  group.userData.asset = { id: meta78.id, params: p };
  return group;
}

// src/assets/furniture/storage/travel-trunk.js
var travel_trunk_exports = {};
__export(travel_trunk_exports, {
  create: () => create79,
  dispose: () => disposeObject,
  meta: () => meta79,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE48 from "three";
var SIZES6 = { standard: "Malle (0,80 m)", small: "Coffret (0,50 m)", large: "Grande malle (1,10 m)" };
var DIMS = { small: [0.5, 0.32, 0.3], standard: [0.8, 0.5, 0.45], large: [1.1, 0.62, 0.6] };
var STATES7 = { closed: "Ferm\xE9e", ajar: "Entrouverte", open: "Ouverte" };
var OPENNESS = { closed: 0, ajar: 0.22, open: 1 };
var CONTENTS = { cassettes: "Cassettes de verre", tools: "Outils (lampe, cl\xE9, toile)", empty: "Vide" };
var OPEN_ANGLE2 = 110 * Math.PI / 180;
var LID = 0;
var FIXED6 = 255;
var OILCLOTH2 = { ramp: ["#2a2117", "#4f3f2a", "#77623f", "#a08756"], ink: "#140f0a" };
var params44 = {
  seed: seedParam("Change les planches et leurs tons, l'usure, l'\xE9tiquette (place et glyphe), une sangle d\xE9tach\xE9e, ce qui manque dans le contenu."),
  state: choiceParam("Couvercle", STATES7, "Ferm\xE9, entrouvert ou ouvert \xE0 110\xB0. Pilotable : group.userData.trunk.setOpen(t)."),
  size: choiceParam("Taille", SIZES6, "Coffret (0,50 \xD7 0,32 \xD7 0,30 m), malle (0,80 \xD7 0,50 \xD7 0,45 m) ou grande malle (1,10 \xD7 0,62 \xD7 0,60 m)."),
  content: choiceParam("Contenu", CONTENTS, "Ce qu'on voit quand elle est ouverte : des cassettes de verre rang\xE9es, des outils (lampe portative, cl\xE9, rouleau de toile), ou rien.")
};
var meta79 = {
  id: "furniture/storage/travel-trunk",
  name: "Malle de transport",
  nameEn: "Travel trunk",
  category: "furniture",
  subcategory: "storage",
  description: "Malle du Complexe en bois noirci \xE0 couvercle bomb\xE9, corni\xE8res et sangles de laiton, serrure et \xE9tiquette grav\xE9e. Ferm\xE9e, entrouverte ou ouverte sur son feutre et son casier, avec des cassettes de verre ou des outils. Coffret, malle ou grande malle. Fiche SAS-13.",
  tags: [
    "malle",
    "coffre",
    "bagage",
    "couvercle",
    "bois noirci",
    "laiton",
    "sangles",
    "serrure",
    "\xE9tiquette",
    "cassettes",
    "le complexe",
    "complexe",
    "ancien-tech",
    "rangement",
    "pilotable",
    "int\xE9rieur",
    "trunk",
    "chest",
    "luggage",
    "lid",
    "blackened wood",
    "brass",
    "straps",
    "lock",
    "tag",
    "data cassettes",
    "ancient complex",
    "ancient-tech",
    "storage",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre ; la serrure regarde +z, les charni\xE8res sont derri\xE8re (\u2212z)",
  footprint: { radius: 0.6, height: 0.9 },
  animated: ["trunk"],
  params: params44,
  variants: variantsOf("state", params44.state)
};
function create79(given = {}) {
  const p = resolveParams(meta79.params, given);
  const rng = createRng(p.seed * 7919 + 59);
  const [W4, D2, H2] = DIMS[p.size];
  const bodyH = H2 * 0.7;
  const lidH = H2 - bodyH;
  const skirt = lidH * rng.range(0.4, 0.62);
  const rise = lidH - skirt;
  const t = 0.035;
  const s = W4 / 0.8;
  const wood = [];
  const metal = [];
  const content = [];
  const hinge = new THREE48.Vector3(0, bodyH, -D2 / 2);
  const planks = rng.int(3, 4);
  const inward = (cx, cz) => (x, y, z, nx, ny, nz) => nx * (x - cx) + nz * (z - cz) < -0.01 ? -0.42 : 0;
  const plankTone = () => rng.range(-0.09, 0.09);
  for (let i = 0; i < planks; i++) {
    const y0 = bodyH * i / planks, y1 = bodyH * (i + 1) / planks;
    const h = y1 - y0 - 6e-3;
    const y = (y0 + y1) / 2;
    for (const side of [-1, 1]) {
      const front = buildBlock([W4, h, t], [0, y, side * (D2 / 2 - t / 2)]);
      const toneF = plankTone();
      wood.push([withTone(front, (x, yy, z, nx, ny, nz) => toneF + inward(0, 0)(x, yy, z, nx, ny, nz)), FIXED6]);
      const end = buildBlock([t, h, D2 - 2 * t], [side * (W4 / 2 - t / 2), y, 0]);
      const toneE = plankTone();
      wood.push([withTone(end, (x, yy, z, nx, ny, nz) => toneE + inward(0, 0)(x, yy, z, nx, ny, nz)), FIXED6]);
    }
  }
  wood.push([withTone(buildBlock([W4 - 2 * t, 0.03, D2 - 2 * t], [0, 0.03, 0]), -0.48), FIXED6]);
  const wall = -W4 / 2 + t + (W4 - 2 * t) * 0.32;
  wood.push([withTone(buildBlock([0.02, bodyH * 0.55, D2 - 2 * t], [wall, 0.03 + bodyH * 0.275, 0]), -0.2), FIXED6]);
  const archY = (z) => bodyH + skirt + rise * (1 - (2 * z / D2) ** 2);
  for (const side of [-1, 1]) {
    wood.push([withTone(buildBlock([W4, skirt, t], [0, bodyH + skirt / 2, side * (D2 / 2 - t / 2)]), plankTone()), LID]);
  }
  const slats = p.size === "small" ? 4 : 6;
  for (let i = 0; i < slats; i++) {
    const z0 = -D2 / 2 + D2 * i / slats, z1 = -D2 / 2 + D2 * (i + 1) / slats;
    const a = new THREE48.Vector3(0, archY(z0), z0), b = new THREE48.Vector3(0, archY(z1), z1);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const slat = buildBlock([W4, t, len + 4e-3], [0, 0, 0], [Math.atan2(-dir.y, dir.z), 0, 0]);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const n = new THREE48.Vector3(0, dir.z, -dir.y).normalize();
    slat.translate(mid.x, mid.y - n.y * t / 2, mid.z - n.z * t / 2);
    const tone = plankTone() + (Math.abs(z0 + z1) < D2 * 0.4 ? 0.05 : 0);
    wood.push([withTone(slat, (x, y, z, nx, ny) => ny < -0.5 ? -0.45 : tone), LID]);
  }
  for (const side of [-1, 1]) {
    const shape = new THREE48.Shape();
    shape.moveTo(-D2 / 2 + t, 0);
    shape.lineTo(D2 / 2 - t, 0);
    for (let k = 0; k <= 8; k++) {
      const z = D2 / 2 - t - (D2 - 2 * t) * k / 8;
      shape.lineTo(z, archY(z) - bodyH - t * 0.8);
    }
    shape.closePath();
    const cap = plain(new THREE48.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 1 }));
    cap.rotateY(-Math.PI / 2);
    cap.translate(side > 0 ? W4 / 2 : -W4 / 2 + t, bodyH, 0);
    wood.push([withTone(cap, plankTone()), LID]);
  }
  wood.push([withTone(buildBlock([W4 - 2 * t, 0.012, D2 - 2 * t], [0, bodyH + 8e-3, 0]), -0.45), LID]);
  const c = 0.06 * s;
  const brass2 = (g, tone, part = FIXED6) => metal.push([withTone(g, tone), part]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      brass2(buildBlock([c + 0.012, c, c + 0.012], [sx * (W4 / 2 - c / 2 + 6e-3), c / 2, sz * (D2 / 2 - c / 2 + 6e-3)]), 0.12);
      brass2(buildBlock([c + 0.012, c, c + 0.012], [sx * (W4 / 2 - c / 2 + 6e-3), bodyH - c / 2, sz * (D2 / 2 - c / 2 + 6e-3)]), 0.12);
      brass2(buildBlock([c + 0.012, skirt + 6e-3, c + 0.012], [sx * (W4 / 2 - c / 2 + 6e-3), bodyH + skirt / 2, sz * (D2 / 2 - c / 2 + 6e-3)]), 0.18, LID);
    }
  }
  const detached = rng.chance(0.3) ? rng.int(0, 1) : -1;
  const strapW = 0.05 * s, strapT = 0.012;
  const strapU = rng.range(0.2, 0.32);
  [-strapU, strapU].forEach((u, i) => {
    const x = u * W4;
    brass2(buildBlock([strapW, bodyH - 0.02, strapT], [x, bodyH / 2, -D2 / 2 - strapT / 2]), -0.05);
    if (i !== detached) {
      brass2(buildBlock([strapW, bodyH - 0.02, strapT], [x, bodyH / 2, D2 / 2 + strapT / 2]), -0.05);
      const buckle = ring({ radius: 0.025 * s, height: strapT * 1.5, thickness: PX * 0.6, segments: 4 });
      buckle.rotateX(Math.PI / 2);
      buckle.rotateZ(Math.PI / 4);
      buckle.translate(x, bodyH - 0.07 * s, D2 / 2 + strapT * 1.2);
      brass2(buckle, 0.3);
    }
    const pts = [[-D2 / 2, bodyH], [-D2 / 2, bodyH + skirt]];
    for (let k = 0; k <= 8; k++) {
      const z = -D2 / 2 + D2 * k / 8;
      pts.push([z, archY(z)]);
    }
    pts.push([D2 / 2, bodyH + skirt]);
    if (i !== detached) pts.push([D2 / 2, bodyH]);
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1];
      const dz = b[0] - a[0], dy = b[1] - a[1];
      const l = Math.hypot(dz, dy) || 1;
      const nz = -dy / l, ny = dz / l;
      const off = (pt) => new THREE48.Vector3(x, pt[1] + ny * strapT / 2, pt[0] + nz * strapT / 2);
      brass2(beam(off(a), off(b), strapT, strapW, 0, new THREE48.Vector3(1, 0, 0)), -0.05, LID);
    }
    if (i === detached) {
      brass2(beam(new THREE48.Vector3(x, bodyH + 0.01, D2 / 2 + strapT), new THREE48.Vector3(x + 0.05, bodyH - 0.16 * s, D2 / 2 + 0.05), strapT, strapW, 0, new THREE48.Vector3(1, 0, 0)), -0.12, LID);
    }
  });
  brass2(buildBlock([0.09 * s, 0.1 * s, 0.014], [0, bodyH - 0.06 * s, D2 / 2 + 7e-3]), 0.28);
  brass2(buildBlock([PX * 0.6, PX * 1.1, 6e-3], [0, bodyH - 0.07 * s, D2 / 2 + 0.016]), -0.9);
  brass2(buildBlock([0.045 * s, skirt * 0.9 + 0.03 * s, 0.014], [0, bodyH + skirt * 0.45 - 0.015 * s, D2 / 2 + 9e-3]), 0.22, LID);
  const labelAt = rng.pick(["left", "right", "end"]);
  const lw = 0.13 * s, lh = 0.075 * s;
  const glyph = straightGlyphRuns(rng, 5, 2);
  const label = (cx, cy, cz, rotY) => {
    const m = new THREE48.Matrix4().makeRotationY(rotY).setPosition(cx, cy, cz);
    brass2(buildBlock([lw, lh, 8e-3], [0, 0, 0]).applyMatrix4(m), 0.32);
    const cell = (lw - 0.02) / 5;
    for (const [col, row, n] of glyph) {
      brass2(buildBlock([n * cell, cell * 0.8, 4e-3], [-lw / 2 + 0.01 + (col + n / 2) * cell, (0.5 - row) * cell, 5e-3]).applyMatrix4(m), -0.85);
    }
  };
  if (labelAt === "end") label(W4 / 2 + 5e-3, bodyH * 0.5, 0, Math.PI / 2);
  else label((labelAt === "left" ? -1 : 1) * W4 * 0.15, bodyH * 0.5, D2 / 2 + 5e-3, 0);
  for (const sx of [-1, 1]) {
    const x = sx * (W4 / 2 + 0.012);
    if (labelAt === "end" && sx > 0) continue;
    for (const sz of [-1, 1]) brass2(buildBlock([0.025, 0.04, 0.025], [x, bodyH * 0.72, sz * 0.07 * s]), 0.1);
    brass2(beam(new THREE48.Vector3(x + sx * 0.02, bodyH * 0.72 - 0.02, -0.08 * s), new THREE48.Vector3(x + sx * 0.02, bodyH * 0.72 - 0.02, 0.08 * s), PX * 0.7, PX * 0.7), 0.25);
  }
  if (rng.chance(0.5)) {
    const y = bodyH * rng.range(0.38, 0.5);
    for (const side of [-1, 1]) {
      brass2(buildBlock([W4 + 8e-3, 0.03 * s, 8e-3], [0, y, side * (D2 / 2 + 4e-3)]), 0.02);
      brass2(buildBlock([8e-3, 0.03 * s, D2 + 8e-3], [side * (W4 / 2 + 4e-3), y, 0]), 0.02);
    }
  }
  for (const u of [-0.36, 0.36]) brass2(buildBlock([0.07 * s, 0.06, 0.016], [u * W4, bodyH, -D2 / 2 - 9e-3]), 0.05);
  let contentRamp = null;
  if (p.content === "cassettes") {
    contentRamp = GLASSES.cyan;
    const x0 = wall + 0.02, x1 = W4 / 2 - t - 0.01;
    const cw = 0.11 * Math.min(1, s), cd = 0.15 * Math.min(1, s);
    const cols = Math.max(1, Math.floor((x1 - x0) / (cw + 0.012)));
    const rows = Math.max(1, Math.floor((D2 - 2 * t - 0.02) / (cd + 0.012)));
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        if (rng.chance(0.15)) continue;
        const x = x0 + (q + 0.5) * ((x1 - x0) / cols);
        const z = -D2 / 2 + t + 0.01 + (r + 0.5) * ((D2 - 2 * t - 0.02) / rows);
        const stack = rng.int(1, 2);
        for (let k = 0; k < stack; k++) {
          content.push([withTone(buildBlock([cw, 0.028, cd], [x, 0.045 + 0.014 + k * 0.03, z]), rng.range(-0.15, 0.15)), FIXED6]);
          brass2(buildBlock([cw * 0.4, 6e-3, PX * 0.8], [x, 0.045 + 0.03 + k * 0.03, z + cd / 2 - PX]), 0.2);
        }
      }
    }
    for (let k = 0; k < 2; k++) content.push([withTone(buildBlock([0.03, 0.12 * s, cd], [-W4 / 2 + t + 0.03 + k * 0.045, 0.045 + 0.06 * s, 0]), 0.1 - k * 0.2), FIXED6]);
  } else if (p.content === "tools") {
    contentRamp = OILCLOTH2;
    const roll = plain(new THREE48.CylinderGeometry(0.05 * s, 0.05 * s, (W4 / 2 - wall) * 0.8, 6));
    roll.rotateZ(Math.PI / 2);
    roll.translate((wall + W4 / 2) / 2, 0.045 + 0.05 * s, -D2 * 0.22);
    content.push([withTone(roll, (x) => Math.abs(x - (wall + W4 / 2) / 2) % 0.12 < 0.02 ? -0.4 : 0), FIXED6]);
    const lamp = plain(new THREE48.CylinderGeometry(0.022, 0.022, 0.2 * s, 6));
    lamp.rotateZ(Math.PI / 2);
    lamp.rotateY(rng.range(-0.4, 0.4));
    lamp.translate((wall + W4 / 2) / 2, 0.06, D2 * 0.12);
    brass2(lamp, -0.3);
    const head = plain(new THREE48.CylinderGeometry(0.045, 0.035, 0.06, 8));
    head.rotateZ(Math.PI / 2);
    head.translate((wall + W4 / 2) / 2 + 0.12 * s, 0.07, D2 * 0.12);
    brass2(head, 0.3);
    const wx = -W4 / 2 + t + 0.06;
    brass2(beam(new THREE48.Vector3(wx, 0.055, -D2 * 0.25), new THREE48.Vector3(wx + 0.02, 0.055, D2 * 0.2), PX * 0.8, PX * 0.6), 0.05);
    const jaw = ring({ radius: 0.025, height: PX * 0.6, thickness: PX * 0.7, segments: 6 });
    jaw.translate(wx + 0.02, 0.05, D2 * 0.22);
    brass2(jaw, 0.15);
  }
  const group = new THREE48.Group();
  group.name = meta79.name;
  const woodMerged = mergeParts(wood);
  const woodMat = createToonMaterial({ ramp: WOODS.blackenedOak.ramp, ink: WOODS.blackenedOak.ink, steps: [0.3, 0.52, 0.78], tone: true, crease: true, pattern: "speckle", patternParams: [16, 0.05, 0.12, 1], seed: rng.int(0, 96), id: 20 });
  const woodMesh = new THREE48.Mesh(woodMerged.geometry, woodMat);
  woodMesh.name = "wood";
  const metalMerged = mergeParts(metal);
  const metalMesh = new THREE48.Mesh(metalMerged.geometry, metalMaterial(METALS.blackenedBrass, { id: 21, tone: true }));
  metalMesh.name = "brass";
  for (const mesh of [woodMesh, metalMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (content.length) {
    const ramp = contentRamp ?? FABRICS.felt;
    const contentMesh = new THREE48.Mesh(mergeParts(content).geometry, createToonMaterial({ ramp: ramp.ramp, ink: ramp.ink, tone: true, crease: true, id: 22 }));
    contentMesh.name = "content";
    contentMesh.castShadow = true;
    contentMesh.receiveShadow = true;
    group.add(contentMesh);
  }
  const rigs = [createRigidParts(woodMerged.geometry, woodMerged.partOf, 1), createRigidParts(metalMerged.geometry, metalMerged.partOf, 1)];
  const tmp = new THREE48.Matrix4();
  let shown = -1;
  const pose = (u) => {
    if (Math.abs(u - shown) < 1e-4) return;
    shown = u;
    for (const rig of rigs) {
      const m = rig.matrices[LID];
      m.makeTranslation(0, hinge.y, hinge.z);
      m.multiply(tmp.makeRotationX(-OPEN_ANGLE2 * u));
      m.multiply(tmp.makeTranslation(0, -hinge.y, -hinge.z));
      rig.apply();
    }
  };
  const ease2 = (x) => x * x * (3 - 2 * x);
  let tween = null;
  const trunk = {
    openness: OPENNESS[p.state],
    setOpen(u) {
      tween = null;
      trunk.openness = THREE48.MathUtils.clamp(u, 0, 1);
      pose(trunk.openness);
    },
    open() {
      tween = { from: trunk.openness, to: 1, start: sharedUniforms.uTime.value };
    },
    close() {
      tween = { from: trunk.openness, to: 0, start: sharedUniforms.uTime.value };
    }
  };
  pose(trunk.openness);
  const baseUpdate = group.updateMatrixWorld.bind(group);
  group.updateMatrixWorld = (force) => {
    if (tween) {
      const k = Math.min(1, (sharedUniforms.uTime.value - tween.start) / (1.2 * Math.abs(tween.to - tween.from) || 1));
      trunk.openness = tween.from + (tween.to - tween.from) * ease2(k);
      if (k >= 1) tween = null;
      pose(trunk.openness);
    }
    baseUpdate(force);
  };
  group.userData.trunk = trunk;
  group.userData.asset = { id: meta79.id, params: p };
  return group;
}

// src/assets/props/machines/copper-pipe.js
var copper_pipe_exports = {};
__export(copper_pipe_exports, {
  create: () => create80,
  dispose: () => disposeObject,
  meta: () => meta80,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE49 from "three";
var PIECES2 = { straight: "Droit (2 m)", elbow: "Coude \xE0 90\xB0", tee: "Raccord en T", cap: "Bout bouch\xE9" };
var SIZES7 = { wall: "Tuyau mural (\xD8 0,12 m)", giant: "Tuyau g\xE9ant (\xD8 0,8 m)" };
var MOUNTS4 = { wall: "Contre un mur", floor: "Sur des berceaux au sol" };
var SPEC2 = {
  wall: { r: 0.06, sides: 6, bend: 0.25, gap: 0.08 },
  giant: { r: 0.4, sides: 14, bend: 0.9, gap: 0.12 }
};
var params45 = {
  seed: seedParam("Change la place des coulures, un collier manquant, un manchon de r\xE9paration, les tons du cuivre."),
  piece: choiceParam("Pi\xE8ce", PIECES2, "Droit de 2 m, coude \xE0 90\xB0 (qui monte), raccord en T (branche vers le haut) ou bout bouch\xE9."),
  size: choiceParam("Taille", SIZES7, "Tuyau mural du Sas (colliers de bronze) ou tuyau g\xE9ant de la salle du C\u0153ur (brides de laiton boulonn\xE9es)."),
  mount: choiceParam("Pose", MOUNTS4, "Contre un mur (pattes de fixation vers z = 0) ou sur des berceaux au sol."),
  height: numberParam("Hauteur", 1.8, 0.2, 6, "Hauteur de l'axe du tuyau.", { step: 0.1, unit: "m" })
};
var meta80 = {
  id: "props/machines/copper-pipe",
  name: "Tuyau de cuivre",
  nameEn: "Copper pipe",
  category: "props",
  subcategory: "machines",
  description: "Tuyau de cuivre oxyd\xE9 du Complexe, vert d'oxyde avec des coulures, en pi\xE8ces de 2 m qui s'assemblent : droit, coude, raccord en T, bout bouch\xE9. Tuyau mural \xE0 colliers de bronze, ou tuyau g\xE9ant \xE0 brides de laiton boulonn\xE9es ; contre un mur ou sur des berceaux. Fiches SAS-09, COE-07.",
  tags: [
    "tuyau",
    "conduite",
    "canalisation",
    "cuivre",
    "oxyde",
    "coude",
    "raccord",
    "bride",
    "collier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "r\xE9seau",
    "modulaire",
    "int\xE9rieur",
    "pipe",
    "pipeline",
    "copper",
    "verdigris",
    "elbow",
    "tee",
    "flange",
    "pipe clamp",
    "ancient complex",
    "ancient-tech",
    "network",
    "modular",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-17",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol (au pied du mur pour la pose murale : le mur est en z = 0) ; l'axe court selon x de \u22121 \xE0 +1 \xE0 la hauteur `height` ; le coude et le T montent vers +y en x = 0",
  footprint: { radius: 1.4, height: 3.3 },
  animated: [],
  params: params45,
  variants: variantsOf("piece", params45.piece)
};
function create80(given = {}) {
  const p = resolveParams(meta80.params, given);
  const { r, sides, bend, gap } = SPEC2[p.size];
  const giant = p.size === "giant";
  const wear = createRng(p.seed * 7919 + 17);
  const H2 = Math.max(p.height, r + 0.05);
  const zc = p.mount === "wall" ? r + gap : 0;
  const at = (x, y) => new THREE49.Vector3(x, H2 + y, zc);
  const runs = [];
  if (p.piece === "straight") runs.push([at(-1, 0), at(1, 0)]);
  else if (p.piece === "cap") runs.push([at(-1, 0), at(0.2, 0)]);
  else if (p.piece === "tee") runs.push([at(-1, 0), at(1, 0)], [at(0, 0), at(0, 1)]);
  else {
    const arc = [at(-1, 0)];
    for (let k = 0; k <= 8; k++) {
      const a = k / 8 * (Math.PI / 2);
      arc.push(at(-bend + Math.sin(a) * bend, bend - Math.cos(a) * bend));
    }
    arc.push(at(0, 1));
    runs.push(arc);
  }
  const copperParts = [];
  const streakSeed = wear.next() * 100;
  for (const points of runs) {
    const dense = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const n = Math.max(1, Math.round(a.distanceTo(b) / 0.25));
      for (let k = 0; k < n; k++) dense.push(new THREE49.Vector3().lerpVectors(a, b, k / n));
    }
    dense.push(points[points.length - 1]);
    let length = 0;
    for (let i = 1; i < dense.length; i++) length += dense[i].distanceTo(dense[i - 1]);
    const tube = buildTube(dense, () => r, { radialSegments: sides, lengthSegments: Math.ceil(length / (PX * 1.5)) });
    const uv = tube.attributes.uv;
    const normal = tube.attributes.normal;
    const tone = new Float32Array(uv.count);
    for (let i = 0; i < uv.count; i++) {
      const band = Math.floor(uv.getY(i) / (PX * 1.5));
      const s = Math.sin(band * 12.9898 + streakSeed) * 43758.5453;
      const streak = s - Math.floor(s) < 0.22 && normal.getY(i) < 0.35;
      tone[i] = streak ? -0.3 : 0;
    }
    plain(tube);
    tube.setAttribute("aTone", new THREE49.BufferAttribute(tone, 1));
    copperParts.push(tube);
  }
  const disc = (center, dir, tone) => {
    const g = plain(new THREE49.CylinderGeometry(r * 0.98, r * 0.98, PX * 0.4, sides));
    copperParts.push(withTone(orient(g, center, dir), tone));
  };
  if (p.piece === "cap") {
    const dome = plain(new THREE49.SphereGeometry(r, sides, 4, 0, Math.PI * 2, 0, Math.PI / 2));
    copperParts.push(withTone(orient(dome, at(0.2, 0), [1, 0, 0]), 0.05));
  }
  disc(at(-1 + PX * 0.3, 0), [1, 0, 0], -0.5);
  if (p.piece === "straight" || p.piece === "tee") disc(at(1 - PX * 0.3, 0), [1, 0, 0], -0.5);
  if (p.piece === "elbow" || p.piece === "tee") disc(at(0, 1 - PX * 0.3), [0, 1, 0], -0.5);
  const bronzeParts = [];
  const ends = [[at(-1, 0), [1, 0, 0]]];
  if (p.piece === "straight" || p.piece === "tee") ends.push([at(1, 0), [1, 0, 0]]);
  if (p.piece === "elbow" || p.piece === "tee") ends.push([at(0, 1), [0, 1, 0]]);
  const collar = (center, dir, { width = PX * 2, thick = PX * 0.8, tone = 0 } = {}) => {
    const g = ring({ radius: r, height: width, y: -width / 2, thickness: thick, segments: sides });
    bronzeParts.push(withTone(orient(g, center, dir), tone));
  };
  const straightStations = [];
  const xs = p.piece === "elbow" ? [-0.75, -0.25 - bend * 0.2] : p.piece === "cap" ? [-0.75, -0.25] : [-0.75, -0.25, 0.25, 0.75];
  for (const x of xs) straightStations.push([at(x + wear.range(-0.08, 0.08), 0), [1, 0, 0]]);
  if (p.piece === "elbow") straightStations.push([at(0, 0.75), [0, 1, 0]]);
  if (p.piece === "tee") straightStations.push([at(0, 0.6), [0, 1, 0]]);
  const missing = wear.chance(0.35) ? wear.int(0, straightStations.length - 1) : -1;
  if (giant) {
    const flange = (center, dir) => {
      collar(center, dir, { width: 0.1, thick: 0.07, tone: 0.25 });
      const d = new THREE49.Vector3(...dir);
      const u = new THREE49.Vector3(0, 0, 1).cross(d).lengthSq() > 0.01 ? new THREE49.Vector3(0, 0, 1) : new THREE49.Vector3(1, 0, 0);
      const v = new THREE49.Vector3().crossVectors(d, u);
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2;
        const pos = center.clone().addScaledVector(u, Math.cos(a) * (r + 0.05)).addScaledVector(v, Math.sin(a) * (r + 0.05));
        bronzeParts.push(withTone(buildBlock([PX, PX, 0.14], [0, 0, 0]).applyMatrix4(new THREE49.Matrix4().makeBasis(u, v, d).setPosition(pos)), 0.4));
      }
    };
    for (const [c, d] of ends) flange(c.clone().addScaledVector(new THREE49.Vector3(...d), d[0] && c.x < 0 ? 0.05 : -0.05), d);
    if (p.piece === "tee") flange(at(0, r + 0.08), [0, 1, 0]);
  } else {
    straightStations.forEach(([c, d], i) => {
      if (i !== missing) collar(c, d);
    });
  }
  if (wear.chance(0.4)) {
    const [c, d] = straightStations[wear.int(0, straightStations.length - 1)];
    collar(c.clone().add(new THREE49.Vector3(d[1] ? 0 : 0.12, d[1] ? 0.12 : 0, 0)), d, { width: giant ? 0.3 : 0.18, thick: giant ? 0.04 : PX * 0.6, tone: 0.35 });
  }
  const supportXs = p.piece === "elbow" ? [-0.6] : p.piece === "cap" ? [-0.6] : [-0.6, 0.6];
  for (const x of supportXs) {
    if (p.mount === "wall") {
      bronzeParts.push(beam([x, H2, 0], [x, H2, zc], giant ? 0.12 : PX * 1.2, giant ? 0.16 : PX * 1.4));
      bronzeParts.push(withTone(buildBlock([giant ? 0.3 : 0.12, giant ? 0.4 : 0.16, PX], [x, H2, PX / 2]), 0.1));
      if (giant) bronzeParts.push(beam([x, H2 - 0.5, 0], [x, H2 - r * 0.4, zc * 0.8], 0.08, 0.1));
    } else {
      const w = giant ? 0.22 : PX * 1.6;
      const top = H2 - r * 0.7;
      bronzeParts.push(withTone(buildBlock([w, top, giant ? r * 1.6 : r * 2.4], [x, top / 2, zc]), -0.15));
      bronzeParts.push(withTone(buildBlock([w + PX, PX, giant ? r * 1.9 : r * 2.8], [x, PX / 2, zc]), -0.25));
    }
  }
  const group = new THREE49.Group();
  group.name = meta80.name;
  const copper = new THREE49.Mesh(mergeToned(copperParts), metalMaterial(METALS.oxidizedCopper, { id: 30, tone: true, steps: [0.28, 0.46, 0.68, 0.95] }));
  copper.name = "pipe";
  copper.castShadow = true;
  copper.receiveShadow = true;
  group.add(copper);
  const bronze = new THREE49.Mesh(mergeToned(bronzeParts), metalMaterial(METALS.patinatedBronze, { id: 31, tone: true }));
  bronze.name = "fittings";
  bronze.castShadow = true;
  group.add(bronze);
  group.userData.asset = { id: meta80.id, params: p };
  return group;
}

// src/assets/props/machines/wheel-valve.js
var wheel_valve_exports = {};
__export(wheel_valve_exports, {
  create: () => create81,
  dispose: () => disposeObject,
  meta: () => meta81,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE50 from "three";
var SIZES8 = { wall: "Murale (\xD8 0,22 m)", giant: "G\xE9ante (roue de \xD8 0,9 m)" };
var STATES8 = { still: "Immobile", cycle: "Tourne en boucle" };
var TURNS2 = 2;
var NEEDLE = 2.2;
var params46 = {
  seed: seedParam("Change l'angle de repos du volant, l'aiguille, l'usure de la poign\xE9e, le num\xE9ro de la plaque, les tons."),
  size: choiceParam("Taille", SIZES8, "Valve murale du Sas, ou valve g\xE9ante de la salle du C\u0153ur."),
  turn: numberParam("Ouverture", 0, 0, 1, "0 = ferm\xE9e, 1 = ouverte (deux tours de volant) ; l'aiguille du cadran suit.", { step: 0.05 }),
  state: choiceParam("Mouvement", STATES8, "Immobile, ou s'ouvre et se ferme en boucle (pour la regarder)."),
  height: numberParam("Hauteur", 1.2, 0.6, 3, "Valve murale : hauteur de l'axe du tuyau (commandes \xE0 1,10\u20131,30 m).", { step: 0.05, unit: "m" })
};
var meta81 = {
  id: "props/machines/wheel-valve",
  name: "Valve \xE0 volant",
  nameEn: "Wheel valve",
  category: "props",
  subcategory: "machines",
  description: "Valve du Complexe : volant de fonte \xE0 rayons sur une tige filet\xE9e, corps de bronze travers\xE9 par un tuyau de cuivre, petit cadran \xE0 aiguille. Murale (volant de 0,22 m) ou g\xE9ante (roue de 0,9 m \xE0 jante de bronze, plaque num\xE9rot\xE9e). Le volant tourne et l'aiguille suit : r\xE9glage, boucle ou pilotage par le sc\xE9nario. Fiches SAS-10, COE-08.",
  tags: [
    "valve",
    "vanne",
    "volant",
    "roue",
    "tige filet\xE9e",
    "cadran",
    "aiguille",
    "fonte",
    "bronze",
    "tuyau",
    "le complexe",
    "complexe",
    "ancien-tech",
    "machine",
    "commande",
    "anim\xE9",
    "pilotable",
    "int\xE9rieur",
    "wheel valve",
    "gate valve",
    "handwheel",
    "threaded stem",
    "gauge",
    "needle",
    "cast iron",
    "pipe",
    "ancient complex",
    "ancient-tech",
    "control",
    "animated",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-17",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol ; murale : au pied du mur (le mur est en z = 0, le volant regarde +z) ; g\xE9ante : au centre du socle, le tuyau suit l'axe x",
  footprint: { radius: 0.95, height: 1.85 },
  animated: ["valve"],
  params: params46,
  variants: variantsOf("size", params46.size)
};
function create81(given = {}) {
  const p = resolveParams(meta81.params, given);
  const giant = p.size === "giant";
  const wear = createRng(p.seed * 7919 + 17);
  const bronzeParts = [];
  const ironParts = [];
  const copperParts = [];
  let wheelCenter, stemAxis, dialAt, dialNormal, dialRadius;
  const wheelR = giant ? 0.45 : 0.11;
  const spokes = giant ? 6 : 5;
  if (!giant) {
    const h = p.height;
    const zc = 0.12;
    const pipe = plain(new THREE50.CylinderGeometry(0.06, 0.06, 0.8, 6));
    copperParts.push(orient(pipe, [0, h, zc], [1, 0, 0]));
    for (const x of [-0.32, 0.32]) {
      bronzeParts.push(beam([x, h, 0], [x, h, zc], PX * 1.2, PX * 1.4));
      bronzeParts.push(orient(ring({ radius: 0.06, height: PX * 2, y: -PX, thickness: PX * 0.8, segments: 6 }), [x, h, zc], [1, 0, 0]));
    }
    bronzeParts.push(withTone(buildBlock([0.35, 0.3, 0.2], [0, h, zc]), wear.range(-0.06, 0.04)));
    for (const s of [-1, 1]) bronzeParts.push(orient(ring({ radius: 0.06, height: 0.04, y: -0.02, thickness: 0.03, segments: 8 }), [s * 0.2, h, zc], [1, 0, 0]));
    bronzeParts.push(orient(buildLathe([[0, 0], [0.07, 0], [0.07, 0.05], [0.04, 0.09], [0, 0.09]], { segments: 8, facets: true }), [0, h, zc + 0.1], [0, 0, 1]));
    stemAxis = new THREE50.Vector3(0, 0, 1);
    wheelCenter = new THREE50.Vector3(0, h, zc + 0.3);
    for (let k = 0; k < 5; k++) {
      const g = plain(new THREE50.CylinderGeometry(0.018, 0.018, 0.022, 6));
      bronzeParts.push(withTone(orient(g, [0, h, zc + 0.19 + k * 0.022], [0, 0, 1]), k % 2 ? -0.35 : 0.1));
    }
    dialAt = new THREE50.Vector3(0.09, h + 0.15 + PX * 0.3, zc);
    dialNormal = new THREE50.Vector3(0, 1, 0.55).normalize();
    dialRadius = 0.055;
    bronzeParts.push(withTone(orient(buildLathe([[0, 0], [0.065, 0], [0.065, 0.03], [0, 0.03]], { segments: 10, facets: true }), dialAt.clone().addScaledVector(dialNormal, -0.03), dialNormal), -0.1));
  } else {
    const yPipe = 0.55;
    bronzeParts.push(withTone(buildBlock([0.95, 0.15, 0.75], [0, 0.075, 0]), -0.25));
    bronzeParts.push(withTone(buildBlock([0.7, 0.8, 0.5], [0, 0.15 + 0.4, 0]), wear.range(-0.06, 0.04)));
    const pipe = plain(new THREE50.CylinderGeometry(0.15, 0.15, 1.8, 12));
    copperParts.push(orient(pipe, [0, yPipe, 0], [1, 0, 0]));
    for (const s of [-1, 1]) {
      bronzeParts.push(withTone(orient(ring({ radius: 0.15, height: 0.06, y: -0.03, thickness: 0.06, segments: 12 }), [s * 0.4, yPipe, 0], [1, 0, 0]), 0.2));
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * Math.PI * 2;
        bronzeParts.push(withTone(buildBlock([0.09, PX, PX], [s * 0.4, yPipe + Math.cos(a) * 0.19, Math.sin(a) * 0.19]), 0.4));
      }
    }
    const top = 0.95;
    bronzeParts.push(buildLathe([[0, top], [0.2, top], [0.2, top + 0.08], [0.1, top + 0.16], [0, top + 0.16]], { segments: 12, facets: true }));
    for (const s of [-1, 1]) bronzeParts.push(beam([s * 0.14, top + 0.1, 0], [s * 0.14, 1.45, 0], 0.06, 0.08));
    bronzeParts.push(withTone(buildBlock([0.4, 0.08, 0.1], [0, 1.45, 0]), 0.1));
    for (let k = 0; k < 14; k++) {
      const g = plain(new THREE50.CylinderGeometry(0.035, 0.035, 0.03, 8));
      bronzeParts.push(withTone(orient(g, [0, top + 0.17 + k * 0.03, 0], [0, 1, 0]), k % 2 ? -0.35 : 0.12));
    }
    stemAxis = new THREE50.Vector3(0, 1, 0);
    wheelCenter = new THREE50.Vector3(0, 1.62, 0);
    bronzeParts.push(beam([0, 1.45, 0], [0, 1.6, 0], 0.05, 0.05));
    bronzeParts.push(withTone(ring({ radius: wheelR - 0.04, y: wheelCenter.y - 0.035, height: 0.07, thickness: 0.06, segments: 24 }), 0.15));
    bronzeParts.push(withTone(buildBlock([0.3, 0.16, PX * 0.4], [0, 0.35, 0.25 + PX * 0.2]), 0.3));
    const number = wear.int(1, 6);
    for (let i = 0; i < number; i++) bronzeParts.push(withTone(buildBlock([PX, 0.1, 4e-3], [(i - (number - 1) / 2) * PX * 2, 0.35, 0.25 + PX * 0.4]), -0.9));
    dialAt = new THREE50.Vector3(0.36 + PX * 0.3, 0.75, 0);
    dialNormal = new THREE50.Vector3(1, 0, 0);
    dialRadius = 0.1;
    bronzeParts.push(withTone(orient(buildLathe([[0, 0], [0.12, 0], [0.12, 0.03], [0, 0.03]], { segments: 12, facets: true }), dialAt.clone().addScaledVector(dialNormal, -0.03), dialNormal), -0.1));
  }
  const d = dial({ radius: dialRadius, position: dialAt, normal: dialNormal, ticks: giant ? 10 : 6, needle: null, depth: PX * 0.3 });
  bronzeParts.push(withTone(d.face, 0.55), withTone(d.marks, -0.9));
  const needleLength = dialRadius * 0.8;
  const needleLocal = withTone(buildBlock([PX * 0.5, needleLength, PX * 0.3], [0, needleLength / 2, PX * 0.6]), -1.1);
  const needleCount = needleLocal.attributes.position.count;
  const needleBase = needleLocal.attributes.position.array.slice();
  const needleNormals = needleLocal.attributes.normal.array.slice();
  bronzeParts.push(needleLocal);
  const dialFrame = faceMatrix(dialAt, dialNormal);
  const wheelLocal = [];
  if (!giant) wheelLocal.push(ring({ radius: wheelR - PX * 0.5, y: -PX * 0.5, height: PX, thickness: PX, segments: 14 }));
  wheelLocal.push(buildLathe([[0, -0.03], [giant ? 0.07 : 0.025, -0.03], [giant ? 0.07 : 0.025, 0.03], [0, 0.03]], { segments: 8, facets: true }));
  const spokeStart = wear.range(0, Math.PI * 2);
  for (let k = 0; k < spokes; k++) {
    const a = spokeStart + k / spokes * Math.PI * 2;
    const reach = giant ? wheelR - 0.06 : wheelR - PX * 0.5;
    wheelLocal.push(beam([0, 0, 0], [Math.cos(a) * reach, 0, Math.sin(a) * reach], giant ? 0.045 : PX * 0.7, giant ? 0.035 : PX * 0.7));
  }
  const knobA = spokeStart + Math.PI / spokes;
  const knob = buildLathe([[0, 0], [giant ? 0.03 : 0.012, 0], [giant ? 0.03 : 0.012, giant ? 0.14 : 0.05], [0, giant ? 0.16 : 0.06]], { segments: 6, facets: true });
  knob.translate(Math.cos(knobA) * (wheelR - 0.02), 0, Math.sin(knobA) * (wheelR - 0.02));
  wheelLocal.push(withTone(knob, wear.chance(0.5) ? 0.35 : 0.15));
  const wheelGeometry = mergeToned(wheelLocal.map((g) => g.attributes.aTone ? g : withTone(g, 0)));
  const group = new THREE50.Group();
  group.name = meta81.name;
  const bronzeGeometry = mergeToned(bronzeParts);
  const body = new THREE50.Mesh(bronzeGeometry, metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  body.name = "body";
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  const copper = new THREE50.Mesh(mergeToned(copperParts), metalMaterial(METALS.oxidizedCopper, { id: 31, steps: [0.28, 0.46, 0.68, 0.95] }));
  copper.name = "pipe";
  copper.castShadow = true;
  group.add(copper);
  const wheelPivot = new THREE50.Group();
  wheelPivot.position.copy(wheelCenter);
  wheelPivot.quaternion.setFromUnitVectors(new THREE50.Vector3(0, 1, 0), stemAxis);
  const wheel = new THREE50.Mesh(wheelGeometry, metalMaterial(METALS.castIron, { id: 32, tone: true }));
  wheel.name = "wheel";
  wheel.castShadow = true;
  wheelPivot.add(wheel);
  group.add(wheelPivot);
  const rest = wear.range(0, Math.PI * 2);
  const position = bronzeGeometry.attributes.position;
  const normal = bronzeGeometry.attributes.normal;
  const first = position.count - needleCount;
  const m = new THREE50.Matrix4();
  const nm = new THREE50.Matrix3();
  const v = new THREE50.Vector3();
  let shown = -1;
  const pose = (t) => {
    if (Math.abs(t - shown) < 1e-4) return;
    shown = t;
    wheel.rotation.y = rest - t * TURNS2 * Math.PI * 2;
    m.copy(dialFrame).multiply(new THREE50.Matrix4().makeRotationZ(-(-NEEDLE + 2 * NEEDLE * t)));
    nm.getNormalMatrix(m);
    for (let i = 0; i < needleCount; i++) {
      v.fromArray(needleBase, i * 3).applyMatrix4(m);
      position.setXYZ(first + i, v.x, v.y, v.z);
      v.fromArray(needleNormals, i * 3).applyMatrix3(nm).normalize();
      normal.setXYZ(first + i, v.x, v.y, v.z);
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
  };
  const valve = {
    turn: p.turn,
    setTurn(t) {
      tween = null;
      cycling = false;
      valve.turn = THREE50.MathUtils.clamp(t, 0, 1);
      pose(valve.turn);
    },
    turnTo(t, seconds = 3) {
      tween = { from: valve.turn, to: THREE50.MathUtils.clamp(t, 0, 1), start: sharedUniforms.uTime.value, seconds };
    }
  };
  let tween = null;
  let cycling = p.state === "cycle";
  pose(valve.turn);
  const baseUpdate = group.updateMatrixWorld.bind(group);
  let lastTime = -1;
  group.updateMatrixWorld = (force) => {
    const time = sharedUniforms.uTime.value;
    if (time !== lastTime) {
      lastTime = time;
      if (tween) {
        cycling = false;
        const k = Math.min(1, (time - tween.start) / Math.max(0.01, tween.seconds));
        valve.turn = tween.from + (tween.to - tween.from) * k;
        if (k >= 1) tween = null;
      } else if (cycling) {
        const u = time % 8 / 8;
        valve.turn = u < 0.4 ? u / 0.4 : u < 0.5 ? 1 : u < 0.9 ? 1 - (u - 0.5) / 0.4 : 0;
      }
      pose(valve.turn);
    }
    baseUpdate(force);
  };
  group.userData.valve = valve;
  group.userData.asset = { id: meta81.id, params: p };
  return group;
}

// src/assets/props/tools/hand-lamp.js
var hand_lamp_exports = {};
__export(hand_lamp_exports, {
  create: () => create82,
  dispose: () => disposeObject,
  meta: () => meta82,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE51 from "three";
var POSES2 = { standing: "Debout (lentille en haut)", lying: "Couch\xE9e au sol", hand: "En main (origine au manche)" };
var STATES9 = { lit: "Allum\xE9e", off: "\xC9teinte" };
var BEAM_LENGTH = 2.6;
var params47 = {
  seed: seedParam("Change la longueur du manche, les bandes de cuir et leur usure, une bague de plus, le crochet du talon."),
  pose: choiceParam("Pose", POSES2, "Debout, couch\xE9e au sol, ou en main : origine au milieu du manche et faisceau vers +z (userData.grip, userData.beamDirection)."),
  state: choiceParam("\xC9tat", STATES9, "Allum\xE9e (lentille vive) ou \xE9teinte (verre sombre)."),
  glow: glowParam("Couleur de la lentille et de sa lumi\xE8re.", { only: ["amber", "cyan"] }),
  halo: choiceParam("Halo", { off: "Sans halo", on: "\xC9claire le d\xE9cor (dans le noir)" }, "Allum\xE9e : \xE9claire le d\xE9cor devant elle dans le noir (une des lumi\xE8res de halo du moteur)."),
  beam: choiceParam("Faisceau", { off: "Sans faisceau", on: "C\xF4ne tram\xE9" }, "Allum\xE9e : un c\xF4ne de lumi\xE8re tram\xE9 de 2,6 m, qui s'efface au loin.")
};
var meta82 = {
  id: "props/tools/hand-lamp",
  name: "Lampe portative",
  nameEn: "Hand lamp",
  category: "props",
  subcategory: "tools",
  description: "Lampe \xE0 main du Complexe : manche gain\xE9 de cuir, bague et t\xEAte de laiton, lentille qui luit en ambre ou en cyan, crochet au talon. Debout, couch\xE9e ou en main (point de prise fourni) ; halo qui \xE9claire le d\xE9cor dans le noir, faisceau tram\xE9 en option. Fiche SAS-16.",
  tags: [
    "lampe portative",
    "lampe torche",
    "lampe",
    "lanterne de main",
    "lentille",
    "faisceau",
    "cuir",
    "laiton",
    "outil",
    "le complexe",
    "complexe",
    "ancien-tech",
    "objet de main",
    "lumi\xE8re",
    "int\xE9rieur",
    "hand lamp",
    "flashlight",
    "lamp",
    "hand lantern",
    "lens",
    "light beam",
    "leather",
    "brass",
    "tool",
    "ancient complex",
    "ancient-tech",
    "handheld",
    "light source",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; debout et couch\xE9e : origine au sol ; en main : origine au milieu du manche, faisceau vers +z",
  footprint: { radius: 0.14, height: 0.26 },
  animated: ["glow"],
  params: params47,
  variants: variantsOf("pose", params47.pose)
};
function create82(given = {}) {
  const p = resolveParams(meta82.params, given);
  const rng = createRng(p.seed * 7919 + 67);
  const lit5 = p.state === "lit";
  const parts = [];
  const handle = rng.range(0.14, 0.18);
  const r = 0.02;
  const tube = (r0, r1, z0, z1, tone, sides = 6) => {
    const g = buildLathe([[0, z0], [r0, z0], [r1, z1], [0, z1]], { segments: sides, axis: "z", facets: true });
    parts.push(withTone(g, tone));
  };
  tube(0.022, 0.022, 0, 0.016, 0.1);
  const hook = ring({ radius: 0.012, height: PX * 0.5, thickness: PX * 0.4, segments: 6 });
  hook.rotateZ(Math.PI / 2);
  hook.rotateY(rng.range(-0.5, 0.5));
  hook.translate(0, 0, -0.012);
  parts.push(withTone(plain(hook), 0.2));
  const bands = rng.int(5, 7);
  const leather = -0.62;
  for (let i = 0; i < bands; i++) {
    const z0 = 0.016 + handle * i / bands, z1 = 0.016 + handle * (i + 1) / bands;
    const wear = rng.chance(0.25) ? 0.12 : 0;
    tube(r, r, z0, z1, leather + (i % 2 ? 0.1 : 0) + wear);
  }
  const z = 0.016 + handle;
  tube(0.026, 0.026, z, z + 0.02, 0.25, 8);
  if (rng.chance(0.5)) {
    const zb = 0.016 + handle * rng.range(0.3, 0.6);
    tube(0.024, 0.024, zb, zb + 0.012, 0.18, 8);
  }
  tube(0.028, 0.05, z + 0.02, z + 0.065, 0.05, 8);
  tube(0.053, 0.053, z + 0.065, z + 0.08, 0.3, 8);
  const lensZ = z + 0.078;
  const total = lensZ + 6e-3;
  const lens = buildLathe([[0, lensZ - 4e-3], [0.042, lensZ - 4e-3], [0.042, lensZ + 4e-3], [0, lensZ + 4e-3]], { segments: 8, axis: "z", facets: true });
  let beamGeometry = null;
  if (lit5 && p.beam === "on") {
    const g = plain(new THREE51.CylinderGeometry(0.62, 0.045, BEAM_LENGTH, 10, 6, true));
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, lensZ + BEAM_LENGTH / 2);
    const pos = g.attributes.position;
    const cover3 = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) cover3[i] = 0.42 * Math.max(0, 1 - (pos.getZ(i) - lensZ) / BEAM_LENGTH) ** 1.4;
    g.setAttribute("aCover", new THREE51.BufferAttribute(cover3, 1));
    beamGeometry = g;
  }
  const place = new THREE51.Matrix4();
  if (p.pose === "standing") {
    place.makeRotationX(-Math.PI / 2);
  } else if (p.pose === "lying") {
    const tilt = Math.atan2(0.053 - 0.022, total);
    place.makeRotationX(-tilt).premultiply(new THREE51.Matrix4().makeTranslation(0, 0.022, -total / 2));
  } else {
    place.makeTranslation(0, 0, -(0.016 + handle / 2));
  }
  const group = new THREE51.Group();
  group.name = meta82.name;
  const bodyGeometry = mergeToned(parts);
  bodyGeometry.applyMatrix4(place);
  const body = new THREE51.Mesh(bodyGeometry, metalMaterial(METALS.blackenedBrass, { id: 21, tone: true }));
  body.name = "body";
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  lens.applyMatrix4(place);
  const lensMaterial = glowMaterial(p.glow, { level: lit5 ? 3 : 0, id: 22 });
  const lensMesh = new THREE51.Mesh(lens, lensMaterial);
  lensMesh.name = "lens";
  group.add(lensMesh);
  if (beamGeometry) {
    beamGeometry.applyMatrix4(place);
    const color = GLOWS[p.glow].ramp[2];
    const beamMesh = new THREE51.Mesh(beamGeometry, createToonMaterial({ ramp: [color, color], steps: [0.5], unlit: true, emissive: 0.01, glow: false, outline: false, dither: true, id: 23 }));
    beamMesh.name = "beam";
    group.add(beamMesh);
  }
  const toPlaced = (v) => v.applyMatrix4(place);
  const lightPoint = toPlaced(new THREE51.Vector3(0, 0, lensZ));
  const beamDirection = toPlaced(new THREE51.Vector3(0, 0, lensZ + 1)).sub(lightPoint).normalize();
  group.userData.grip = toPlaced(new THREE51.Vector3(0, 0, 0.016 + handle / 2));
  group.userData.beamDirection = beamDirection;
  group.userData.lightPoint = lightPoint;
  if (lit5 && p.halo === "on") {
    const halo = createGlowLight();
    lensMaterial.addEventListener("dispose", () => halo.release());
    const color = rgb(GLOWS[p.glow].light);
    const at = lightPoint.clone().addScaledVector(beamDirection, 0.6);
    const world = new THREE51.Vector3();
    const baseUpdate = group.updateMatrixWorld.bind(group);
    group.updateMatrixWorld = (force) => {
      baseUpdate(force);
      halo.set(group.localToWorld(world.copy(at)), color, 2.4, 1.2);
    };
  }
  group.userData.asset = { id: meta82.id, params: p };
  return group;
}

// src/fx/lamp-dust.js
import * as THREE52 from "three";
var COLORS2 = ["#7a3c16", "#c97a2e", "#f2b764"];
var SHADES = [0.15, 0.5, 0.85];
var SPECK = { points: [[-1, -1], [1, -1], [1, 1], [-1, 1]], triangles: [0, 1, 2, 0, 2, 3] };
var TAU3 = Math.PI * 2;
var SIZE3 = 0.032;
function createLampDust(sources, { perLamp = 10, lamps = 6, spread = 0.85, depth = 1.7 } = {}) {
  const rng = createRng(7331);
  const slots = Math.min(lamps, sources.length);
  const grains = [];
  const sprites = [];
  const origin = new THREE52.Vector3();
  for (let s = 0; s < slots; s++) {
    for (let i = 0; i < perLamp; i++) {
      grains.push({
        slot: s,
        angle: rng.range(0, TAU3),
        distance: Math.sqrt(rng.next()) * spread,
        height: rng.range(-depth, 0.25),
        speed: rng.range(0.25, 0.6),
        phase: rng.range(0, TAU3),
        drift: rng.range(0.08, 0.22)
      });
      sprites.push({ position: origin, ...SPECK, size: SIZE3, occlusion: SHADES[rng.int(0, 2)], phase: rng.next(), flex: 1 });
    }
  }
  const geometry = buildSpriteGeometry(sprites.length ? sprites : [{ position: origin, ...SPECK, size: 0 }]);
  const positions = geometry.attributes.position;
  const corners = geometry.attributes.aCorner;
  positions.setUsage(THREE52.DynamicDrawUsage);
  corners.setUsage(THREE52.DynamicDrawUsage);
  const rest = corners.array.slice();
  const material = createToonMaterial({ ramp: COLORS2, steps: [0.33, 0.66], foliage: true, unlit: true, leafShade: [0, 1], twinkle: 0.5, id: 43, outline: false });
  const mesh = new THREE52.Mesh(geometry, material);
  mesh.name = "lamp dust";
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  const order = sources.map((_, i) => i);
  const served = new Array(slots).fill(-1);
  const VERTICES = SPECK.points.length;
  let lastBeat = -1;
  let lastPick = -1;
  return {
    mesh,
    /**
     * @param {THREE.Vector3} focus point regardé
     * @param {THREE.Camera} [camera] en perspective (3e personne), un grain proche garderait sa taille dans le monde
     *   et deviendrait un gros carré : il est réduit pour rester d'un pixel d'art environ.
     */
    update(focus, camera) {
      const beat = sharedUniforms.uTime.value;
      if (beat === lastBeat && !camera?.isPerspectiveCamera) return;
      lastBeat = beat;
      const perspective = Boolean(camera?.isPerspectiveCamera);
      const perMeter = perspective ? 2 * Math.tan(THREE52.MathUtils.degToRad(camera.fov) / 2) / 300 : 0;
      if (Math.floor(beat * 2) !== lastPick) {
        lastPick = Math.floor(beat * 2);
        order.sort((a, b) => {
          const da = sources[a].on === false ? Infinity : sources[a].position.distanceToSquared(focus);
          const db = sources[b].on === false ? Infinity : sources[b].position.distanceToSquared(focus);
          return da - db;
        });
        for (let s = 0; s < slots; s++) {
          const source = sources[order[s]];
          served[s] = source && source.on !== false && source.position.distanceTo(focus) < 16 ? order[s] : -1;
        }
      }
      let vertex = 0;
      for (let g = 0; g < grains.length; g++) {
        const grain = grains[g];
        const index = served[grain.slot];
        const source = index >= 0 ? sources[index] : null;
        const wanted = source ? source.dust ?? perLamp : 0;
        const visible = source && g % perLamp < wanted;
        const a = grain.angle + beat * grain.drift;
        const r = grain.distance * (0.8 + 0.2 * Math.sin(beat * grain.speed + grain.phase));
        const x = source ? source.position.x + Math.cos(a) * r : 0;
        const z = source ? source.position.z + Math.sin(a) * r : 0;
        const y = source ? source.position.y + grain.height + Math.sin(beat * grain.speed * 0.7 + grain.phase * 2) * 0.18 : 0;
        let scale = visible ? 1 : 0;
        if (perspective && visible) {
          const d = Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z);
          scale = Math.min(1, d * perMeter * 0.8 / SIZE3);
        }
        for (let k = 0; k < VERTICES; k++, vertex++) {
          positions.setXYZ(vertex, x, y, z);
          corners.setXYZ(vertex, rest[vertex * 3] * scale, rest[vertex * 3 + 1] * scale, rest[vertex * 3 + 2]);
        }
      }
      positions.needsUpdate = true;
      corners.needsUpdate = true;
    },
    /** Une lampe s'est allumée ou éteinte : refaire le choix tout de suite. */
    refresh() {
      lastPick = -1;
      lastBeat = -1;
    },
    dispose() {
      geometry.dispose();
      material.userData.depthMaterial?.dispose();
      material.dispose();
    }
  };
}

// src/worlds/kit/sky.js
import * as THREE54 from "three";

// src/assets/nature/sky/cloud.js
import * as THREE53 from "three";
var KINDS4 = {
  cumulus: {
    label: "Cumulus",
    ramp: ["#7f8fbf", "#b0bddd", "#e3e8f4", "#fffdf5"],
    puffs: [4, 6],
    radius: [0.2, 0.3],
    squash: 0.9,
    towers: [1, 3],
    depth: 0.75
  },
  stratus: {
    label: "Stratus",
    ramp: ["#8c95bd", "#b9c1dc", "#e0e4ef", "#f8f7f2"],
    puffs: [7, 10],
    radius: [0.1, 0.15],
    squash: 0.62,
    towers: [0, 1],
    depth: 0.45
  },
  storm: {
    label: "Orage",
    ramp: ["#2a2c48", "#43486a", "#646a8c", "#9498b2"],
    puffs: [5, 7],
    radius: [0.2, 0.28],
    squash: 0.95,
    towers: [3, 5],
    depth: 0.85
  }
};
var params48 = {
  seed: seedParam("Change la silhouette : nombre, taille et place des boules, tours qui montent, longueur du nuage."),
  kind: choiceParam("Type", KINDS4, "Cumulus blanc et bomb\xE9, stratus en long banc plat, ou nuage d'orage sombre et haut."),
  size: numberParam("Longueur", 5, 2.5, 9, "Longueur du nuage ; toute la forme garde ses proportions.", { step: 0.5, unit: "m" })
};
var meta83 = {
  id: "nature/sky/cloud",
  name: "Nuage",
  nameEn: "Cloud",
  category: "nature",
  subcategory: "sky",
  description: "Nuage en boules lisses au dessous plat, \xE9clair\xE9 par le soleil et qui projette son ombre. Cumulus, stratus ou nuage d'orage ; la graine change le nombre et la place des boules et des tours.",
  tags: [
    "nuage",
    "ciel",
    "m\xE9t\xE9o",
    "cumulus",
    "stratus",
    "orage",
    "blanc",
    "ombre port\xE9e",
    "ext\xE9rieur",
    "cloud",
    "sky",
    "weather",
    "storm",
    "white",
    "puffy",
    "cast shadow",
    "outdoor",
    "procedural"
  ],
  biomes: ["forest", "meadow", "garden", "village", "desert", "snow", "swamp", "beach", "mountain"],
  version: 1,
  added: "2026-11-16",
  units: "1 unit\xE9 = 1 m\xE8tre (taille de pr\xE9sentation : un monde l'agrandit et le place haut) ; l'origine est au sol, le dessous du nuage flotte \xE0 1,2 m",
  footprint: { radius: 3, height: 4 },
  animated: [],
  params: params48,
  variants: variantsOf("kind", params48.kind)
};

// src/worlds/kit/sky.js
var WORLD_UP = new THREE54.Vector3(0, 1, 0);
function createDaylight({ azimuth = THREE54.MathUtils.degToRad(-17), elevation = THREE54.MathUtils.degToRad(44), mapSize = 1024 } = {}) {
  const light = new THREE54.DirectionalLight(16777215, 1);
  light.castShadow = true;
  light.shadow.mapSize.set(mapSize, mapSize);
  light.shadow.bias = -15e-4;
  light.shadow.normalBias = 0.05;
  const direction = new THREE54.Vector3();
  const right = new THREE54.Vector3();
  const up = new THREE54.Vector3();
  const DISTANCE = 140;
  let radius = 0;
  const daylight = {
    light,
    /** Direction vers l'astre. */
    direction,
    azimuth,
    elevation,
    /** Change la position de l'astre (heure du jour). Angles en radians. */
    setSun(nextAzimuth, nextElevation) {
      daylight.azimuth = nextAzimuth;
      daylight.elevation = nextElevation;
      direction.set(
        Math.sin(nextAzimuth) * Math.cos(nextElevation),
        Math.sin(nextElevation),
        Math.cos(nextAzimuth) * Math.cos(nextElevation)
      );
      right.crossVectors(WORLD_UP, direction).normalize();
      up.crossVectors(direction, right).normalize();
    },
    /**
     * Cadre la carte d'ombre sur un disque de `reach` mètres autour de `target`.
     * @param {THREE.Vector3} target point regardé
     * @param {number} reach rayon à couvrir (m)
     */
    update(target, reach) {
      const wanted = Math.ceil(THREE54.MathUtils.clamp(reach, 16, 90) / 8) * 8;
      const camera = light.shadow.camera;
      if (wanted !== radius) {
        radius = wanted;
        camera.left = -radius;
        camera.right = radius;
        camera.top = radius;
        camera.bottom = -radius;
        camera.near = 1;
        camera.far = DISTANCE * 2.5;
        camera.updateProjectionMatrix();
      }
      const texel = radius * 2 / light.shadow.mapSize.x;
      const x = Math.round(target.dot(right) / texel) * texel;
      const y = Math.round(target.dot(up) / texel) * texel;
      const z = target.dot(direction);
      light.target.position.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(direction, z);
      light.position.copy(light.target.position).addScaledVector(direction, DISTANCE);
      light.target.updateMatrixWorld();
    },
    dispose() {
      light.shadow.map?.dispose();
      light.dispose();
    }
  };
  daylight.setSun(azimuth, elevation);
  return daylight;
}

// src/worlds/ancient-complex-archives.js
import * as THREE63 from "three";

// src/assets/furniture/tables/card-catalogue.js
var card_catalogue_exports = {};
__export(card_catalogue_exports, {
  create: () => create84,
  dispose: () => disposeObject,
  meta: () => meta84,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE55 from "three";
var STATES10 = { tidy: "Rang\xE9", consulted: "Consult\xE9 (tiroirs tir\xE9s, cassettes sur le plateau)", dusty: "Abandonn\xE9 (poussi\xE8re)" };
var LAMPS = { lit: "Allum\xE9e", dim: "En veille", off: "\xC9teinte", none: "Sans lampe" };
var HALOS4 = { off: "Sans halo", on: "\xC9claire le d\xE9cor (dans le noir)" };
var LIVES = { on: "Le pupitre tourne, un tiroir sort de temps en temps", off: "Immobile" };
var SECTORS = 8;
var PER = 3;
var ROWS = [0.34, 0.53];
var FACE_H = 0.15;
var RD = 1.6;
var DEPTH6 = 0.5;
var TRAVEL2 = 0.42;
var TOP3 = 0.98;
var ROT = SECTORS * PER * ROWS.length;
var FIXED7 = 255;
var GLOW_COLORS = [["amber", 2], [DATA_GLOWS.amber, 2], [DATA_GLOWS.cyan, 2], [DATA_GLOWS.green, 2], [DATA_GLOWS.red, 2], ["amber", 0]];
var G_GLYPH = 0;
var G_DIM = 5;
var params49 = {
  seed: seedParam("Change les tiroirs tir\xE9s, le contenu des casiers (couleurs, vides), les tons des dalles et des plaques, les glyphes, la pose de la lampe, le rythme de la vie."),
  state: choiceParam("\xC9tat", STATES10, "Rang\xE9, consult\xE9 (deux ou trois tiroirs tir\xE9s, cassettes et carnet pos\xE9s sur le plateau), ou abandonn\xE9 (poussi\xE8re, lampe \xE9teinte, glyphes \xE9teints, casiers \xE0 moiti\xE9 vides)."),
  lamp: choiceParam("Lampe", LAMPS, "La lampe de lecture articul\xE9e suspendue au-dessus : allum\xE9e, en veille, \xE9teinte, ou pas de lampe (le monde en pose une \xE0 part)."),
  halo: choiceParam("Halo", HALOS4, "La lampe \xE9claire le d\xE9cor autour d'elle dans le noir (une des lumi\xE8res de halo de la sc\xE8ne)."),
  stem: numberParam("Tige", 0.6, 0.2, 4.2, "Longueur de la tige de la lampe, de son attache (2,8 m) au plafond (4,2 m sous la vo\xFBte des Archives).", { step: 0.1, unit: "m" }),
  life: choiceParam("Vie", LIVES, "Le pupitre central tourne d'un cran de temps en temps et un tiroir sort puis rentre ; ou immobile (le sc\xE9nario pilote).")
};
var meta84 = {
  id: "furniture/tables/card-catalogue",
  name: "Meuble-catalogue",
  nameEn: "Card catalogue",
  category: "furniture",
  subcategory: "tables",
  description: "Le meuble-catalogue central des Archives du Complexe (\u2605) : table ronde de \xD8 3,4 m sur socle de pierre fum\xE9e, 48 tiroirs plats \xE0 plaques d'index de laiton, plateau en 8 dalles \xE0 trait de glyphes ambre, pupitre central tournant \xE0 8 casiers de cassettes lumineuses, lampe de lecture articul\xE9e suspendue au-dessus. Rang\xE9, consult\xE9 ou abandonn\xE9 ; le pupitre tourne et les tiroirs sortent seuls, ou au gr\xE9 du sc\xE9nario. Fiche ARC-17.",
  tags: [
    "catalogue",
    "meuble-catalogue",
    "fichier",
    "tiroirs",
    "plaques d'index",
    "pupitre tournant",
    "casiers",
    "cassettes",
    "table ronde",
    "glyphes",
    "pierre fum\xE9e",
    "bronze",
    "archives",
    "le complexe",
    "complexe",
    "ancien-tech",
    "h\xE9ros",
    "pilotable",
    "anim\xE9",
    "int\xE9rieur",
    "card catalogue",
    "index drawers",
    "round table",
    "rotating lectern",
    "pigeonholes",
    "data cassettes",
    "glyphs",
    "smoked stone",
    "archive room",
    "ancient complex",
    "ancient-tech",
    "hero asset",
    "scriptable",
    "animated",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-19",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol au centre ; plateau \xE0 0,98 m, pupitre \xE0 1,6 m, lampe attach\xE9e \xE0 2,8 m",
  footprint: { radius: 2.1, height: 3.2 },
  animated: ["life"],
  params: params49,
  variants: variantsOf("state", params49.state)
};
function create84(given = {}) {
  const p = resolveParams(meta84.params, given);
  const rng = createRng(p.seed * 7919 + 233);
  const dusty = p.state === "dusty";
  const at = (r, a, y) => new THREE55.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
  const stone = [], bronze = [], glow2 = [];
  const sector = Math.PI * 2 / SECTORS;
  const pil = 0.09 / RD;
  const socle = plain(new THREE55.CylinderGeometry(1.48, 1.52, 0.22, 24));
  socle.translate(0, 0.11, 0);
  stone.push([withTone(socle, (x, y, z, nx, ny) => ny > 0.5 ? -0.15 : -0.32), FIXED7]);
  bronze.push([withTone(ring({ radius: RD - 0.04, height: 0.1, y: 0.22, thickness: 0.07, segments: 24 }), -0.1), FIXED7]);
  const core = plain(new THREE55.CylinderGeometry(RD - 0.035, RD - 0.035, 0.42, 24, 1, true));
  core.translate(0, 0.32 + 0.21, 0);
  bronze.push([withTone(core, -0.75), FIXED7]);
  for (let s = 0; s < SECTORS; s++) {
    const a = s * sector;
    const pilaster = buildBlock([0.09, 0.42, 0.07], [0, 0.53, 0]);
    pilaster.rotateY(a).translate(...at(RD + 0.01, a, 0).toArray());
    bronze.push([withTone(pilaster, (x, y, z, nx, ny) => ny > 0.5 ? 0.1 : 0.02), FIXED7]);
    const tag = buildBlock([0.05, 0.04, 0.012], [0, 0.69, 0]);
    tag.rotateY(a).translate(...at(RD + 0.05, a, 0).toArray());
    bronze.push([withTone(tag, 0.5), FIXED7]);
  }
  bronze.push([withTone(ring({ radius: RD - 0.02, height: 0.16, y: 0.72, thickness: 0.06, segments: 24 }), (x, y, z, nx, ny) => ny > 0.5 ? 0.15 : -0.02), FIXED7]);
  const slabs = [];
  for (let s = 0; s < SECTORS; s++) {
    const a0 = s * sector + 4e-3, a1 = (s + 1) * sector - 4e-3;
    const pts = [];
    const segs = 3;
    for (let k = 0; k <= segs; k++) pts.push([Math.sin(a0 + (a1 - a0) * k / segs) * 1.72, Math.cos(a0 + (a1 - a0) * k / segs) * 1.72]);
    for (let k = segs; k >= 0; k--) pts.push([Math.sin(a0 + (a1 - a0) * k / segs) * 0.66, Math.cos(a0 + (a1 - a0) * k / segs) * 0.66]);
    const half2 = (k0, k1) => [...pts.slice(k0, k1 + 1), ...pts.slice(pts.length - 1 - k1, pts.length - k0)];
    const base = rng.range(-0.08, 0.06) + (dusty ? 0.12 : 0);
    slabs.push(base);
    for (const [k0, k1] of [[0, 1], [1, 2], [2, 3]]) {
      stone.push([withTone(buildPrism(half2(k0, k1), TOP3 - 0.1, () => TOP3), (x, y, z, nx, ny) => ny > 0.5 ? base : base - 0.18), FIXED7]);
    }
  }
  bronze.push([withTone(ring({ radius: 0.6, height: 0.13, y: TOP3 - 0.11, thickness: 0.06, segments: 16 }), 0.1), FIXED7]);
  const glyphs = glyphStrip(rng, { length: Math.PI * 2 * 1.56 - 0.1, rows: 2, depth: 6e-3 });
  glyphs.rotateX(-Math.PI / 2);
  bendAroundY(glyphs, 1.6, { concave: false });
  glyphs.translate(0, TOP3 - 2e-3, 0);
  glow2.push([withShade(glyphs, dusty ? G_DIM : G_GLYPH, GLOW_COLORS.length), FIXED7]);
  for (let s = 0; s < SECTORS; s++) {
    const a = s * sector;
    const inlay = buildBlock([PX * 0.6, 6e-3, 1.72 - 0.66 - 0.04], [0, TOP3 + 1e-3, (1.72 + 0.66) / 2]);
    inlay.rotateY(a);
    bronze.push([withTone(inlay, 0.4 - (dusty ? 0.2 : 0)), FIXED7]);
  }
  bronze.push([withTone(ring({ radius: 0.92, height: 6e-3, y: TOP3 - 3e-3, thickness: PX * 0.6, segments: 24 }), 0.35 - (dusty ? 0.2 : 0)), FIXED7]);
  bronze.push([withTone(ring({ radius: 1.72, height: PX * 0.6, y: TOP3 - 0.03, thickness: 6e-3, segments: 24 }), 0.3), FIXED7]);
  const drawerInfo = [];
  const span = (sector - pil) / PER;
  const faceW = 2 * RD * Math.sin(span / 2) - 0.035;
  ROWS.forEach((y0, row) => {
    for (let s = 0; s < SECTORS; s++) {
      for (let i = 0; i < PER; i++) {
        const k = row * SECTORS * PER + s * PER + i;
        const a = s * sector + pil / 2 + (i + 0.5) * span;
        const y = y0 + FACE_H / 2;
        const tone = rng.range(-0.1, 0.04) + (dusty ? 0.08 : 0);
        const parts = [
          withTone(buildBlock([faceW, FACE_H, DEPTH6], [0, y, -DEPTH6 / 2]), (x, py, z, nx, ny, nz) => nz > 0.5 ? tone : tone - 0.25),
          withTone(buildBlock([0.1, 0.035, 0.012], [0, y + 0.035, 6e-3]), rng.range(0.4, 0.55) - (dusty ? 0.15 : 0)),
          // plaque
          withTone(buildBlock([0.08, PX * 0.6, 0.03], [0, y - 0.03, 0.015]), 0.1)
          // poignée
        ];
        for (const g of parts) {
          g.rotateY(a).translate(...at(RD, a, 0).toArray());
          bronze.push([g, k]);
        }
        drawerInfo.push({ angle: a, y, u: 0, tween: null });
      }
    }
  });
  const turntable = plain(new THREE55.CylinderGeometry(0.58, 0.58, 0.04, 16));
  turntable.translate(0, TOP3 + 0.02, 0);
  bronze.push([withTone(turntable, 0.05), ROT]);
  const octo = (r, y0, y1, tone) => {
    const pts = [];
    for (let f = 0; f < 8; f++) pts.push([Math.sin((f + 0.5) * sector) * r, Math.cos((f + 0.5) * sector) * r]);
    bronze.push([withTone(buildPrism(pts, y0, () => y1), tone), ROT]);
  };
  const B0 = TOP3 + 0.04, B1 = 1.42;
  octo(0.46 / Math.cos(sector / 2), B0, B1, -0.6);
  const apo = 0.46;
  const faceWidth = 2 * apo * Math.tan(sector / 2);
  const kinds = [1, 2, 3, 4];
  for (let f = 0; f < 8; f++) {
    const a = f * sector;
    const frame = [
      buildBlock([faceWidth, 0.05, 0.06], [0, B1 - 0.025, 0.03]),
      buildBlock([faceWidth, 0.04, 0.08], [0, B0 + 0.02, 0.04]),
      buildBlock([0.04, B1 - B0, 0.06], [-faceWidth / 2 + 0.02, (B0 + B1) / 2, 0.03]),
      buildBlock([0.04, B1 - B0, 0.06], [faceWidth / 2 - 0.02, (B0 + B1) / 2, 0.03]),
      buildBlock([faceWidth - 0.08, PX * 0.6, 0.04], [0, (B0 + B1) / 2 + 0.02, 0.02])
      // tablette du milieu
    ];
    frame.forEach((g, j) => {
      withTone(g, j === 0 ? 0.12 : j === 4 ? -0.15 : 0);
      g.rotateY(a).translate(...at(apo, a, 0).toArray());
      bronze.push([g, ROT]);
    });
    const plate2 = buildBlock([0.12, 0.03, 0.01], [0, B1 - 0.025, 0.065]);
    plate2.rotateY(a).translate(...at(apo, a, 0).toArray());
    bronze.push([withTone(plate2, 0.5), ROT]);
    for (const [yb, h] of [[B0 + 0.045, 0.1], [(B0 + B1) / 2 + 0.03, 0.1]]) {
      const n = dusty ? rng.int(0, 3) : rng.int(3, 6);
      const color = rng.pick(kinds);
      const quads = [];
      for (let c = 0; c < n; c++) {
        const x = -faceWidth / 2 + 0.07 + c * PX * 1.6 + (c >= 3 ? 0.03 : 0);
        quads.push({ position: [x, yb + h / 2, 0.012], size: [PX * 0.7, h - rng.range(0, 0.03)] });
      }
      if (!quads.length) continue;
      const g = buildQuads(quads);
      g.rotateY(a).translate(...at(apo, a, 0).toArray());
      glow2.push([withShade(g, rng.chance(0.2) ? rng.pick(kinds) : color, GLOW_COLORS.length), ROT]);
    }
  }
  octo(0.52 / Math.cos(sector / 2), B1, B1 + 0.05, 0.12);
  octo(0.3 / Math.cos(sector / 2), B1 + 0.05, B1 + 0.09, -0.05);
  const knob = plain(new THREE55.SphereGeometry(0.07, 8, 5));
  knob.translate(0, B1 + 0.16, 0);
  bronze.push([withTone(knob, 0.45), ROT]);
  const stemK = plain(new THREE55.CylinderGeometry(0.025, 0.035, 0.08, 6));
  stemK.translate(0, B1 + 0.11, 0);
  bronze.push([withTone(stemK, 0.2), ROT]);
  const pulledAtStart = p.state === "consulted" ? [rng.int(0, 47), rng.int(0, 47), ...rng.chance(0.5) ? [rng.int(0, 47)] : []] : dusty ? [rng.int(24, 47)] : [];
  if (p.state === "consulted") {
    const near = drawerInfo[pulledAtStart[0]].angle;
    for (let c = 0; c < rng.int(2, 4); c++) {
      const a2 = near + rng.range(-0.25, 0.25), r = rng.range(1.15, 1.5);
      const cas = buildBlock([0.18, 0.02, 0.1], [0, TOP3 + 0.01, 0]);
      cas.rotateY(rng.range(0, Math.PI)).translate(...at(r, a2, 0).toArray());
      bronze.push([withTone(cas, -0.45), FIXED7]);
      const edge = buildBlock([0.18, 6e-3, 0.012], [0, TOP3 + 0.022, 0.045]);
      edge.rotateY(rng.range(0, Math.PI)).translate(...at(r, a2, 0).toArray());
      glow2.push([withShade(edge, rng.pick(kinds), GLOW_COLORS.length), FIXED7]);
    }
    const a = rng.chance(0.5) ? 0.35 : -0.35;
    const book = [
      withTone(buildBlock([0.34, 0.025, 0.24], [0, TOP3 + 0.0125, 0]), -0.6),
      withTone(buildBlock([0.15, 0.012, 0.21], [-0.08, TOP3 + 0.031, 0], [0, 0, 0.05]), 0.45),
      withTone(buildBlock([0.15, 0.012, 0.21], [0.08, TOP3 + 0.031, 0], [0, 0, -0.05]), 0.4)
    ];
    const spin = rng.range(0, Math.PI);
    for (const g of book) {
      g.rotateY(spin).translate(...at(1.3, near + a, 0).toArray());
      bronze.push([g, FIXED7]);
    }
  }
  const group = new THREE55.Group();
  group.name = meta84.name;
  const order = (list) => [...list.filter(([, k]) => k === FIXED7), ...list.filter(([, k]) => k !== FIXED7)];
  const stoneMesh = new THREE55.Mesh(mergeParts(stone).geometry, stoneMaterial(STONES.smoked, { seed: p.seed, id: 20 }));
  stoneMesh.name = "stone";
  const bronzeMerged = mergeParts(order(bronze));
  const bronzeMesh = new THREE55.Mesh(bronzeMerged.geometry, metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  bronzeMesh.name = "bronze";
  const glowMerged = mergeParts(order(glow2));
  const glowMesh = new THREE55.Mesh(glowMerged.geometry, glowMixMaterial(GLOW_COLORS, { id: 40 }));
  glowMesh.name = "glow";
  for (const mesh of [stoneMesh, bronzeMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  group.add(stoneMesh, bronzeMesh, glowMesh);
  const rigs = [createRigidParts(bronzeMerged.geometry, bronzeMerged.partOf, ROT + 1), createRigidParts(glowMerged.geometry, glowMerged.partOf, ROT + 1)];
  let lamp = null;
  if (p.lamp !== "none") {
    lamp = create72({
      seed: p.seed,
      kind: "reading",
      mount: "hanging",
      state: dusty ? "off" : p.lamp,
      halo: p.halo,
      height: 2.8,
      chain: p.stem
    });
    lamp.name = "lamp";
    group.add(lamp);
  }
  const ease2 = (x) => x * x * (3 - 2 * x);
  const time = () => sharedUniforms.uTime.value;
  const turn = { k: rng.int(0, 7), from: 0, to: 0, start: 0, seconds: 0 };
  turn.from = turn.to = -turn.k * sector;
  let life = p.life === "on";
  let dirty = true;
  const catalogue = {
    drawers: drawerInfo.length,
    /** Centre de la façade du tiroir i (repère de l'asset), pour qu'un personnage s'y place. */
    drawerFront: (i) => at(RD + 0.05, drawerInfo[i].angle, drawerInfo[i].y),
    openness: (i) => drawerInfo[i]?.u ?? 0,
    setDrawer(i, u) {
      const d = drawerInfo[i];
      if (!d) return;
      d.u = THREE55.MathUtils.clamp(u, 0, 1);
      d.tween = null;
      dirty = true;
    },
    slide(i, u, seconds = 1) {
      const d = drawerInfo[i];
      if (!d) return;
      d.tween = { from: d.u, to: THREE55.MathUtils.clamp(u, 0, 1), start: time(), seconds, then: null };
    },
    /** Tourne le pupitre jusqu'au casier k (0..7) face à +z. */
    turnTo(k, seconds = 1.2) {
      const cur = turn.from + (turn.to - turn.from) * ease2(THREE55.MathUtils.clamp((time() - turn.start) / Math.max(1e-3, turn.seconds), 0, 1));
      let target = -((k % 8 + 8) % 8) * sector;
      while (target - cur > Math.PI) target -= Math.PI * 2;
      while (cur - target > Math.PI) target += Math.PI * 2;
      Object.assign(turn, { k: (k % 8 + 8) % 8, from: cur, to: target, start: time(), seconds });
    },
    /** La consultation : le pupitre tourne vers le tiroir i, le tiroir sort, reste, puis rentre. */
    consult(i, seconds = 4) {
      const d = drawerInfo[i];
      if (!d) return;
      catalogue.turnTo(Math.round(-d.angle / sector));
      d.tween = { from: d.u, to: 1, start: time(), seconds: 0.9, then: { to: 0, after: seconds, seconds: 0.9 } };
    },
    setLife(on) {
      life = Boolean(on);
    }
  };
  for (const i of pulledAtStart) catalogue.setDrawer(i, rng.chance(0.5) ? 0.55 : 1);
  const period = rng.range(7, 11);
  const phase = rng.range(0, period);
  let lastBeat = -1;
  const hash = (n) => {
    const x = Math.sin(n * 127.1 + p.seed * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const baseUpdate = group.updateMatrixWorld.bind(group);
  let lastTime = -1;
  let lastAngle = NaN;
  const m = new THREE55.Matrix4();
  group.updateMatrixWorld = (force) => {
    const now = time();
    if (now !== lastTime || dirty) {
      lastTime = now;
      if (life && !dusty) {
        const beat = Math.floor((now + phase) / period);
        if (beat !== lastBeat) {
          if (lastBeat >= 0) {
            if (hash(beat) < 0.5) catalogue.turnTo(turn.k + (hash(beat + 0.5) < 0.5 ? 1 : -1));
            else {
              const i = Math.floor(hash(beat + 0.25) * drawerInfo.length);
              if (drawerInfo[i].u === 0 && !drawerInfo[i].tween) drawerInfo[i].tween = { from: 0, to: 0.6, start: now, seconds: 0.8, then: { to: 0, after: 2.5, seconds: 0.8 } };
            }
          }
          lastBeat = beat;
        }
      }
      drawerInfo.forEach((d, i) => {
        if (d.tween) {
          const k = THREE55.MathUtils.clamp((now - d.tween.start) / d.tween.seconds, 0, 1);
          d.u = d.tween.from + (d.tween.to - d.tween.from) * ease2(k);
          if (k >= 1) {
            const then = d.tween.then;
            d.tween = then ? { from: d.u, to: then.to, start: now + then.after, seconds: then.seconds, then: null } : null;
          }
          dirty = true;
        }
        const out = at(d.u * TRAVEL2, d.angle, 0);
        for (const rig of rigs) rig.matrices[i].makeTranslation(out.x, 0, out.z);
      });
      const tk = THREE55.MathUtils.clamp((now - turn.start) / Math.max(1e-3, turn.seconds), 0, 1);
      const angle = turn.from + (turn.to - turn.from) * ease2(tk);
      for (const rig of rigs) rig.matrices[ROT].copy(m.makeRotationY(angle));
      if (dirty || angle !== lastAngle) {
        lastAngle = angle;
        for (const rig of rigs) rig.apply();
      }
      dirty = false;
    }
    baseUpdate(force);
  };
  group.updateMatrixWorld(true);
  group.userData.catalogue = catalogue;
  group.userData.surface = { height: TOP3, radius: 1.7, inner: 0.66 };
  if (lamp) group.userData.lightPoint = lamp.userData.lightPoint;
  group.userData.asset = { id: meta84.id, params: p };
  return group;
}

// src/assets/buildings/structure/rolling-ladder.js
var rolling_ladder_exports = {};
__export(rolling_ladder_exports, {
  create: () => create85,
  dispose: () => disposeObject,
  meta: () => meta85,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE56 from "three";
var RAILS3 = { on: "Avec son rail (3 m)", off: "Sans rail" };
var PITCH = 0.3;
var HALF2 = 0.27;
var RAIL_Z = 0.1;
var LADDER = 0;
var FIXED8 = 255;
var params50 = {
  seed: seedParam("Change l'inclinaison (9 \xE0 12\xB0), la marche us\xE9e, la place de l'\xE9chelle sur le rail, la patine du laiton."),
  height: numberParam("Hauteur", 5, 2.4, 5, "Hauteur du haut de l'\xE9chelle ; le rail est 0,2 m plus haut (5,2 m pour les rayonnages de 5,5 m).", { step: 0.3, unit: "m" }),
  rail: choiceParam("Rail", RAILS3, "Avec son tron\xE7on de rail de 3 m et ses pattes (pos\xE9 sur la fa\xE7ade du rayonnage), ou l'\xE9chelle seule."),
  slide: numberParam("Position", 0, -1.2, 1.2, "Place de l'\xE9chelle le long du rail (0 : au milieu ; la graine la d\xE9cale un peu). Pilotable : group.userData.ladder.setSlide(x).", { step: 0.1, unit: "m" })
};
var meta85 = {
  id: "buildings/structure/rolling-ladder",
  name: "\xC9chelle roulante",
  nameEn: "Rolling library ladder",
  category: "buildings",
  subcategory: "structure",
  description: "\xC9chelle de biblioth\xE8que des Archives du Complexe : montants de laiton noirci inclin\xE9s, marches plates au pas de 0,30 m, roulettes de fonte au pied, crochets \xE0 galet accroch\xE9s \xE0 un rail de laiton pos\xE9 sur la fa\xE7ade d'un rayonnage. Glisse le long du rail ; donne ses marches pour qu'un personnage y grimpe. Fiche ARC-04.",
  tags: [
    "\xE9chelle",
    "\xE9chelle roulante",
    "biblioth\xE8que",
    "rail",
    "laiton",
    "roulettes",
    "marches",
    "archives",
    "le complexe",
    "complexe",
    "ancien-tech",
    "praticable",
    "pilotable",
    "int\xE9rieur",
    "ladder",
    "rolling ladder",
    "library ladder",
    "guide rail",
    "brass",
    "casters",
    "rungs",
    "archive room",
    "ancient complex",
    "ancient-tech",
    "climbable",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol au pied de la fa\xE7ade du rayonnage (z = 0), au milieu du rail ; l'\xE9chelle avance vers +z",
  footprint: { radius: 1.6, height: 5.25 },
  animated: [],
  params: params50,
  variants: [
    { id: "full", name: "Grande, sur son rail", params: {} },
    { id: "short", name: "Courte (2,4 m)", params: { height: 2.4 } },
    { id: "alone", name: "Sans rail", params: { rail: "off" } }
  ]
};
function create85(given = {}) {
  const p = resolveParams(meta85.params, given);
  const rng = createRng(p.seed * 7919 + 101);
  const H2 = p.height;
  const railY = H2 + 0.2;
  const lean = THREE56.MathUtils.degToRad(rng.range(9, 12));
  const wheelR = 0.05;
  const topZ = RAIL_Z + 0.05;
  const footZ = topZ + (H2 - wheelR) * Math.tan(lean);
  const zAt = (y) => footZ + (topZ - footZ) * (y - wheelR) / (H2 - wheelR);
  const brass2 = [], iron = [];
  for (const s of [-1, 1]) {
    const upright = beam([s * HALF2, wheelR, footZ], [s * HALF2, H2, topZ], 0.06, 0.04, 0, new THREE56.Vector3(1, 0, 0));
    brass2.push([withTone(upright, (x, y) => (y < 0.4 ? -0.12 : 0) - 0.12 * THREE56.MathUtils.smoothstep(y, 2, H2)), LADDER]);
    brass2.push([withTone(buildBlock([0.08, 0.08, 0.1], [s * HALF2, wheelR + 0.04, footZ]), -0.2), LADDER]);
    const wheel = plain(new THREE56.CylinderGeometry(wheelR, wheelR, 0.035, 8));
    wheel.rotateZ(Math.PI / 2);
    wheel.translate(s * HALF2, wheelR, footZ + 0.01);
    iron.push([withTone(wheel, (x, y, z, nx) => Math.abs(nx) > 0.5 ? -0.1 : 0.15), LADDER]);
    const a = new THREE56.Vector3(s * HALF2, H2 - 0.02, topZ);
    const b = new THREE56.Vector3(s * HALF2, railY + 0.07, topZ - 0.01);
    const c = new THREE56.Vector3(s * HALF2, railY + 0.07, RAIL_Z - 0.06);
    const d = new THREE56.Vector3(s * HALF2, railY - 0.03, RAIL_Z - 0.06);
    for (const [u, v] of [[a, b], [b, c], [c, d]]) brass2.push([withTone(beam(u, v, PX * 0.9, PX * 0.9), 0.08), LADDER]);
    const roller = plain(new THREE56.CylinderGeometry(0.035, 0.035, 0.03, 8));
    roller.rotateZ(Math.PI / 2);
    roller.translate(s * HALF2, railY + 0.035 + PX * 0.4, RAIL_Z);
    iron.push([withTone(roller, 0.1), LADDER]);
  }
  const rungs = [];
  for (let y = PITCH; y <= H2 - 0.12; y += PITCH) rungs.push({ y, z: zAt(y) });
  const worn = rng.int(1, Math.max(1, Math.min(rungs.length - 1, 5)));
  rungs.forEach(({ y, z }, i) => {
    const tread = buildBlock([HALF2 * 2 - 0.04, PX * 0.8, 0.09], [0, y, z]);
    brass2.push([withTone(tread, (px, py, pz, nx, ny) => ny > 0.5 ? i === worn ? 0.35 : 0.12 : -0.18), LADDER]);
  });
  const brace = rungs[Math.min(2, rungs.length - 1)];
  brass2.push([withTone(beam([-HALF2, brace.y - 0.25, zAt(brace.y - 0.25) - 0.01], [HALF2, brace.y - 0.02, brace.z - 0.01], PX * 0.6, PX * 0.6), -0.15), LADDER]);
  if (p.rail === "on") {
    const rail = buildBlock([3, PX, PX], [0, railY, RAIL_Z]);
    brass2.push([withTone(rail, (x, y, z, nx, ny) => ny > 0.5 ? 0.2 : -0.05), FIXED8]);
    for (const x of [-1.4, 0, 1.4]) {
      iron.push([withTone(buildBlock([0.05, 0.05, RAIL_Z + 0.02], [x, railY - PX * 0.4, RAIL_Z / 2 - 0.01]), -0.05), FIXED8]);
      iron.push([withTone(buildBlock([0.09, 0.14, 0.02], [x, railY - 0.03, 0.01]), -0.2), FIXED8]);
    }
    for (const x of [-1.5, 1.5]) iron.push([withTone(buildBlock([0.04, 0.07, 0.05], [x, railY, RAIL_Z]), 0.1), FIXED8]);
  }
  const group = new THREE56.Group();
  group.name = meta85.name;
  const brassMerged = mergeParts(brass2);
  const ironMerged = mergeParts(iron);
  const brassMesh = new THREE56.Mesh(brassMerged.geometry, metalMaterial(METALS.blackenedBrass, { id: 30, tone: true }));
  brassMesh.name = "brass";
  const ironMesh = new THREE56.Mesh(ironMerged.geometry, metalMaterial(METALS.castIron, { id: 31, tone: true }));
  ironMesh.name = "iron";
  for (const mesh of [brassMesh, ironMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const rigs = [createRigidParts(brassMerged.geometry, brassMerged.partOf, 1), createRigidParts(ironMerged.geometry, ironMerged.partOf, 1)];
  const ladder = {
    foot: new THREE56.Vector3(0, 0, footZ),
    top: new THREE56.Vector3(0, H2, topZ),
    rungs,
    railY,
    slide: 0,
    setSlide(x) {
      ladder.slide = THREE56.MathUtils.clamp(x, -1.2, 1.2);
      for (const rig of rigs) {
        rig.matrices[LADDER].makeTranslation(ladder.slide, 0, 0);
        rig.apply();
      }
    }
  };
  ladder.setSlide(p.slide + rng.range(-0.25, 0.25));
  group.userData.ladder = ladder;
  group.userData.asset = { id: meta85.id, params: p };
  return group;
}

// src/assets/furniture/seating/bronze-stool.js
var bronze_stool_exports = {};
__export(bronze_stool_exports, {
  create: () => create86,
  dispose: () => disposeObject,
  meta: () => meta86,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE57 from "three";
var MODELS16 = {
  reading: "Lecture (cuir clout\xE9, pieds crois\xE9s)",
  workshop: "Atelier (bois, repose-pieds)"
};
var params51 = {
  seed: seedParam("Change l'\xE9cart et l'orientation des pieds, la hauteur, l'usure du cuir et les clous qui manquent, ou les planches et la fente du bois."),
  model: choiceParam("Mod\xE8le", MODELS16, "Tabouret de lecture des Archives (cuir clout\xE9, trois pieds crois\xE9s) ou d'atelier (assise ronde de bois, repose-pieds).")
};
var meta86 = {
  id: "furniture/seating/bronze-stool",
  name: "Tabouret de bronze",
  nameEn: "Bronze stool",
  category: "furniture",
  subcategory: "seating",
  description: "Tabouret du Complexe sur trois pieds de bronze : tabouret de lecture des Archives \xE0 assise carr\xE9e de cuir goudronn\xE9 bord\xE9e de clous de laiton, pieds crois\xE9s sous l'assise ; ou tabouret d'atelier, plus haut, \xE0 assise ronde de bois noirci et repose-pieds en anneau. Fiches ARC-08, ATE-10.",
  tags: [
    "tabouret",
    "assise",
    "si\xE8ge",
    "trois pieds",
    "bronze",
    "cuir",
    "clous",
    "bois noirci",
    "repose-pieds",
    "lecture",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "mobilier",
    "s'asseoir",
    "int\xE9rieur",
    "stool",
    "seat",
    "tripod",
    "leather",
    "studs",
    "blackened wood",
    "footrest",
    "reading",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "furniture",
    "sit",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-19",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, sous le centre de l'assise ; on s'y assoit face \xE0 +z",
  footprint: { radius: 0.3, height: 0.66 },
  animated: [],
  params: params51,
  variants: variantsOf("model", params51.model)
};
function create86(given = {}) {
  const p = resolveParams(meta86.params, given);
  const rng = createRng(p.seed * 7919 + 211);
  const reading = p.model === "reading";
  const bronze = [], seat = [];
  const H2 = (reading ? 0.48 : 0.65) + rng.int(-1, 1) * 0.03 * (reading ? 0.6 : 1);
  const yaw = rng.range(0, Math.PI * 2 / 3);
  const leg = PX * 0.62;
  if (reading) {
    const S = 0.4, cushion = 0.075, frame = 0.035;
    const frameY = H2 - cushion - frame;
    bronze.push(withTone(buildBlock([S - 0.03, frame, S - 0.03], [0, frameY + frame / 2, 0]), -0.1));
    const wearX = rng.range(-0.06, 0.06), wearZ = rng.range(-0.04, 0.08);
    const wear = rng.range(0.25, 0.45);
    seat.push(withTone(gridBlock([S, cushion, S], [0, H2 - cushion / 2, 0], { cell: 0.07 }), (x, y, z) => {
      if (y < H2 - 0.01) return -0.05;
      return -0.12 + wear * Math.max(0, 1 - Math.hypot((x - wearX) / 0.15, (z - wearZ) / 0.13)) ** 0.9;
    }));
    for (const [w, d, x, z] of [[S, PX * 0.5, 0, S / 2 - PX * 0.25], [S, PX * 0.5, 0, -S / 2 + PX * 0.25], [PX * 0.5, S - PX, S / 2 - PX * 0.25, 0], [PX * 0.5, S - PX, -S / 2 + PX * 0.25, 0]]) {
      seat.push(withTone(buildBlock([w, 0.012, d], [x, H2 + 6e-3, z]), 0.1));
    }
    const nails = 5;
    for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      for (let i = 0; i < nails; i++) {
        if (rng.chance(0.14)) continue;
        const t = -S / 2 + (i + 0.5) * S / nails;
        const x = nx ? nx * (S / 2 + 4e-3) : t, z = nz ? nz * (S / 2 + 4e-3) : t;
        const size = [nx ? 8e-3 : PX * 0.55, PX * 0.55, nz ? 8e-3 : PX * 0.55];
        bronze.push(withTone(buildBlock(size, [x, H2 - cushion * 0.45, z]), 0.55));
      }
    }
    const splay = rng.range(0.16, 0.2);
    const top = 0.14;
    const cross = frameY * (splay / (splay + top));
    for (let i = 0; i < 3; i++) {
      const a = yaw + i * Math.PI * 2 / 3;
      const c = Math.cos(a), s = Math.sin(a);
      const from = [c * top, frameY + 5e-3, s * top];
      const to = [-c * splay, 0.018, -s * splay];
      bronze.push(withTone(beam(from, to, leg, leg, a), i % 2 ? 0.05 : -0.05));
      bronze.push(withTone(buildBlock([0.05, 0.02, 0.05], [to[0], 0.01, to[2]], [0, -a, 0]), -0.15));
    }
    bronze.push(withTone(plain(new THREE57.CylinderGeometry(0.035, 0.035, 0.06, 8)).translate(0, cross, 0), 0.25));
  } else {
    const R3 = 0.175, thick = 0.05;
    const planks = rng.int(2, 3);
    const cut2 = rng.range(0, Math.PI);
    const dir = new THREE57.Vector2(Math.cos(cut2), Math.sin(cut2));
    const crack = rng.chance(0.5) ? rng.int(0, planks - 1) : -1;
    const plankTone = Array.from({ length: planks }, () => rng.range(-0.1, 0.1));
    const disc = buildLathe([[0, H2 - thick], [R3, H2 - thick], [R3, H2 - thick * 0.25], [R3 - 0.012, H2], [0, H2]], { segments: 14, facets: true });
    seat.push(withTone(disc, (x, y, z) => {
      const u = (x * dir.x + z * dir.y) / (2 * R3) + 0.5;
      const k = Math.min(planks - 1, Math.floor(u * planks));
      const joint = Math.abs(u * planks - Math.round(u * planks)) < 0.05 && Math.round(u * planks) % planks !== 0;
      let t = plankTone[k] + (y > H2 - 5e-3 ? 0.05 : -0.08);
      if (joint) t -= 0.6;
      return t;
    }));
    for (let k = 1; k < planks; k++) {
      const off = -R3 + 2 * R3 * k / planks;
      const half2 = Math.sqrt(Math.max(0, R3 * R3 - off * off)) - 0.01;
      seat.push(withTone(buildBlock([2 * half2, 4e-3, PX * 0.35], [dir.x * off, H2 + 2e-3, dir.y * off], [0, -cut2 + Math.PI / 2, 0]), -0.75));
    }
    if (crack >= 0) {
      const off = -R3 + 2 * R3 * (crack + 0.5) / planks + rng.range(-0.02, 0.02);
      const len = rng.range(0.08, 0.14);
      seat.push(withTone(buildBlock([len, 4e-3, PX * 0.3], [dir.x * off + dir.y * 0.04, H2 + 2e-3, dir.y * off - dir.x * 0.04], [0, -cut2 + Math.PI / 2, 0]), -0.6));
    }
    bronze.push(withTone(plain(new THREE57.CylinderGeometry(0.09, 0.09, 0.03, 9)).translate(0, H2 - thick - 0.015, 0), -0.1));
    const splay = rng.range(0.21, 0.26);
    const topR = 0.07;
    const footY = 0.25 + rng.range(-0.02, 0.03);
    const legAt = (a, y) => {
      const t = y / (H2 - thick - 0.03);
      const r = splay + (topR - splay) * t;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    };
    for (let i = 0; i < 3; i++) {
      const a = yaw + i * Math.PI * 2 / 3;
      bronze.push(withTone(beam(legAt(a, 0.015), legAt(a, H2 - thick - 0.03), leg, leg, -a), i % 2 ? 0.05 : -0.05));
      const foot = legAt(a, 0.01);
      bronze.push(withTone(buildBlock([0.05, 0.02, 0.05], [foot[0], 0.01, foot[2]], [0, -a, 0]), -0.15));
    }
    const rr = Math.hypot(legAt(0, footY)[0], legAt(0, footY)[2]);
    bronze.push(withTone(ring({ radius: rr - PX * 0.3, height: PX * 0.55, y: footY - PX * 0.27, thickness: PX * 0.6, segments: 12 }), (x, y) => y > footY ? 0.3 : 0.05));
  }
  const group = new THREE57.Group();
  group.name = meta86.name;
  const bronzeMesh = new THREE57.Mesh(mergeToned(bronze), metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  bronzeMesh.name = "frame";
  const seatMaterial = reading ? createToonMaterial({ ramp: FABRICS.tarredLeather.ramp, ink: FABRICS.tarredLeather.ink, steps: [0.3, 0.55, 0.8], tone: true, crease: true, id: 31 }) : createToonMaterial({ ramp: WOODS.blackenedOak.ramp, ink: WOODS.blackenedOak.ink, steps: [0.3, 0.52, 0.78], tone: true, crease: true, id: 31 });
  const seatMesh = new THREE57.Mesh(mergeToned(seat), seatMaterial);
  seatMesh.name = "seat";
  for (const mesh of [bronzeMesh, seatMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.userData.seats = [{ position: new THREE57.Vector3(0, H2, 0), facing: new THREE57.Vector3(0, 0, 1) }];
  group.userData.asset = { id: meta86.id, params: p };
  return group;
}

// src/assets/furniture/storage/display-case.js
var display_case_exports = {};
__export(display_case_exports, {
  create: () => create87,
  dispose: () => disposeObject,
  meta: () => meta87,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE58 from "three";
var MODELS17 = {
  conservation: "De conservation (Archives, 1,2 m)",
  specimen: "Cuve \xE0 \xE9chantillon (salle 6)"
};
var CONTENTS2 = { tablet: "Tablette grav\xE9e", rolls: "Rouleaux-bandes", empty: "Vide" };
var WALL2 = 0.36;
var LIQUID = 0.48;
var params52 = {
  seed: seedParam("Change le contenu et sa disposition, les glyphes de la tablette, le niveau du liquide, la forme du fruit, l'aiguille du cadran, les tons de la pierre."),
  model: choiceParam("Mod\xE8le", MODELS17, "Vitrine de conservation des Archives, ou cuve \xE0 \xE9chantillon de la salle de l'Arbre de M\xE9moire."),
  content: choiceParam("Contenu", CONTENTS2, "Vitrine de conservation : une tablette grav\xE9e sur son lutrin, des rouleaux-bandes, ou rien."),
  count: numberParam("Cuves", 1, 1, 4, "Cuve \xE0 \xE9chantillon : nombre de cuves en rang (4 sur la table de la salle 6).", { step: 1 })
};
var meta87 = {
  id: "furniture/storage/display-case",
  name: "Vitrine",
  nameEn: "Display case",
  category: "furniture",
  subcategory: "storage",
  description: "Vitrine du Complexe au verre tram\xE9 (on voit au travers) : vitrine de conservation des Archives sur pi\xE8tement de pierre fum\xE9e, caisson au dessus bomb\xE9 cercl\xE9 de bronze, cadran d'hygrom\xE9trie, tablette grav\xE9e ou rouleaux-bandes sur un feutre ; ou cuve \xE0 \xE9chantillon de la salle 6, un fruit de cristal qui luit dans un liquide clair, seule ou en rang. Fiches ARC-15, E6-06.",
  tags: [
    "vitrine",
    "cuve",
    "bocal",
    "verre",
    "verre tram\xE9",
    "caisson bomb\xE9",
    "pierre fum\xE9e",
    "bronze",
    "cadran",
    "hygrom\xE9trie",
    "tablette grav\xE9e",
    "rouleaux",
    "\xE9chantillon",
    "fruit de cristal",
    "liquide",
    "mus\xE9e",
    "le complexe",
    "complexe",
    "ancien-tech",
    "rangement",
    "lumineux",
    "int\xE9rieur",
    "display case",
    "showcase",
    "specimen jar",
    "glass",
    "dithered glass",
    "domed lid",
    "smoked stone",
    "dial",
    "hygrometer",
    "engraved tablet",
    "scrolls",
    "crystal fruit",
    "liquid",
    "museum",
    "ancient complex",
    "ancient-tech",
    "storage",
    "glowing",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-19",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre (vitrine) ou sous le rang de cuves (\xE0 poser sur une table) ; face avant vers +z",
  footprint: { radius: 0.75, height: 1 },
  animated: [],
  params: params52,
  variants: [
    { id: "tablet", name: "Conservation, tablette", params: {} },
    { id: "rolls", name: "Conservation, rouleaux", params: { content: "rolls" } },
    { id: "specimen", name: "Cuve \xE0 \xE9chantillon", params: { model: "specimen" } },
    { id: "specimens", name: "Rang de 4 cuves", params: { model: "specimen", count: 4 } }
  ]
};
function cover2(geometry, value) {
  const n = geometry.attributes.position.count;
  geometry.setAttribute("aCover", new THREE58.BufferAttribute(new Float32Array(n).fill(value), 1));
  return geometry;
}
function create87(given = {}) {
  const p = resolveParams(meta87.params, given);
  const rng = createRng(p.seed * 7919 + 607);
  const group = new THREE58.Group();
  group.name = meta87.name;
  if (p.model === "specimen") buildSpecimens(group, p, rng);
  else buildConservation(group, p, rng);
  group.userData.asset = { id: meta87.id, params: p };
  return group;
}
function buildConservation(group, p, rng) {
  const stone = [], metal = [], glass = [];
  const W4 = 1.2, D2 = 0.8;
  const tray = 0.62;
  const t = rng.range(-0.06, 0.06);
  stone.push(withTone(buildBlock([W4 - 0.16, 0.08, D2 - 0.16], [0, 0.04, 0]), t - 0.35));
  for (const s of [-1, 1]) {
    stone.push(withTone(gridBlock([0.22, tray - 0.18, D2 - 0.22], [s * (W4 / 2 - 0.2), 0.08 + (tray - 0.18) / 2, 0], { cell: 0.12 }), (x, y) => t - 0.08 + (y < 0.2 ? -0.1 : 0)));
  }
  stone.push(withTone(buildBlock([W4 - 0.5, 0.06, 0.1], [0, 0.26, 0]), t - 0.2));
  stone.push(withTone(gridBlock([W4, 0.1, D2], [0, tray - 0.05, 0], { cell: 0.12 }), (x, y, z, nx, ny) => t + (ny > 0.5 ? -0.1 : 0.05)));
  stone.push(withTone(buildBlock([W4 - 0.14, 0.012, D2 - 0.14], [0, tray + 6e-3, 0]), -0.8));
  const dx = rng.range(0.25, 0.4) * (rng.chance(0.5) ? 1 : -1);
  const d = dial({ radius: PX * 1.1, position: [dx, tray - 0.05, D2 / 2 + 2e-3], normal: [0, 0, 1], ticks: 6, needle: rng.range(-1.4, 1.4) });
  metal.push(withTone(d.face, 0.45), withTone(d.marks, -0.8));
  metal.push(withTone(buildBlock([0.16, 0.02, 6e-3], [dx, tray - 0.085, D2 / 2 + 3e-3]), 0.2));
  const gw = W4 - 0.1, gd = D2 - 0.1;
  const wallH = 0.2, sag = 0.14;
  const y0 = tray + 0.012, y1 = y0 + wallH;
  for (const s of [-1, 1]) {
    metal.push(withTone(buildBlock([gw + 0.03, 0.035, 0.03], [0, y0 + 0.0175, s * gd / 2]), -0.55));
    metal.push(withTone(buildBlock([0.03, 0.035, gd + 0.03], [s * gw / 2, y0 + 0.0175, 0]), -0.55));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) metal.push(withTone(buildBlock([0.028, wallH, 0.028], [sx * gw / 2, y0 + wallH / 2, sz * gd / 2]), 0.05));
  const facets = 4;
  const R3 = (sag * sag + (gd / 2) ** 2) / (2 * sag);
  const half2 = Math.asin(gd / 2 / R3);
  const arc = [];
  for (let i = 0; i <= facets; i++) {
    const a = -half2 + 2 * half2 * i / facets;
    arc.push([Math.sin(a) * R3, y1 - (R3 - sag) + Math.cos(a) * R3 - (Math.cos(half2) * R3 - (R3 - sag))]);
  }
  for (let i = 0; i < facets; i++) {
    const [za, ya] = arc[i], [zb, yb] = arc[i + 1];
    const len = Math.hypot(zb - za, yb - ya);
    const angle = Math.atan2(yb - ya, zb - za);
    const pane = buildBlock([gw, 6e-3, len], [0, (ya + yb) / 2, (za + zb) / 2], [-angle, 0, 0]);
    glass.push(cover2(pane, WALL2));
    for (const x of [-gw / 2, 0, gw / 2]) {
      if (x === 0 && i % 2) continue;
      metal.push(withTone(beam([x, ya + 8e-3, za], [x, yb + 8e-3, zb], 0.024, 0.02), x === 0 ? -0.05 : 0.15));
    }
  }
  metal.push(withTone(beam([-gw / 2, arc[facets / 2][1] + 0.012, 0], [gw / 2, arc[facets / 2][1] + 0.012, 0], 0.022, 0.022), 0.3));
  for (const s of [-1, 1]) {
    const pts = [];
    const pos = [];
    for (let i = 0; i < facets; i++) {
      const [za, ya] = arc[i], [zb, yb] = arc[i + 1];
      pts.push([s * gw / 2, y1, 0], [s * gw / 2, ya, za], [s * gw / 2, yb, zb]);
    }
    for (const q of pts) pos.push(...q);
    const g = new THREE58.BufferGeometry();
    g.setAttribute("position", new THREE58.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("normal", new THREE58.BufferAttribute(new Float32Array(pos.length).map((_, k) => k % 3 === 0 ? s : 0), 3));
    plain(g);
    if (s < 0) g.index.array.reverse();
    glass.push(cover2(g, WALL2));
  }
  glass.push(cover2(buildQuads([
    { position: [0, y0 + wallH / 2, gd / 2], size: [gw, wallH], normal: [0, 0, 1] },
    { position: [0, y0 + wallH / 2, -gd / 2], size: [gw, wallH], normal: [0, 0, -1] },
    { position: [gw / 2, y0 + wallH / 2, 0], size: [gd, wallH], normal: [1, 0, 0] },
    { position: [-gw / 2, y0 + wallH / 2, 0], size: [gd, wallH], normal: [-1, 0, 0] }
  ]), WALL2));
  const floor = tray + 0.012;
  if (p.content === "tablet") {
    const tx = rng.range(-0.15, 0.15), yaw = rng.range(-0.25, 0.25);
    const tilt = 0.55;
    const tw = rng.range(0.38, 0.48), th = rng.range(0.24, 0.3);
    const m = new THREE58.Matrix4().makeTranslation(tx, floor, 0).multiply(new THREE58.Matrix4().makeRotationY(yaw));
    const stand = [buildBlock([tw * 0.7, 0.03, 0.2], [0, 0.015, -0.02]), beam([0, 0.03, -0.1], [0, 0.03 + Math.cos(tilt) * th * 0.6, -0.1 - Math.sin(tilt) * th * 0.3], 0.04, 0.03)];
    for (const g of stand) metal.push(withTone(g.applyMatrix4(m), -0.1));
    const pose = new THREE58.Matrix4().makeTranslation(0, 0.03 + Math.cos(tilt) * th / 2, 0.02 - Math.sin(tilt) * th / 2).multiply(new THREE58.Matrix4().makeRotationX(-tilt));
    const slab = buildBlock([tw, th, 0.035]).applyMatrix4(pose).applyMatrix4(m);
    stone.push(withTone(slab, (x, y, z, nx, ny, nz) => 0.35 + (nz > 0.3 ? 0.1 : -0.15)));
    const marks = [];
    for (let row = 0; row < 3; row++) {
      let x = -tw / 2 + 0.05;
      while (x < tw / 2 - 0.06) {
        const w = rng.chance(0.3) ? PX * 0.4 : rng.range(0.03, 0.07);
        if (rng.chance(0.85)) marks.push({ position: [x + w / 2, th / 2 - 0.06 - row * 0.075, 0.0185], size: [w, rng.chance(0.4) ? PX * 0.8 : PX * 0.4], normal: [0, 0, 1], tone: -1 });
        x += w + 0.025;
      }
    }
    stone.push(buildQuads(marks).applyMatrix4(pose).applyMatrix4(m));
  } else if (p.content === "rolls") {
    const n = rng.int(2, 4);
    for (let i = 0; i < n; i++) {
      const z = -gd / 2 + 0.12 + i * (gd - 0.24) / Math.max(1, n - 1) + rng.range(-0.02, 0.02);
      const x = rng.range(-0.15, 0.15), r = rng.range(0.035, 0.05), len = rng.range(0.32, 0.42);
      const coil = plain(new THREE58.CylinderGeometry(r, r, len, 10)).rotateZ(Math.PI / 2).translate(x, floor + 0.02 + r, z);
      metal.push(withTone(coil, (xx) => 0.2 + (Math.abs((xx - x) / (PX * 2) % 1) < 0.2 ? -0.3 : 0)));
      for (const s of [-1, 1]) {
        const cap = plain(new THREE58.CylinderGeometry(r + 0.012, r + 0.012, 0.016, 8)).rotateZ(Math.PI / 2).translate(x + s * (len / 2 + 8e-3), floor + 0.02 + r, z);
        stone.push(withTone(cap, -0.3));
        stone.push(withTone(buildBlock([0.05, 0.02, 0.06], [x + s * len * 0.3, floor + 0.01, z]), -0.45));
      }
      if (i === 0) {
        const tail = rng.range(0.15, 0.25);
        metal.push(withTone(buildBlock([len - 0.04, 4e-3, tail], [x, floor + 4e-3, z + r + tail / 2]), 0.1));
        const strokes = [];
        for (let k = 0; k < 3; k++) strokes.push({ position: [x + rng.range(-0.05, 0.05), floor + 65e-4, z + r + 0.04 + k * (tail - 0.06) / 3], size: [len * 0.5, PX * 0.45], normal: [0, 1, 0], tone: -0.9 });
        metal.push(buildQuads(strokes));
      }
    }
  }
  const stoneMesh = new THREE58.Mesh(mergeToned(stone), stoneMaterial(STONES.smoked, { seed: rng.int(0, 96), id: 20 }));
  stoneMesh.name = "stone";
  const metalMesh = new THREE58.Mesh(mergeToned(metal), metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  metalMesh.name = "bronze";
  for (const mesh of [stoneMesh, metalMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.add(glassMesh(glass));
  group.userData.surface = { y: floor, size: [gw - 0.06, gd - 0.06] };
}
function buildSpecimens(group, p, rng) {
  const metal = [], glass = [], glow2 = [];
  const n = Math.round(p.count);
  const spacing = 0.3;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * spacing;
    const r = 0.12, base = 0.05, h = 0.48;
    const foot = plain(new THREE58.CylinderGeometry(r + 0.02, r + 0.03, base, 12)).translate(x, base / 2, 0);
    metal.push(withTone(foot, (xx, y, z, nx, ny) => ny > 0.5 ? 0.1 : -0.1));
    const lid = plain(new THREE58.CylinderGeometry(r + 0.015, r + 0.015, 0.035, 12)).translate(x, base + h + 0.0175, 0);
    metal.push(withTone(lid, (xx, y, z, nx, ny) => ny > 0.5 ? 0.15 : 0));
    metal.push(withTone(plain(new THREE58.CylinderGeometry(0.02, 0.025, 0.03, 6)).translate(x, base + h + 0.05, 0), 0.3));
    metal.push(withTone(buildQuads([{ position: [x, base * 0.5, r + 0.026], size: [0.1, 0.03], normal: [0, 0.2, 1] }]), 0.7));
    const level = rng.range(0.55, 0.85) * h;
    const liquid = plain(new THREE58.CylinderGeometry(r - 8e-3, r - 8e-3, level, 12)).translate(x, base + level / 2, 0);
    glass.push(cover2(withTone(liquid, (xx, y, z, nx, ny) => ny > 0.5 ? 0.25 : -0.2), LIQUID));
    const wall = plain(new THREE58.CylinderGeometry(r, r, h, 14, 1, true)).translate(x, base + h / 2, 0);
    glass.push(cover2(withTone(wall, 0.1), WALL2));
    const fy = base + rng.range(0.16, 0.24);
    const len = rng.range(0.12, 0.17);
    const dir = new THREE58.Vector3(rng.range(-0.25, 0.25), 1, rng.range(-0.25, 0.25)).normalize();
    glow2.push(plain(buildGem({ length: len, radius: len * rng.range(0.32, 0.42), sides: rng.int(5, 6), waist: rng.range(0.38, 0.5), position: new THREE58.Vector3(x, fy, 0), direction: dir, spin: rng.range(0, 1) })));
    if (rng.chance(0.4)) {
      const l2 = len * 0.5;
      glow2.push(plain(buildGem({ length: l2, radius: l2 * 0.4, sides: 5, position: new THREE58.Vector3(x + rng.range(-0.05, 0.05), fy + len * 0.5, rng.range(-0.04, 0.04)), direction: new THREE58.Vector3(rng.range(-0.6, 0.6), 1, 0.2).normalize() })));
    }
    metal.push(withTone(beam([x, base, 0], [x, fy - len * 0.4, 0], 0.016, 0.016), -0.2));
  }
  const metalMesh = new THREE58.Mesh(mergeToned(metal), metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  metalMesh.name = "bronze";
  metalMesh.castShadow = true;
  metalMesh.receiveShadow = true;
  const fruit = new THREE58.Mesh(mergeToned(glow2), glowMaterial("cyan", { level: 3, id: 40 }));
  fruit.name = "fruit";
  group.add(metalMesh, fruit, glassMesh(glass));
  group.userData.surface = null;
}
function glassMesh(parts) {
  const mesh = new THREE58.Mesh(
    mergeToned(parts),
    createToonMaterial({ ramp: GLASSES.clear.ramp, ink: GLASSES.clear.ink, steps: [0.25, 0.5, 0.8], tone: true, dither: true, outline: false, id: 32 })
  );
  mesh.name = "glass";
  mesh.receiveShadow = true;
  return mesh;
}

// src/assets/furniture/storage/drawer-archive.js
var drawer_archive_exports = {};
__export(drawer_archive_exports, {
  create: () => create88,
  dispose: () => disposeObject,
  meta: () => meta88,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE59 from "three";
var DRAWERS = { few: "Quelques tiroirs sortis", closed: "Tous ferm\xE9s", many: "Beaucoup de tiroirs sortis" };
var GEARS = { on: "Rouages qui tournent", off: "Rouages \xE0 l'arr\xEAt" };
var DEPTH7 = 0.8;
var PLINTH = 0.3;
var FRIEZE = 0.44;
var CORNICE = 0.12;
var SIDE = 0.07;
var POOL = 6;
var TRAVEL3 = 0.7;
var FIXED9 = 255;
var params53 = {
  seed: seedParam("Change les tiroirs sortis, les tons des colonnes, les tiroirs plus clairs ou plus sombres, la place et la taille des rouages, leur cadence."),
  width: numberParam("Largeur", 3, 1, 3, "Largeur du rayonnage (une colonne de tiroirs par 0,25 m ; 3 m = 12 colonnes).", { step: 0.25, unit: "m" }),
  height: numberParam("Hauteur", 5.5, 2, 5.5, "Hauteur totale, corniche comprise (5,5 m = 23 rang\xE9es ; les rangs hauts se lisent depuis la mezzanine).", { step: 0.1, unit: "m" }),
  drawers: choiceParam("Tiroirs", DRAWERS, "Tous ferm\xE9s, quelques-uns sortis (entrouverts de 0,3 m ou ouverts de 0,7 m), ou beaucoup. Pilotable : group.userData.archive."),
  gears: choiceParam("Rouages", GEARS, "Les rouages de la frise avancent d'une dent de temps en temps, ou restent immobiles."),
  glow: glowParam("Couleur des tranches de cassettes, dans les tiroirs ouverts.", { only: ["amber", "cyan"] })
};
var meta88 = {
  id: "furniture/storage/drawer-archive",
  name: "Rayonnage \xE0 tiroirs",
  nameEn: "Drawer archive",
  category: "furniture",
  subcategory: "storage",
  description: "Rayonnage monumental des Archives du Complexe : ossature de bronze sur plinthe de basalte, fa\xE7ade en grille de petits tiroirs \xE0 cassettes (12 \xD7 23 pour 3 \xD7 5,5 m), poign\xE9es d'un pixel, frise de rouages qui tournent d'une dent par \xE0-coups sous la corniche. Quelques tiroirs sortis montrent leurs cassettes de verre \xE0 la tranche lumineuse ; la sc\xE8ne peut en tirer d'autres. Fiches ARC-01, ARC-02.",
  tags: [
    "rayonnage",
    "tiroirs",
    "archives",
    "cassettes",
    "classeur",
    "rouages",
    "engrenages",
    "bronze",
    "basalte",
    "biblioth\xE8que",
    "le complexe",
    "complexe",
    "ancien-tech",
    "rangement",
    "anim\xE9",
    "pilotable",
    "int\xE9rieur",
    "drawer cabinet",
    "filing",
    "archive",
    "data cassettes",
    "gears",
    "clockwork",
    "patinated bronze",
    "black basalt",
    "library",
    "ancient complex",
    "ancient-tech",
    "storage",
    "animated",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au milieu du dos (le mur est en z = 0, la fa\xE7ade regarde +z)",
  footprint: { radius: 2, height: 5.5 },
  animated: ["gears", "drawers"],
  params: params53,
  variants: [
    { id: "monumental", name: "Monumental (3 \xD7 5,5 m)", params: {} },
    { id: "low", name: "Bas (2 \xD7 2,4 m)", params: { width: 2, height: 2.4, drawers: "many" } },
    { id: "closed", name: "Tous ferm\xE9s", params: { drawers: "closed" } }
  ]
};
function create88(given = {}) {
  const p = resolveParams(meta88.params, given);
  const rng = createRng(p.seed * 7919 + 61);
  const W4 = p.width, H2 = p.height, D2 = DEPTH7;
  const bronze = [];
  const glow2 = [];
  const add = (g, tone = 0, part = FIXED9) => bronze.push([withTone(g, tone), part]);
  const gridY0 = PLINTH + 0.05;
  const gridY1 = H2 - CORNICE - FRIEZE - 0.04;
  const gridH = gridY1 - gridY0;
  const innerW = W4 - 2 * SIDE;
  const cols = Math.max(2, Math.round(innerW / 0.24));
  const rows = Math.max(3, Math.round(gridH / 0.198));
  const pitchX = innerW / cols, pitchY = gridH / rows;
  const soot2 = (y) => -0.22 * THREE59.MathUtils.smoothstep(y, H2 * 0.45, H2);
  for (const s of [-1, 1]) {
    const side = buildBlock([SIDE, H2 - PLINTH + 0.02, D2 + 0.02], [s * (W4 / 2 - SIDE / 2), (H2 + PLINTH) / 2 - 0.01, (D2 + 0.02) / 2]);
    add(withTone(side, (x, y, z, nx) => (Math.abs(nx) > 0.5 ? -0.1 : 0.05) + soot2(y)));
    add(rivetRow([s * (W4 / 2 - SIDE / 2), PLINTH + 0.25, D2 + 0.025], [s * (W4 / 2 - SIDE / 2), H2 - 0.3, D2 + 0.025], { spacing: 0.4, size: PX * 0.7 }), 0.3);
  }
  add(buildBlock([innerW, H2 - PLINTH, 0.03], [0, (H2 + PLINTH) / 2, 0.015]), -0.5);
  add(buildBlock([W4 + 0.1, CORNICE, D2 + 0.1], [0, H2 - CORNICE / 2, (D2 + 0.1) / 2]), (x, y, z, nx, ny) => ny > 0.5 ? -0.1 : 0.12);
  add(buildBlock([W4 + 0.04, PX, D2 + 0.05], [0, H2 - CORNICE - PX / 2, (D2 + 0.05) / 2]), -0.35);
  const fy0 = H2 - CORNICE - FRIEZE, fy1 = H2 - CORNICE - PX;
  add(buildBlock([innerW, FRIEZE, 0.03], [0, (fy0 + fy1) / 2, D2 - 0.1]), -0.8);
  add(buildBlock([innerW, 0.05, 0.08], [0, fy0 + 0.025, D2 - 0.04]), (x, y) => 0.08 + soot2(y));
  add(buildBlock([innerW, 0.04, 0.06], [0, gridY0 - 0.02, D2 - 0.03]), 0.05);
  add(buildBlock([innerW, gridH, 0.03], [0, (gridY0 + gridY1) / 2, D2 - 0.045]), -0.75);
  const colTone = Array.from({ length: cols }, () => rng.range(-0.07, 0.07));
  const fronts = [];
  const cellQuad = /* @__PURE__ */ new Map();
  const fw = pitchX - PX, fh = pitchY - PX * 0.8;
  const zFront = D2 - 0.012;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = -innerW / 2 + (c + 0.5) * pitchX, y = gridY0 + (r + 0.5) * pitchY;
      const odd = rng.next();
      const tone = colTone[c] + (odd < 0.04 ? -0.18 : odd > 0.95 ? 0.14 : rng.range(-0.04, 0.04)) + soot2(y);
      cellQuad.set(`${c},${r}`, fronts.length);
      fronts.push({ position: [x, y, zFront], size: [fw, fh], tone });
      fronts.push({ position: [x, y - fh * 0.12, zFront + 6e-3], size: [PX * 1.1, PX * 0.7], tone: 0.5 + soot2(y) * 0.5 });
    }
  }
  const frontStart = bronze.reduce((n, [g]) => n + g.attributes.position.count, 0);
  bronze.push([buildQuads(fronts), FIXED9]);
  for (let c = 4; c < cols; c += 4) {
    add(buildBlock([PX * 1.2, gridH, 0.04], [-innerW / 2 + c * pitchX, (gridY0 + gridY1) / 2, D2 - 0.02]), (x, y) => 0.12 + soot2(y));
  }
  for (let r = 6; r < rows; r += 6) {
    add(buildBlock([innerW, PX * 0.9, 0.035], [0, gridY0 + r * pitchY, D2 - 0.018]), (x, y) => 0.02 + soot2(y));
  }
  const dw = pitchX - PX * 1.15, dh = pitchY - PX;
  const body = TRAVEL3 - 0.04;
  const tw = 7e-3;
  for (let k = 0; k < POOL; k++) {
    add(buildBlock([dw, dh, 0.02], [0, 0, zFront - 2e-3]), 0.04, k);
    add(buildBlock([PX * 1.1, PX * 0.7, 0.012], [0, -dh * 0.12, zFront + 0.01]), 0.5, k);
    add(buildBlock([PX * 1.8, PX * 0.6, 6e-3], [0, dh * 0.22, zFront + 9e-3]), 0.8, k);
    const zb = zFront - 0.012 - body / 2;
    add(buildBlock([dw - 0.01, tw, body], [0, -dh * 0.42, zb]), -0.45, k);
    for (const s of [-1, 1]) add(buildBlock([tw, dh * 0.62, body], [s * (dw / 2 - 8e-3), -dh * 0.14, zb]), -0.05, k);
    add(buildBlock([dw - 0.01, dh * 0.62, tw], [0, -dh * 0.14, zb - body / 2]), -0.3, k);
    const fronts6 = [], tops6 = [];
    for (let i = 0; i < 6; i++) {
      const z = zFront - 0.06 - i * (body - 0.08) / 5;
      fronts6.push({ position: [0, -dh * 0.14, z], size: [dw - 0.04, dh * 0.55], tone: i % 2 ? -0.55 : -0.68 });
      tops6.push({ position: [0, -dh * 0.14 + dh * 0.275 + 4e-3, z - 0.012], size: [dw - 0.05, 0.03], normal: [0, 1, 0] });
    }
    add(buildQuads(fronts6), 0, k);
    glow2.push([buildQuads(tops6), k]);
  }
  const gears = [];
  const mod = 0.034;
  const gz = D2 - 0.07;
  const fc = (fy0 + 0.05 + fy1) / 2 + 0.03;
  const trains = W4 >= 2 ? 2 : 1;
  for (let t = 0; t < trains; t++) {
    const span = innerW / trains;
    let x = -innerW / 2 + span * t + span * rng.range(0.15, 0.35);
    let dir = 1;
    let prev = null;
    const n = rng.int(2, 3);
    for (let i = 0; i < n; i++) {
      const teeth = rng.int(8, 11);
      const radius = teeth * mod / 2;
      let y = fc + rng.range(-0.03, 0.03);
      if (prev) {
        const dist = prev.radius + radius;
        const lo = fc - 0.16 + radius, hi = fc + 0.14 - radius;
        y = THREE59.MathUtils.clamp(prev.y + rng.range(-0.5, 0.5) * dist, Math.min(lo, hi), Math.max(lo, hi));
        const dy = y - prev.y;
        x = prev.x + Math.sqrt(Math.max(0, dist * dist - dy * dy));
        if (x + radius > -innerW / 2 + span * (t + 1) - 0.04) break;
        dir = -prev.dir;
      }
      const z = gz + i % 2 * 0.014;
      const g = gearWheel({ teeth, module: mod, depth: 0.02, spokes: 0, hub: 0.32 });
      g.rotateZ(rng.range(0, Math.PI));
      g.translate(x, y, z);
      const part = POOL + gears.length;
      add(g, (t + i) % 2 ? 0.22 : 0.08, part);
      const disc = plain(new THREE59.CylinderGeometry(radius * 0.62, radius * 0.62, 6e-3, 8));
      disc.rotateX(Math.PI / 2);
      disc.rotateZ(rng.range(0, 1));
      disc.translate(x, y, z + 0.022);
      add(disc, -0.38, part);
      add(buildBlock([PX * 0.7, PX * 0.7, 0.07], [x, y, gz - 0.02]), -0.3);
      const gear = { x, y, radius, teeth, dir, part };
      gears.push(gear);
      prev = gear;
    }
  }
  const gearPhase = rng.next() * 3;
  const period = rng.range(0.7, 1.1);
  const plinth = gridBlock([W4 - 0.04, PLINTH, D2 - 0.04], [0, PLINTH / 2, (D2 - 0.04) / 2], { cell: 0.25 });
  withTone(plinth, (x, y, z, nx, ny, nz) => nz > 0.5 && y < 0.08 ? -0.25 : ny > 0.5 ? -0.12 : rng.range(-0.06, 0.06));
  const plinthTop = buildBlock([W4 - 0.02, 0.04, D2 - 0.02], [0, PLINTH - 0.02, (D2 - 0.02) / 2]);
  const group = new THREE59.Group();
  group.name = meta88.name;
  const bronzeMerged = mergeParts(bronze);
  const bronzeMesh = new THREE59.Mesh(bronzeMerged.geometry, metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  bronzeMesh.name = "bronze";
  const stoneMesh = new THREE59.Mesh(mergeToned([plinth, withTone(plinthTop, 0.1)]), stoneMaterial(STONES.blackBasalt, { seed: p.seed % 97, id: 20 }));
  stoneMesh.name = "plinth";
  for (const m of [bronzeMesh, stoneMesh]) {
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  const glowMerged = mergeParts(glow2);
  const glowMesh = new THREE59.Mesh(glowMerged.geometry, glowMaterial(p.glow, { level: 2, id: 40 }));
  glowMesh.name = "cassettes";
  group.add(glowMesh);
  const rigs = [createRigidParts(bronzeMerged.geometry, bronzeMerged.partOf, POOL + gears.length), createRigidParts(glowMerged.geometry, glowMerged.partOf, POOL)];
  const positions = bronzeMerged.geometry.attributes.position;
  const frontBase = positions.array.slice(frontStart * 3, (frontStart + fronts.length * 4) * 3);
  const slots = Array.from({ length: POOL }, () => ({ cell: null, u: 0, tween: null }));
  const cellCenter = (c, r) => new THREE59.Vector3(-innerW / 2 + (c + 0.5) * pitchX, gridY0 + (r + 0.5) * pitchY, 0);
  const showFront = (key, visible) => {
    const q = cellQuad.get(key);
    const start = (frontStart + q * 4) * 3, count = 8 * 3;
    for (let i = 0; i < count; i += 3) {
      positions.array[start + i] = frontBase[q * 12 + i];
      positions.array[start + i + 1] = frontBase[q * 12 + i + 1];
      positions.array[start + i + 2] = visible ? frontBase[q * 12 + i + 2] : 0.2;
    }
    positions.addUpdateRange(start, count);
    positions.needsUpdate = true;
  };
  const poseSlot = (k) => {
    const s = slots[k];
    if (!s.cell) {
      for (const rig of rigs) rig.matrices[k]?.makeTranslation(0, PLINTH + 0.5, -0.08);
      return;
    }
    const v = cellCenter(s.cell[0], s.cell[1]);
    for (const rig of rigs) rig.matrices[k]?.makeTranslation(v.x, v.y, s.u * TRAVEL3);
  };
  const slotOf = (c, r, take) => {
    let k = slots.findIndex((s) => s.cell && s.cell[0] === c && s.cell[1] === r);
    if (k >= 0 || !take) return k;
    k = slots.findIndex((s) => !s.cell);
    if (k < 0) {
      k = slots.reduce((best, s, i) => !s.tween && (best < 0 || s.u < slots[best].u) ? i : best, -1);
      if (k < 0) k = 0;
      showFront(`${slots[k].cell[0]},${slots[k].cell[1]}`, true);
    }
    slots[k].cell = [c, r];
    slots[k].u = 0;
    slots[k].tween = null;
    showFront(`${c},${r}`, false);
    return k;
  };
  const valid = (c, r) => Number.isInteger(c) && Number.isInteger(r) && c >= 0 && c < cols && r >= 0 && r < rows;
  let dirty = true;
  const archive = {
    cols,
    rows,
    pitch: [pitchX, pitchY],
    cellCenter: (c, r) => cellCenter(c, r).setZ(zFront),
    openness: (c, r) => slots[slotOf(c, r, false)]?.u ?? 0,
    setDrawer(c, r, u) {
      if (!valid(c, r)) return;
      const k = slotOf(c, r, true);
      slots[k].u = THREE59.MathUtils.clamp(u, 0, 1);
      slots[k].tween = null;
      dirty = true;
    },
    slide(c, r, u, seconds = 1) {
      if (!valid(c, r)) return;
      const k = slotOf(c, r, true);
      slots[k].tween = { from: slots[k].u, to: THREE59.MathUtils.clamp(u, 0, 1), start: sharedUniforms.uTime.value, seconds };
    }
  };
  const pulled = { closed: 0, few: rng.int(1, 3), many: rng.int(5, 6) }[p.drawers];
  for (let i = 0; i < pulled; i++) {
    const c = rng.int(0, cols - 1), r = rng.int(1, Math.max(1, rows - 3));
    archive.setDrawer(c, r, rng.chance(0.5) ? 0.3 / TRAVEL3 : 1);
  }
  const ease2 = (x) => x * x * (3 - 2 * x);
  const gearAngles = gears.map(() => NaN);
  const baseUpdate = group.updateMatrixWorld.bind(group);
  let lastTime = -1;
  const tmp = new THREE59.Matrix4();
  group.updateMatrixWorld = (force) => {
    const time = sharedUniforms.uTime.value;
    if (time !== lastTime || dirty) {
      lastTime = time;
      for (const s of slots) {
        if (!s.tween) continue;
        const k = Math.min(1, (time - s.tween.start) / s.tween.seconds);
        s.u = s.tween.from + (s.tween.to - s.tween.from) * ease2(k);
        if (k >= 1) s.tween = null;
        dirty = true;
      }
      const beat = p.gears === "on" ? (time + gearPhase) / period : 0;
      const n = Math.floor(beat);
      const step = n + ease2(Math.min(1, (beat - n) / 0.22));
      let turned = false;
      gears.forEach((g, i) => {
        const a = g.dir * step * (Math.PI * 2 / g.teeth);
        if (a === gearAngles[i]) return;
        gearAngles[i] = a;
        turned = true;
        rigs[0].matrices[g.part].makeTranslation(g.x, g.y, 0).multiply(tmp.makeRotationZ(a)).multiply(tmp.makeTranslation(-g.x, -g.y, 0));
      });
      if (dirty) {
        for (let k = 0; k < POOL; k++) poseSlot(k);
        rigs[1].apply();
      }
      if (dirty || turned) rigs[0].apply();
      dirty = false;
    }
    baseUpdate(force);
  };
  group.updateMatrixWorld(true);
  group.userData.archive = archive;
  group.userData.asset = { id: meta88.id, params: p };
  return group;
}

// src/assets/props/books/data-cassette.js
var data_cassette_exports = {};
__export(data_cassette_exports, {
  create: () => create89,
  dispose: () => disposeObject,
  meta: () => meta89,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE60 from "three";
var KINDS5 = { cassette: "Cassette de verre", roll: "Rouleau-bande de cuivre" };
var POSES3 = { lying: "Couch\xE9e", standing: "Debout sur sa tranche", stack: "En pile" };
var WEARS2 = { used: "Servie", new: "Neuve", worn: "Us\xE9e" };
var L = 0.18;
var Wd = 0.1;
var T = 0.024;
var params54 = {
  seed: seedParam("Change le code lumineux de la tranche, l'\xE9raflure du verre, le d\xE9sordre d'une pile ; pour le rouleau, la longueur du bout, les traits grav\xE9s, la bande restante."),
  kind: choiceParam("Objet", KINDS5, "Cassette de verre sertie de cuivre (ARC-03), ou rouleau-bande de cuivre sur bobine de bois (ARC-12)."),
  color: choiceParam("Tranche", DATA_GLOWS, "Couleur de classement de la tranche lumineuse (cassette)."),
  wear: choiceParam("Usure", WEARS2, "Neuve (cuivre vif, tranche vive), servie, ou us\xE9e (cuivre terni, verre \xE9rafl\xE9, tranche faible)."),
  pose: choiceParam("Pose", POSES3, "Couch\xE9e \xE0 plat, debout sur sa tranche (lueur en haut), ou en pile."),
  count: numberParam("Pile", 5, 2, 8, "Nombre de cassettes dans une pile (pose \xAB En pile \xBB), ou de rouleaux (3 au plus).", { step: 1 })
};
var meta89 = {
  id: "props/books/data-cassette",
  name: "Cassette de donn\xE9es",
  nameEn: "Data cassette",
  category: "props",
  subcategory: "books",
  description: "Le livre du Complexe : une plaquette de verre fum\xE9 sertie de cuivre dont la tranche luit d'une couleur de classement (ambre, cyan, vert, rouge), couch\xE9e, debout ou en pile ; tr\xE8s l\xE9g\xE8re, faite pour \xEAtre pos\xE9e par centaines. Ou un rouleau-bande de cuivre grav\xE9 sur sa bobine de bois, le bout d\xE9roul\xE9. Fiches ARC-03, ARC-12.",
  tags: [
    "cassette",
    "donn\xE9es",
    "m\xE9moire",
    "archive",
    "verre fum\xE9",
    "cuivre",
    "tranche lumineuse",
    "rouleau",
    "bande grav\xE9e",
    "bobine",
    "livre",
    "le complexe",
    "complexe",
    "ancien-tech",
    "lumineux",
    "l\xE9ger",
    "int\xE9rieur",
    "data cassette",
    "glass tablet",
    "record",
    "smoked glass",
    "copper",
    "glowing edge",
    "scroll",
    "engraved tape",
    "spool",
    "book",
    "ancient complex",
    "ancient-tech",
    "glowing",
    "lightweight",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-18",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre de l'objet (la tranche lumineuse regarde +z, ou le haut debout)",
  footprint: { radius: 0.32, height: 0.12 },
  animated: [],
  params: params54,
  variants: [
    { id: "lying", name: "Cassette couch\xE9e", params: {} },
    { id: "standing", name: "Cassette debout", params: { pose: "standing", color: "cyan" } },
    { id: "stack", name: "Pile de cassettes", params: { pose: "stack", color: "green", wear: "worn" } },
    { id: "roll", name: "Rouleau-bande", params: { kind: "roll" } }
  ]
};
function create89(given = {}) {
  const p = resolveParams(meta89.params, given);
  const rng = createRng(p.seed * 7919 + 83);
  const group = new THREE60.Group();
  group.name = meta89.name;
  if (p.kind === "roll") buildRolls(group, p, rng);
  else buildCassettes(group, p, rng);
  group.userData.asset = { id: meta89.id, params: p };
  return group;
}
function buildCassettes(group, p, rng) {
  const wear = { new: -0.08, used: -0.2, worn: -0.38 }[p.wear];
  const marks = rng.int(1, 3);
  const cuts = Array.from({ length: marks - 1 }, () => rng.range(0.2, 0.8)).sort();
  const scratch = p.wear === "worn" || rng.chance(0.3) ? rng.range(-0.4, 0.4) : null;
  const copper = [], glass = [], light = [];
  const count = p.pose === "stack" ? Math.round(p.count) : 1;
  for (let i = 0; i < count; i++) {
    const m = new THREE60.Matrix4();
    if (p.pose === "standing") {
      m.makeRotationY(rng.range(-0.3, 0.3)).multiply(new THREE60.Matrix4().makeTranslation(0, Wd / 2, 0)).multiply(new THREE60.Matrix4().makeRotationX(-Math.PI / 2));
    } else {
      const spin = p.pose === "stack" ? rng.range(-0.12, 0.12) + (rng.chance(0.15) ? Math.PI : 0) : rng.range(-0.3, 0.3);
      m.makeTranslation(p.pose === "stack" ? rng.range(-0.012, 0.012) : 0, T / 2 + i * T, p.pose === "stack" ? rng.range(-0.01, 0.01) : 0);
      m.multiply(new THREE60.Matrix4().makeRotationY(spin));
    }
    copper.push(withTone(buildBlock([L, T, Wd]).applyMatrix4(m), wear + (i % 2 ? -0.06 : 0)));
    const faces = [
      { position: [0, T / 2 + 1e-3, -4e-3], size: [L - 0.03, Wd - 0.032], normal: [0, 1, 0], tone: 0 },
      { position: [0, -T / 2 - 1e-3, -4e-3], size: [L - 0.03, Wd - 0.032], normal: [0, -1, 0], tone: -0.2 }
    ];
    if (scratch !== null && i === count - 1) faces.push({ position: [scratch * 0.06, T / 2 + 2e-3, 0], size: [0.05, PX * 0.4], normal: [0, 1, 0], tone: 0.55 });
    glass.push(buildQuads(faces).applyMatrix4(m));
    const bounds2 = [0, ...cuts, 1];
    const segs = [];
    for (let k = 0; k < bounds2.length - 1; k++) {
      const a = -L / 2 + 0.012 + bounds2[k] * (L - 0.024) + (k ? 8e-3 : 0);
      const b = -L / 2 + 0.012 + bounds2[k + 1] * (L - 0.024) - (k < bounds2.length - 2 ? 8e-3 : 0);
      segs.push({ position: [(a + b) / 2, 0, Wd / 2 + 15e-4], size: [b - a, T * 0.62] });
    }
    light.push(buildQuads(segs).applyMatrix4(m));
  }
  const copperMesh = new THREE60.Mesh(mergeToned(copper), metalMaterial(METALS.copper, { id: 30, tone: true }));
  copperMesh.name = "rim";
  const glassMesh2 = new THREE60.Mesh(mergeToned(glass), createToonMaterial({ ramp: GLASSES.smoky.ramp, ink: GLASSES.smoky.ink, steps: [0.3, 0.55, 0.85], tone: true, crease: true, id: 31 }));
  glassMesh2.name = "glass";
  const slice = new THREE60.Mesh(mergeToned(light), glowMaterial(DATA_GLOWS[p.color], { level: p.wear === "worn" ? 1 : p.wear === "new" ? 3 : 2, id: 40 }));
  slice.name = "slice";
  for (const mesh of [copperMesh, glassMesh2]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  group.add(copperMesh, glassMesh2, slice);
}
function buildRolls(group, p, rng) {
  const wood = [], tape = [];
  const n = p.pose === "stack" ? Math.min(3, Math.round(p.count)) : 1;
  const flange = 0.06, axle = 0.4;
  const spots = [[0, flange, 0], [0, flange, -0.125], [0, flange + 0.104, -0.0625]].slice(0, n);
  if (n === 1) spots[0][2] = -0.12;
  const tarnish = { new: 0.1, used: 0, worn: -0.18 }[p.wear];
  spots.forEach(([x, y, z], i) => {
    const turn = rng.range(0, Math.PI);
    const r = rng.range(0.034, 0.05);
    for (const s of [-1, 1]) {
      const g = plain(new THREE60.CylinderGeometry(flange, flange, 0.02, 8));
      g.rotateZ(Math.PI / 2);
      g.rotateX(turn);
      g.translate(x + s * (axle / 2 - 0.01), y, z);
      wood.push(withTone(g, (px, py, pz, nx) => Math.abs(nx) > 0.5 ? 0.05 : -0.1));
      const hub = plain(new THREE60.CylinderGeometry(0.016, 0.016, 0.03, 6));
      hub.rotateZ(Math.PI / 2);
      hub.translate(x + s * (axle / 2 + 5e-3), y, z);
      wood.push(withTone(hub, 0.2));
    }
    const coil = plain(new THREE60.CylinderGeometry(r, r, axle - 0.04, 10));
    coil.rotateZ(Math.PI / 2);
    coil.rotateX(turn);
    coil.translate(x, y, z);
    tape.push(withTone(coil, (px) => tarnish + (Math.abs((px - x) / (PX * 2) % 1) < 0.18 ? -0.25 : 0)));
    if (i !== n - 1) return;
    const length = rng.range(0.4, 0.55);
    const width = axle - 0.06;
    const pts = [[y + r * 0.6, z + r * 0.85], [y - flange * 0.5, z + r + 0.035], [4e-3, z + r + 0.07]];
    let left = length - 0.12;
    let zz = pts[2][1];
    while (left > 0.02) {
      const step = Math.min(0.1, left);
      zz += step;
      left -= step;
      pts.push([4e-3 + (left < 0.05 ? 0.012 : 0), zz]);
    }
    const strokes = rng.int(3, 5);
    const at = Array.from({ length: strokes }, (_, k) => 0.2 + (k + rng.range(0.2, 0.8)) * ((length - 0.25) / strokes));
    const engraved = [];
    let run = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      const [ya, za] = pts[k], [yb, zb] = pts[k + 1];
      const len = Math.hypot(yb - ya, zb - za);
      const angle = Math.atan2(-(yb - ya), zb - za);
      const strip = buildBlock([width, 4e-3, len + 2e-3], [x, (ya + yb) / 2, (za + zb) / 2], [angle, 0, 0]);
      tape.push(withTone(strip, (px, py, pz, nx, ny) => tarnish + (ny > 0.3 ? -0.12 : -0.3)));
      for (const d of at) {
        if (d < run || d >= run + len) continue;
        const u = (d - run) / len;
        const ny = Math.cos(angle), nz = Math.sin(angle);
        engraved.push({
          position: [x + rng.range(-0.02, 0.02), ya + (yb - ya) * u + ny * 25e-4, za + (zb - za) * u + nz * 25e-4],
          size: [width * rng.range(0.55, 0.8), PX * 0.55],
          normal: [0, ny, nz],
          tone: -0.75
        });
      }
      run += len;
    }
    if (engraved.length) tape.push(buildQuads(engraved));
  });
  const woodEntry = WOODS.blackenedOak;
  const woodMesh = new THREE60.Mesh(mergeToned(wood), createToonMaterial({ ramp: woodEntry.ramp, ink: woodEntry.ink, steps: [0.3, 0.52, 0.78], tone: true, crease: true, id: 20 }));
  woodMesh.name = "spool";
  const tapeMesh = new THREE60.Mesh(mergeToned(tape), metalMaterial(METALS.copper, { id: 30, tone: true, steps: [0.34, 0.56, 0.8, 0.97] }));
  tapeMesh.name = "tape";
  for (const mesh of [woodMesh, tapeMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

// src/assets/props/machines/crank-recorder.js
var crank_recorder_exports = {};
__export(crank_recorder_exports, {
  create: () => create90,
  dispose: () => disposeObject,
  meta: () => meta90,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE61 from "three";
var KINDS6 = {
  viewer: "Visionneuse (fen\xEAtre ambre, oculaires)",
  drum: "Enregistreur \xE0 tambour (papier enfum\xE9)",
  cylinder: "Enregistreur \xE0 cylindre (cire, pavillon)"
};
var STATES11 = { idle: "\xC0 l'arr\xEAt", running: "En marche" };
var PAPER = { ramp: ["#2c2d36", "#8a8c96", "#b8b8bc", "#e2e0d8"], ink: "#24252c" };
var WAX = { ramp: ["#4e3020", "#86562f", "#b88447", "#e0b778"], ink: "#2a180f" };
var FIXED10 = 255;
var TURN = Math.PI * 2 / 1.6;
var params55 = {
  seed: seedParam("Change la trace du tambour, les traits de la bande, l'orientation du pavillon, la place du stylet, la manivelle \xE0 l'arr\xEAt, les tons du bois."),
  kind: choiceParam("Appareil", KINDS6, "Visionneuse des Archives, enregistreur \xE0 tambour du kit d'\xE9tude, ou enregistreur \xE0 cylindre de la salle 4."),
  state: choiceParam("\xC9tat", STATES11, "\xC0 l'arr\xEAt, ou en marche : la manivelle tourne, le tambour ou le cylindre aussi, la bande d\xE9file.")
};
var meta90 = {
  id: "props/machines/crank-recorder",
  name: "Appareil \xE0 manivelle",
  nameEn: "Crank recorder",
  category: "props",
  subcategory: "machines",
  description: "Petit appareil \xE0 manivelle du Complexe, \xE0 poser sur une table : visionneuse de bois et de bronze \xE0 deux oculaires, dont la fen\xEAtre ambre fait d\xE9filer une bande ; enregistreur \xE0 tambour de papier enfum\xE9 o\xF9 un stylet trace une ligne sombre ; enregistreur \xE0 cylindre de cire sous un pavillon de laiton. En marche, la manivelle et le m\xE9canisme tournent. Fiches ARC-11, ETU-05, E4-06.",
  tags: [
    "visionneuse",
    "enregistreur",
    "manivelle",
    "tambour",
    "cylindre",
    "cire",
    "papier enfum\xE9",
    "stylet",
    "pavillon",
    "oculaires",
    "bande",
    "bobines",
    "bois noirci",
    "bronze",
    "laiton",
    "le complexe",
    "complexe",
    "ancien-tech",
    "instrument",
    "anim\xE9",
    "pilotable",
    "int\xE9rieur",
    "viewer",
    "recorder",
    "crank",
    "drum",
    "wax cylinder",
    "smoked paper",
    "stylus",
    "horn",
    "eyepieces",
    "film strip",
    "reels",
    "blackened wood",
    "brass",
    "ancient complex",
    "ancient-tech",
    "device",
    "animated",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-19",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au centre du dessous (\xE0 poser sur un plateau) ; face avant vers +z, manivelle c\xF4t\xE9 +x",
  footprint: { radius: 0.42, height: 0.6 },
  animated: ["crank"],
  params: params55,
  variants: [
    { id: "viewer", name: "Visionneuse", params: {} },
    { id: "drum", name: "Tambour", params: { kind: "drum" } },
    { id: "cylinder", name: "Cylindre", params: { kind: "cylinder" } }
  ]
};
function create90(given = {}) {
  const p = resolveParams(meta90.params, given);
  const rng = createRng(p.seed * 7919 + 503);
  const metal = [], body = [], wax = [], glow2 = [];
  const rotor = new THREE61.Vector3();
  const crank = new THREE61.Vector3();
  const reels = [];
  const stripes = [];
  let strip = null;
  const addCrank = (at, arm = 0.15, part = 7) => {
    crank.copy(at);
    const hub = plain(new THREE61.CylinderGeometry(0.026, 0.026, 0.03, 8)).rotateZ(Math.PI / 2).translate(at.x + 0.015, at.y, at.z);
    metal.push([withTone(hub, 0.2), part]);
    metal.push([withTone(beam([at.x + 0.032, at.y, at.z], [at.x + 0.032, at.y - arm, at.z], 0.02, 0.018), 0.05), part]);
    const knob = plain(new THREE61.CylinderGeometry(0.016, 0.018, 0.06, 6)).rotateZ(Math.PI / 2).translate(at.x + 0.07, at.y - arm, at.z);
    metal.push([withTone(knob, -0.55), part]);
  };
  if (p.kind === "viewer") {
    metal.push([withTone(buildBlock([0.5, 0.04, 0.4], [0, 0.02, 0]), (x, y, z, nx, ny) => ny > 0.5 ? 0.05 : -0.15), FIXED10]);
    const woodTone = rng.range(-0.06, 0.08);
    body.push([withTone(buildBlock([0.4, 0.34, 0.3], [0, 0.21, 0]), (x, y, z, nx, ny) => woodTone + (ny > 0.5 ? 0.1 : 0) + (Math.abs(x) < 0.12 && nx === 0 && ny === 0 ? 0 : -0.05)), FIXED10]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      metal.push([withTone(buildBlock([0.035, 0.345, 0.035], [sx * 0.19, 0.21, sz * 0.14]), 0.05), FIXED10]);
    }
    metal.push([withTone(buildBlock([0.41, 0.025, 0.31], [0, 0.39, 0]), 0.1), FIXED10]);
    body.push([withTone(buildBlock([0.3, 0.07, 0.19], [0, 0.437, 0.02]), woodTone + 0.05), FIXED10]);
    const eyeDir = new THREE61.Vector3(0, 0.55, 0.83).normalize();
    for (const s of [-1, 1]) {
      const base = new THREE61.Vector3(s * 0.055, 0.46, 0.085);
      const tip = base.clone().addScaledVector(eyeDir, 0.09);
      metal.push([withTone(beam(base, tip, 0.05, 0.05), 0.15), FIXED10]);
      const cup = plain(new THREE61.CylinderGeometry(0.028, 0.028, 0.02, 8));
      cup.applyQuaternion(new THREE61.Quaternion().setFromUnitVectors(new THREE61.Vector3(0, 1, 0), eyeDir)).translate(tip.x, tip.y, tip.z);
      metal.push([withTone(cup, (x, y, z, nx, ny, nz) => nx * eyeDir.x + ny * eyeDir.y + nz * eyeDir.z > 0.7 ? -0.95 : -0.2), FIXED10]);
    }
    [-1, 1].forEach((s, k) => {
      const c = new THREE61.Vector3(s * 0.1, 0.5, -0.1);
      reels.push(c);
      const disc = plain(new THREE61.CylinderGeometry(0.075, 0.075, 0.025, 12)).rotateX(Math.PI / 2).translate(c.x, c.y, c.z);
      metal.push([withTone(disc, (x, y, z, nx, ny, nz) => Math.abs(nz) > 0.5 ? -0.05 : 0.1), 5 + k]);
      const holes = [];
      for (let i = 0; i < 3; i++) {
        const a = i / 3 * Math.PI * 2 + k;
        holes.push({ position: [c.x + Math.cos(a) * 0.042, c.y + Math.sin(a) * 0.042, c.z + 0.0135], size: [PX * 0.55, PX * 0.55], normal: [0, 0, 1], tone: -0.9 });
      }
      metal.push([buildQuads(holes), 5 + k]);
      metal.push([withTone(beam([c.x, 0.39, c.z], [c.x, c.y - 0.03, c.z], 0.02, 0.02), -0.1), FIXED10]);
    });
    const wy = 0.255, ww = 0.22, wh = 0.09, wz = 0.15;
    glow2.push(buildQuads([{ position: [0, wy, wz + 2e-3], size: [ww, wh], normal: [0, 0, 1] }]));
    for (const [w, h, x, y] of [[ww + 0.04, 0.02, 0, wy + wh / 2 + 0.01], [ww + 0.04, 0.02, 0, wy - wh / 2 - 0.01], [0.02, wh, ww / 2 + 0.01, wy], [0.02, wh, -ww / 2 - 0.01, wy]]) {
      metal.push([withTone(buildBlock([w, h, 0.012], [x, y, wz + 6e-3]), 0.25), FIXED10]);
    }
    strip = { width: ww, y: wy, z: wz };
    for (let i = 0; i < 4; i++) {
      const offset = (i + rng.range(-0.2, 0.2)) / 4;
      stripes.push(offset);
      metal.push([withTone(buildBlock([PX * (rng.chance(0.4) ? 0.7 : 0.35), wh - 0.012, 4e-3], [0, wy, wz + 5e-3]), -0.95), 1 + i]);
    }
    metal.push([withTone(buildBlock([0.12, 0.035, 8e-3], [0, 0.14, wz + 4e-3]), 0.2), FIXED10]);
    addCrank(new THREE61.Vector3(0.2, 0.26, 0.02), 0.13);
  } else if (p.kind === "drum") {
    metal.push([withTone(buildBlock([0.6, 0.04, 0.36], [0, 0.03, 0]), (x, y, z, nx, ny) => ny > 0.5 ? 0 : -0.15), FIXED10]);
    for (const sx2 of [-1, 1]) for (const sz of [-1, 1]) metal.push([withTone(buildBlock([0.06, 0.012, 0.06], [sx2 * 0.26, 6e-3, sz * 0.14]), -0.3), FIXED10]);
    const ay = 0.28, R3 = 0.1, half2 = 0.15;
    rotor.set(0, ay, 0);
    for (const sx2 of [-1, 1]) {
      metal.push([withTone(buildBlock([0.03, ay - 0.05 + 0.03, 0.07], [sx2 * 0.2, (ay + 0.05) / 2 + 0.01, 0], [0, 0, 0], { taper: 0.3 }), -0.05), FIXED10]);
      metal.push([withTone(plain(new THREE61.CylinderGeometry(0.03, 0.03, 0.04, 8)).rotateZ(Math.PI / 2).translate(sx2 * 0.2, ay, 0), 0.15), FIXED10]);
    }
    const drum2 = plain(new THREE61.CylinderGeometry(R3, R3, 2 * half2, 20, 1, true)).rotateZ(Math.PI / 2).translate(0, ay, 0);
    body.push([withTone(drum2, 0.1), 0]);
    for (const sx2 of [-1, 1]) {
      const cheek = plain(new THREE61.CylinderGeometry(R3 + 8e-3, R3 + 8e-3, 0.016, 20)).rotateZ(Math.PI / 2).translate(sx2 * (half2 + 8e-3), ay, 0);
      metal.push([withTone(cheek, (x, y, z, nx) => Math.abs(nx) > 0.5 ? 0.12 : 0.2), 0]);
    }
    metal.push([withTone(beam([-0.24, ay, 0], [0.22, ay, 0], 0.018, 0.018, Math.PI / 4), 0.1), 0]);
    const turns = 1.6, steps = 90;
    const f1 = rng.int(5, 11), f2 = rng.int(13, 23), ph = rng.range(0, 6);
    const spikes = Array.from({ length: rng.int(2, 5) }, () => [rng.range(0, turns * Math.PI * 2), rng.range(0.03, 0.05) * (rng.chance(0.5) ? 1 : -1)]);
    const at = (t) => {
      const a = t * turns * Math.PI * 2;
      let w = 0.018 * Math.sin(a * f1 / turns + ph) + 0.01 * Math.sin(a * f2 / turns);
      for (const [sa, h] of spikes) w += h * Math.max(0, 1 - Math.abs(a - sa) / 0.12);
      const x = -half2 + 0.03 + t * (2 * half2 - 0.06) + w;
      return new THREE61.Vector3(x, ay + Math.cos(a) * (R3 + 2e-3), Math.sin(a) * (R3 + 2e-3));
    };
    const pts = [], nrm = [];
    for (let i = 0; i <= steps; i++) {
      const q = at(i / steps);
      pts.push(q);
      nrm.push(new THREE61.Vector3(0, q.y - ay, q.z).normalize());
    }
    body.push([withTone(buildRibbon(pts, nrm, 0.03), -1.2), 0]);
    const sx = rng.range(-0.08, 0.08);
    const pivot = new THREE61.Vector3(sx, ay + R3 + 0.07, -0.17);
    metal.push([withTone(beam([sx, 0.05, -0.17], [sx, pivot.y + 0.02, -0.17], 0.03, 0.03), 0), FIXED10]);
    const tipPoint = new THREE61.Vector3(sx, ay + R3 + 8e-3, 0.012);
    metal.push([withTone(beam(pivot, tipPoint.clone().add(new THREE61.Vector3(0, 0.012, -0.01)), 0.014, 0.012), 0.3), FIXED10]);
    metal.push([withTone(beam(tipPoint.clone().add(new THREE61.Vector3(0, 0.02, -0.012)), tipPoint, PX * 0.3, PX * 0.3), 0.5), FIXED10]);
    metal.push([withTone(beam(pivot, [sx, pivot.y + 0.02, -0.26], 0.014, 0.012), 0.2), FIXED10]);
    metal.push([withTone(plain(new THREE61.CylinderGeometry(0.03, 0.03, 0.06, 8)).rotateX(Math.PI / 2).translate(sx, pivot.y + 0.025, -0.27), -0.6), FIXED10]);
    addCrank(new THREE61.Vector3(0.235, ay, 0), 0.15);
  } else {
    const woodTone = rng.range(-0.06, 0.08);
    body.push([withTone(buildBlock([0.45, 0.11, 0.3], [0, 0.055, 0]), (x, y, z, nx, ny) => woodTone + (ny > 0.5 ? 0.12 : 0)), FIXED10]);
    metal.push([withTone(buildBlock([0.46, 0.02, 0.31], [0, 0.01, 0]), -0.25), FIXED10]);
    const ay = 0.2, R3 = 0.06, half2 = 0.1;
    rotor.set(0, ay, 0.02);
    for (const sx of [-1, 1]) {
      metal.push([withTone(buildBlock([0.025, ay - 0.11 + 0.02, 0.05], [sx * 0.15, (ay + 0.11) / 2 + 0.01, rotor.z]), 0), FIXED10]);
    }
    metal.push([withTone(beam([-0.16, ay, rotor.z], [0.16, ay, rotor.z], 0.016, 0.016, Math.PI / 4), 0.15), 0]);
    const cylinder2 = plain(new THREE61.CylinderGeometry(R3, R3, 2 * half2, 14, 12)).rotateZ(Math.PI / 2).translate(0, ay, rotor.z);
    wax.push([withTone(cylinder2, (x, y, z, nx) => Math.abs(nx) > 0.5 ? -0.15 : Math.abs((x + half2) / 0.033 % 1 - 0.5) < 0.17 ? -0.3 : 0.05), 0]);
    wax.push([buildQuads([{ position: [-half2 + 0.04, ay + R3 + 2e-3, rotor.z], size: [0.05, PX * 0.6], normal: [0, 1, 0], tone: 0.5 }]), 0]);
    const hx = rng.range(-0.05, 0.05);
    const head = new THREE61.Vector3(hx, ay + R3 + 0.025, rotor.z);
    metal.push([withTone(beam([hx, 0.11, -0.12], [hx, head.y + 0.01, -0.12], 0.025, 0.025), 0), FIXED10]);
    metal.push([withTone(beam([hx, head.y + 0.01, -0.12], [hx, head.y + 0.01, head.z - 0.02], 0.02, 0.018), 0.1), FIXED10]);
    metal.push([withTone(plain(new THREE61.CylinderGeometry(0.035, 0.035, 0.022, 10)).translate(head.x, head.y, head.z), 0.2), FIXED10]);
    const horn = buildLathe([[0.012, 0], [0.018, 0.08], [0.03, 0.15], [0.06, 0.21], [0.095, 0.24], [0.088, 0.245], [0.052, 0.215], [0.022, 0.15], [6e-3, 0.08], [4e-3, 0]], { segments: 12, facets: true });
    horn.applyMatrix4(new THREE61.Matrix4().makeRotationX(-0.75).premultiply(new THREE61.Matrix4().makeRotationY(rng.range(-0.6, 0.6))));
    horn.translate(head.x, head.y + 0.01, head.z);
    metal.push([withTone(horn, (x, y, z, nx, ny) => ny < -0.2 ? -0.5 : 0.1), FIXED10]);
    addCrank(new THREE61.Vector3(0.225, 0.06, 0.02), 0.11);
  }
  const group = new THREE61.Group();
  group.name = meta90.name;
  const metalMerged = mergeParts(metal);
  const metalEntry = p.kind === "cylinder" ? METALS.blackenedBrass : METALS.patinatedBronze;
  const metalMesh = new THREE61.Mesh(metalMerged.geometry, metalMaterial(metalEntry, { id: 30, tone: true }));
  metalMesh.name = "metal";
  const rigs = [createRigidParts(metalMerged.geometry, metalMerged.partOf, 8)];
  const meshes = [metalMesh];
  const bodyMerged = mergeParts(body);
  const bodyMaterial = p.kind === "drum" ? createToonMaterial({ ramp: PAPER.ramp, ink: PAPER.ink, steps: [0.3, 0.52, 0.78], tone: true, id: 31 }) : createToonMaterial({ ramp: WOODS.blackenedOak.ramp, ink: WOODS.blackenedOak.ink, steps: [0.28, 0.5, 0.76], tone: true, crease: true, id: 31 });
  const bodyMesh = new THREE61.Mesh(bodyMerged.geometry, bodyMaterial);
  bodyMesh.name = p.kind === "drum" ? "paper" : "wood";
  meshes.push(bodyMesh);
  rigs.push(createRigidParts(bodyMerged.geometry, bodyMerged.partOf, 8));
  if (wax.length) {
    const waxMerged = mergeParts(wax);
    const waxMesh = new THREE61.Mesh(waxMerged.geometry, createToonMaterial({ ramp: WAX.ramp, ink: WAX.ink, steps: [0.28, 0.5, 0.78], tone: true, id: 32 }));
    waxMesh.name = "wax";
    meshes.push(waxMesh);
    rigs.push(createRigidParts(waxMerged.geometry, waxMerged.partOf, 8));
  }
  let glowGeometry = null;
  if (glow2.length) {
    glowGeometry = mergeParts(glow2.map((g) => [withShade(g, 1, 4), FIXED10])).geometry;
    const glowMesh = new THREE61.Mesh(glowGeometry, glowMixMaterial(glowLevels("amber"), { id: 40 }));
    glowMesh.name = "window";
    meshes.push(glowMesh);
  }
  for (const mesh of meshes) {
    if (mesh.name !== "window") {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    group.add(mesh);
  }
  const tmp = new THREE61.Matrix4();
  const turnAbout = (m, point, rotation) => m.identity().multiply(tmp.makeTranslation(point.x, point.y, point.z)).multiply(rotation).multiply(tmp.makeTranslation(-point.x, -point.y, -point.z));
  const rot = new THREE61.Matrix4();
  const recorder = {
    running: p.state === "running",
    angle: rng.range(0, Math.PI * 2),
    setRunning(on) {
      recorder.running = !!on;
      setWindow();
    }
  };
  function pose() {
    const a = recorder.angle;
    for (const rig of rigs) {
      turnAbout(rig.matrices[7], crank, rot.makeRotationX(-a));
      turnAbout(rig.matrices[0], rotor, rot.makeRotationX(-a * (p.kind === "cylinder" ? 2 : 1)));
      stripes.forEach((o, i) => {
        const u = ((o + a / (Math.PI * 2) * 0.8) % 1 + 1) % 1;
        rig.matrices[1 + i].makeTranslation(-strip.width / 2 + 0.01 + u * (strip.width - 0.02), 0, 0);
      });
      reels.forEach((c, k) => turnAbout(rig.matrices[5 + k], c, rot.makeRotationZ((k ? -1 : 1) * a * 0.7)));
      rig.apply();
    }
  }
  let shown = -1;
  const setLevel = (level) => {
    if (!glowGeometry || level === shown) return;
    shown = level;
    const shade = glowGeometry.attributes.aShade;
    shade.array.fill((level + 0.5) / 4);
    shade.needsUpdate = true;
  };
  const setWindow = () => setLevel(2);
  setWindow();
  pose();
  const baseUpdate = group.updateMatrixWorld.bind(group);
  let last = -1;
  group.updateMatrixWorld = (force) => {
    const time = Math.floor(sharedUniforms.uTime.value * 12) / 12;
    if (time !== last) {
      if (last >= 0 && recorder.running) {
        recorder.angle += Math.min(0.25, time - last) * TURN;
        pose();
        if (glowGeometry) {
          setLevel(Math.floor(time * 6) % 7 === 0 ? 3 : 2);
        }
      }
      last = time;
    }
    baseUpdate(force);
  };
  group.userData.recorder = recorder;
  group.userData.asset = { id: meta90.id, params: p };
  return group;
}

// src/assets/props/tools/arm-magnifier.js
var arm_magnifier_exports = {};
__export(arm_magnifier_exports, {
  create: () => create91,
  dispose: () => disposeObject,
  meta: () => meta91,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE62 from "three";
var KINDS7 = {
  reading: "Lecture (\xD8 0,20 m, bras de 0,6 m)",
  binocular: "Binoculaire (horloger, bras de 0,4 m)",
  observation: "Observation (\xD8 0,15 m, bras court)"
};
var MOUNTS5 = { desk: "Pos\xE9e sur un socle lest\xE9", clamp: "Serr\xE9e par un \xE9tau (bord de table)" };
var SIZES9 = {
  reading: { post: 0.3, boom: 0.6, lens: 0.1, back: 0.2 },
  binocular: { post: 0.24, boom: 0.4, lens: 0.042, back: 0.14 },
  observation: { post: 0.22, boom: 0.35, lens: 0.075, back: 0.13 }
};
var FIXED11 = 255;
var params56 = {
  seed: seedParam("Change l'orientation et la plong\xE9e du bras, l'inclinaison de la lentille, le jaunissement du verre, la patine de la monture."),
  kind: choiceParam("Mod\xE8le", KINDS7, "Loupe de lecture des Archives, loupe binoculaire de l'\xE9tabli d'horloger, ou loupe de la table d'observation."),
  mount: choiceParam("Pose", MOUNTS5, "Sur un socle lest\xE9, ou serr\xE9e par un \xE9tau au bord d'une table (origine au ras du plateau, le plateau du c\xF4t\xE9 z < 0).")
};
var meta91 = {
  id: "props/tools/arm-magnifier",
  name: "Loupe sur bras",
  nameEn: "Arm magnifier",
  category: "props",
  subcategory: "tools",
  description: "Loupe du Complexe mont\xE9e sur un bras de laiton \xE0 contrepoids : lentille de verre clair jauni \xE0 reflet d'un pixel, dans une monture de laiton. Loupe de lecture des Archives, loupe binoculaire de l'horloger (deux lentilles, deux oculaires), ou loupe de table d'observation ; sur socle ou \xE0 l'\xE9tau ; le bras se r\xE8gle \xE0 la demande. Fiches ARC-07, ATE-14, ETU-10.",
  tags: [
    "loupe",
    "lentille",
    "verre",
    "bras",
    "contrepoids",
    "laiton",
    "binoculaire",
    "oculaires",
    "\xE9tau",
    "lecture",
    "observation",
    "horloger",
    "le complexe",
    "complexe",
    "ancien-tech",
    "outil",
    "pilotable",
    "int\xE9rieur",
    "magnifier",
    "magnifying glass",
    "lens",
    "glass",
    "arm",
    "counterweight",
    "brass",
    "binocular",
    "eyepieces",
    "clamp",
    "reading",
    "inspection",
    "watchmaker",
    "ancient complex",
    "ancient-tech",
    "tool",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-19",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine sous le socle (sur le plateau), ou au ras du bord de la table pour l'\xE9tau (le plateau est en y = 0, c\xF4t\xE9 z < 0) ; le bras part vers +z avant la rotation de la graine",
  footprint: { radius: 0.8, height: 0.5 },
  animated: ["arm"],
  params: params56,
  variants: [
    { id: "reading", name: "Lecture, sur socle", params: {} },
    { id: "binocular", name: "Binoculaire, \xE0 l'\xE9tau", params: { kind: "binocular", mount: "clamp" } },
    { id: "observation", name: "Observation, \xE0 l'\xE9tau", params: { kind: "observation", mount: "clamp" } }
  ]
};
function create91(given = {}) {
  const p = resolveParams(meta91.params, given);
  const rng = createRng(p.seed * 7919 + 307);
  const S = SIZES9[p.kind];
  const metal = [], glass = [];
  const rod = PX * 0.55;
  let p0y;
  if (p.mount === "clamp") {
    metal.push([withTone(buildBlock([0.07, 0.04, 0.1], [0, 0.02, -0.04]), 0.05), FIXED11]);
    metal.push([withTone(buildBlock([0.07, 0.17, 0.04], [0, -0.045, 0.02]), -0.1), FIXED11]);
    metal.push([withTone(buildBlock([0.07, 0.03, 0.08], [0, -0.115, -0.02]), -0.05), FIXED11]);
    metal.push([withTone(beam([0, -0.17, -0.04], [0, -0.1, -0.04], PX * 0.5, PX * 0.5), 0.3), FIXED11]);
    metal.push([withTone(beam([-0.04, -0.17, -0.04], [0.04, -0.17, -0.04], PX * 0.5, PX * 0.5), 0.2), FIXED11]);
    p0y = 0.04;
  } else {
    const r = p.kind === "reading" ? 0.11 : 0.085;
    metal.push([withTone(buildLathe([[0, 0], [r, 0], [r, 0.03], [r * 0.7, 0.05], [0, 0.05]], { segments: 10, facets: true }), (x, y, z, nx, ny) => ny > 0.5 ? -0.35 : -0.55), FIXED11]);
    metal.push([withTone(plain(new THREE62.CylinderGeometry(0.03, 0.035, 0.03, 8)).translate(0, 0.06, 0), 0.15), FIXED11]);
    p0y = 0.07;
  }
  const Q = new THREE62.Vector3(0, p0y + S.post, 0);
  metal.push([withTone(beam([0, p0y - 0.01, 0], [0, Q.y - 0.02, 0], PX * 0.7, PX * 0.7), 0), FIXED11]);
  metal.push([withTone(plain(new THREE62.CylinderGeometry(0.025, 0.025, 0.02, 8)).translate(0, Q.y - 0.03, 0), 0.25), FIXED11]);
  const end = new THREE62.Vector3(0, Q.y, S.boom);
  const knuckle = plain(new THREE62.CylinderGeometry(PX * 0.75, PX * 0.75, 0.06, 8));
  knuckle.rotateZ(Math.PI / 2);
  knuckle.translate(0, Q.y, 0);
  metal.push([withTone(knuckle, 0.2), 0]);
  metal.push([withTone(beam([0, Q.y, -S.back + 0.03], [0, Q.y, S.boom - 0.02], rod, rod), 0.05), 0]);
  const weight = plain(new THREE62.CylinderGeometry(0.04, 0.04, 0.1, 8));
  weight.rotateX(Math.PI / 2);
  weight.translate(0, Q.y, -S.back);
  metal.push([withTone(weight, -0.6), 0]);
  metal.push([withTone(plain(new THREE62.CylinderGeometry(0.043, 0.043, 0.012, 8)).rotateX(Math.PI / 2).translate(0, Q.y, -S.back + 0.05), 0.1), 0]);
  const head = 1;
  const yoke = plain(new THREE62.CylinderGeometry(PX * 0.65, PX * 0.65, 0.05, 8));
  yoke.rotateZ(Math.PI / 2);
  yoke.translate(end.x, end.y, end.z);
  metal.push([withTone(yoke, 0.25), head]);
  const lensCenter = new THREE62.Vector3();
  const rim = (cx, cz, r, t, d) => {
    metal.push([withTone(buildLathe([[r, -d / 2], [r + t, -d / 2], [r + t, d / 2], [r, d / 2]], { segments: r > 0.06 ? 14 : 10, facets: true }).translate(cx, end.y, cz), (x, y) => y > end.y ? 0.25 : -0.15), head]);
  };
  const lens = (cx, cz, r) => {
    const disc = plain(new THREE62.CylinderGeometry(r, r, 0.012, r > 0.06 ? 14 : 10));
    disc.translate(cx, end.y, cz);
    glass.push([withTone(disc, (x, y, z) => -0.25 * Math.hypot(x - cx, z - cz) / r), head]);
    glass.push([buildQuads([{ position: [cx - r * 0.38, end.y + 65e-4, cz - r * 0.38], size: [PX * 0.75, PX * 0.75], normal: [0, 1, 0], tone: 0.9 }]), head]);
  };
  if (p.kind === "binocular") {
    const cz = end.z + 0.06;
    metal.push([withTone(beam([0, end.y, end.z], [0, end.y, cz - 0.02], rod, rod), 0.05), head]);
    metal.push([withTone(buildBlock([0.2, 0.025, 0.05], [0, end.y + 0.02, cz]), 0.1), head]);
    for (const s of [-1, 1]) {
      const x = s * 0.052;
      rim(x, cz, S.lens, 0.012, 0.02);
      lens(x, cz, S.lens);
      const eye = plain(new THREE62.CylinderGeometry(0.02, 0.024, 0.07, 8));
      eye.translate(x, end.y + 0.065, cz);
      metal.push([withTone(eye, (xx, y) => y > end.y + 0.09 ? 0.3 : -0.1), head]);
      metal.push([withTone(plain(new THREE62.CylinderGeometry(0.014, 0.014, 4e-3, 8)).translate(x, end.y + 0.1, cz), -0.85), head]);
    }
    lensCenter.set(0, end.y, cz);
  } else {
    const r = S.lens, t = 0.022;
    const cz = end.z + r + t + 0.03;
    metal.push([withTone(beam([0, end.y, end.z], [0, end.y, cz - r - t * 0.5], rod, rod * 0.8), 0.05), head]);
    rim(0, cz, r, t, 0.026);
    lens(0, cz, r);
    lensCenter.set(0, end.y, cz);
  }
  const group = new THREE62.Group();
  group.name = meta91.name;
  const metalMerged = mergeParts(metal);
  const metalMesh = new THREE62.Mesh(metalMerged.geometry, metalMaterial(METALS.blackenedBrass, { id: 30, tone: true }));
  metalMesh.name = "arm";
  const yellow = rng.range(-0.08, 0.1);
  const glassMerged = mergeParts(glass.map(([g, k]) => [withTone(g, yellow), k]));
  const glassMesh2 = new THREE62.Mesh(glassMerged.geometry, createToonMaterial({ ramp: GLASSES.clear.ramp, ink: GLASSES.clear.ink, steps: [0.25, 0.5, 0.8], tone: true, crease: true, id: 31 }));
  glassMesh2.name = "lens";
  metalMesh.castShadow = true;
  metalMesh.receiveShadow = true;
  glassMesh2.receiveShadow = true;
  group.add(metalMesh, glassMesh2);
  const rigs = [createRigidParts(metalMerged.geometry, metalMerged.partOf, 2), createRigidParts(glassMerged.geometry, glassMerged.partOf, 2)];
  const tmp = new THREE62.Matrix4();
  const lensInfo = { center: new THREE62.Vector3(), normal: new THREE62.Vector3() };
  const arm = {
    yaw: 0,
    pitch: 0,
    tilt: 0,
    setPose({ yaw = arm.yaw, pitch: pitch2 = arm.pitch, tilt = arm.tilt } = {}) {
      Object.assign(arm, { yaw, pitch: pitch2, tilt });
      const boom = new THREE62.Matrix4().makeTranslation(Q.x, Q.y, Q.z).multiply(tmp.makeRotationY(yaw)).multiply(tmp.makeRotationX(pitch2)).multiply(tmp.makeTranslation(-Q.x, -Q.y, -Q.z));
      const tip = boom.clone().multiply(tmp.makeTranslation(end.x, end.y, end.z)).multiply(tmp.makeRotationX(tilt)).multiply(tmp.makeTranslation(-end.x, -end.y, -end.z));
      for (const rig of rigs) {
        rig.matrices[0].copy(boom);
        rig.matrices[1].copy(tip);
        rig.apply();
      }
      lensInfo.center.copy(lensCenter).applyMatrix4(tip);
      lensInfo.normal.set(0, -1, 0).transformDirection(tip);
    }
  };
  const pitch = rng.range(0.18, 0.42);
  arm.setPose({ yaw: rng.range(-0.9, 0.9), pitch, tilt: -pitch + rng.range(-0.45, 0.15) });
  group.userData.arm = arm;
  group.userData.lens = lensInfo;
  group.userData.asset = { id: meta91.id, params: p };
  return group;
}

// src/worlds/ancient-complex-archives.js
var ARCHIVES = { name: "Archives", x0: -3, x1: 15, z0: -12, z1: 0, h: 7 };
var HALF_PI2 = Math.PI / 2;
var AMBER3 = GLOWS.amber.light;
var WALL_CUT2 = { rule: "wall", height: -1 };
var CORNER_CUT = { rule: "corner", height: -1 };
var COLUMN_CUT = { rule: "view", height: 1.2 };
var VIEW_HIDE2 = { rule: "view", height: -1 };
var MEZZANINE = { top: 3.4, width: 1.2 };
var STAIR = { x: -1.4, z: -8.75 };
var CATALOGUE = { x: 6, z: -5.4 };
var EAST_DOOR_Z = -7;
function buildArchives({ seed, state, colliders, walk, sources, counts, cutObject: cutObject2 }) {
  const rng = createRng(seed * 7919 + 777);
  const r = ARCHIVES;
  const kit = new InteriorKit();
  const group = new THREE63.Group();
  group.name = "Archives";
  const objects = [];
  const asleep = state === "asleep";
  const addBox = (x, z, rotY, [w, d, oz = 0], top = Infinity) => {
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const swap = Math.abs(s) > 0.5;
    colliders.add(x + s * oz, z + c * oz, (swap ? d : w) / 2, (swap ? w : d) / 2, null, top);
  };
  const put = (key, x, z, rotY = 0, box3 = null, y = 0) => {
    const index = kit.place(key, x, z, rotY, y);
    if (box3) addBox(x, z, rotY, box3);
    return index;
  };
  const alone = (object, x, z, rotY = 0, y = 0) => {
    object.position.set(x, y, z);
    object.rotation.y = rotY;
    group.add(object);
    objects.push(object);
    return object;
  };
  const SLAB = { castShadow: false };
  kit.model("slab", glyph_floor_slab_exports, { variant: "intact", groove: "dark", seed: seed + 101 }, SLAB);
  kit.model("slab-worn", glyph_floor_slab_exports, { variant: "worn", groove: "dark", seed: seed + 102 }, SLAB);
  kit.model("slab-stained", glyph_floor_slab_exports, { variant: "stained", groove: "dark", seed: seed + 103 }, SLAB);
  for (let x = r.x0 + 1; x < r.x1; x += 2) {
    for (let z = r.z0 + 1; z < r.z1; z += 2) {
      const roll = rng.next();
      const turn = rng.int(0, 3) * HALF_PI2;
      const aisle = x === 0 && z > -6 || z === -5 && x < 6 || z === -7 && x < 2;
      const key = aisle && roll < 0.8 ? "slab-worn" : roll < 0.08 ? "slab-stained" : "slab";
      put(key, x, z, turn, null, -0.2);
      counts.slabs += 1;
    }
  }
  const wallKey = (variant) => {
    const key = `wall-${variant}`;
    kit.model(key, glyph_wall_exports, { seed: seed * 13 + 707 + variant.length, variant, height: r.h, width: 2, glyphs: "dim" }, { cut: WALL_CUT2, castShadow: false });
    return key;
  };
  kit.model("lintel", glyph_wall_exports, { seed: seed * 13 + 711, variant: "plain", height: 4, width: 2, glyphs: "off" }, { cut: WALL_CUT2, castShadow: false });
  const plain2 = wallKey("plain");
  kit.model("wall-south", glyph_wall_exports, { seed: seed * 13 + 707 + 5, variant: "plain", height: r.h, width: 2, glyphs: "dim" }, { cut: WALL_CUT2, castShadow: false });
  const conduit = wallKey("conduit");
  for (let c = r.x0 + 1; c < r.x1; c += 2) {
    put(c === 9 ? conduit : plain2, c, r.z0, 0);
    colliders.add(c, r.z0, 1, 0.3);
    if (c === 0) put("lintel", c, r.z1 - 0.02, Math.PI, null, 3);
    else {
      put("wall-south", c, r.z1 - 0.02, Math.PI);
      colliders.add(c, r.z1, 1, 0.3);
    }
    counts.walls += 2;
  }
  for (let c = r.z0 + 1; c < r.z1; c += 2) {
    put(plain2, r.x0, c, HALF_PI2);
    colliders.add(r.x0, c, 0.3, 1);
    if (c !== EAST_DOOR_Z) {
      put(plain2, r.x1, c, -HALF_PI2);
      colliders.add(r.x1, c, 0.3, 1);
    }
    counts.walls += 2;
  }
  kit.model("pillar", glyph_column_exports, { seed: seed + 721, shape: "square", height: r.h, diameter: 0.9, glyphs: "dim" }, { cut: CORNER_CUT, castShadow: true });
  for (const [x, z] of [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]]) put("pillar", x, z, 0, [0.9, 0.9]);
  const eastObject = create5({ seed: seed * 31 + 21, model: "standard", height: r.h, state: "closed", glyphs: "dim" });
  alone(eastObject, r.x1, EAST_DOOR_Z, -HALF_PI2);
  cutObject2(eastObject);
  const eastOpen = eastObject.userData.door.opening.width;
  for (const s of [-1, 1]) colliders.add(r.x1, EAST_DOOR_Z + s * (1 + eastOpen / 2) / 2, 0.3, (1 - eastOpen / 2) / 2);
  colliders.add(r.x1, EAST_DOOR_Z, 0.3, eastOpen / 2, () => eastObject.userData.door.blocking);
  counts.doors += 1;
  const SHELF_CUT = WALL_CUT2;
  const SHELF_W = 2.65;
  kit.model("shelf-a", drawer_archive_exports, { seed: seed + 731, width: SHELF_W, drawers: "few" }, { cut: SHELF_CUT, castShadow: false });
  kit.model("shelf-b", drawer_archive_exports, { seed: seed + 732, width: SHELF_W, drawers: "closed" }, { cut: SHELF_CUT, castShadow: false });
  kit.model("shelf-south", drawer_archive_exports, { seed: seed + 733, width: SHELF_W, drawers: "few" }, { cut: SHELF_CUT, castShadow: false });
  kit.model("shelf-low", drawer_archive_exports, { seed: seed + 734, width: 2, height: 2.4, drawers: "many" }, { cut: SHELF_CUT, castShadow: false });
  const northFace = r.z0 + 0.3;
  const south = r.z1 - 0.3;
  let live = null;
  const northPitch = (r.x1 - r.x0 - 0.9) / 6;
  for (let i = 0; i < 6; i++) {
    const x = r.x0 + 0.45 + northPitch * (i + 0.5);
    if (i === 3) {
      live = alone(create88({ seed: seed + 735, width: SHELF_W, drawers: "few" }), x, northFace, 0);
      live.traverse((child) => child.castShadow = false);
      addBox(x, northFace, 0, [SHELF_W, 0.8, 0.4]);
    } else put(i % 2 ? "shelf-b" : "shelf-a", x, northFace, 0, [SHELF_W, 0.8, 0.4]);
  }
  const southXs = [];
  for (let i = 0; i < 5; i++) {
    const x = 1.15 + 1.34 + 2.68 * i;
    southXs.push(x);
    put("shelf-south", x, south, Math.PI, [SHELF_W, 0.8, 0.4]);
  }
  counts.furniture += 11;
  kit.model("ladder", rolling_ladder_exports, { seed: seed + 741, height: 5 }, { cut: SHELF_CUT, castShadow: true });
  for (const x of [southXs[2], southXs[4]]) {
    put("ladder", x, south - 0.8, Math.PI, [0.7, 0.95, 0.45]);
    counts.furniture += 1;
  }
  put("shelf-low", r.x0 + 0.3, -4.4, HALF_PI2, [2, 0.8, 0.4]);
  put("shelf-low", r.x1 - 0.3, -3, -HALF_PI2, [2, 0.8, 0.4]);
  counts.furniture += 2;
  const mezzLength = r.x1 - r.x0 - 0.9;
  const mezzX = (r.x0 + r.x1) / 2;
  const mezzZ = northFace + 0.8 + MEZZANINE.width / 2;
  const stairGap = [STAIR.x - mezzX - 0.55, STAIR.x - mezzX + 0.55];
  const mezz = kit.model("mezzanine", grating_walkway_exports, {
    seed: seed + 751,
    model: "mezzanine",
    shape: "straight",
    back: "wall",
    length: mezzLength,
    width: MEZZANINE.width,
    height: MEZZANINE.top,
    ends: "open",
    openings: [stairGap]
  }, { castShadow: true });
  put("mezzanine", mezzX, mezzZ, 0);
  walk.add(mezz.userData.walk, mezzX, mezzZ, 0);
  const stair = kit.model("stair", spiral_stair_exports, { seed: seed + 752, model: "stone", height: MEZZANINE.top, turn: "left" }, { castShadow: true });
  put("stair", STAIR.x, STAIR.z, Math.PI);
  walk.add(stair.userData.walk, STAIR.x, STAIR.z, Math.PI);
  counts.furniture += 2;
  kit.model("column", glyph_column_exports, { seed: seed + 761, shape: "fluted", height: r.h, diameter: 1, glyphs: "lit" }, { cut: COLUMN_CUT, castShadow: true });
  for (const z of [-8.6, -2.2]) for (const x of [1, 6, 11]) put("column", x, z, 0, [1, 1]);
  const catalogue = alone(create84({ seed: seed + 771, state: "tidy", lamp: asleep ? "off" : "lit", stem: r.h - 2.8 }), CATALOGUE.x, CATALOGUE.z, rng.range(0, Math.PI * 2));
  addBox(CATALOGUE.x, CATALOGUE.z, 0, [3.3, 1.5]);
  addBox(CATALOGUE.x, CATALOGUE.z, 0, [1.5, 3.3]);
  addBox(CATALOGUE.x, CATALOGUE.z, 0, [2.5, 2.5]);
  if (!asleep) {
    const light = catalogue.userData.lightPoint.clone().applyAxisAngle(new THREE63.Vector3(0, 1, 0), catalogue.rotation.y);
    sources.push({ position: new THREE63.Vector3(CATALOGUE.x + light.x, light.y - 0.4, CATALOGUE.z + light.z), color: AMBER3, radius: 3.4, strength: 0.7, dust: 8 });
  }
  counts.furniture += 1;
  const SMALL = { castShadow: false };
  kit.model("table", stone_table_exports, { seed: seed + 781, kind: "reading" }, { castShadow: false });
  kit.model("table-lamp", articulated_lamp_exports, { seed: seed + 783, kind: "reading", mount: "desk", state: asleep ? "off" : "lit" }, SMALL);
  kit.model("stool", bronze_stool_exports, { seed: seed + 784 }, SMALL);
  kit.model("magnifier", arm_magnifier_exports, { seed: seed + 786 }, SMALL);
  kit.model("stack", data_cassette_exports, { seed: seed + 787, pose: "stack", count: 5 }, SMALL);
  kit.model("viewer", crank_recorder_exports, { seed: seed + 790, kind: "viewer" }, SMALL);
  const TOP4 = 0.85;
  const tables = [[1.6, -6.1], [1.6, -3.9], [10.4, -6.1], [10.4, -3.9]];
  tables.forEach(([x, z], i) => {
    const facing = i % 2 ? 0 : Math.PI;
    put("table", x, z, facing, [2.4, 1]);
    const side = Math.cos(facing);
    put("table-lamp", x + 0.85, z - 0.25 * side, facing - 0.6, null, TOP4);
    put("stack", x - 0.5, z - 0.2 * side, rng.range(0, 1), null, TOP4);
    if (i === 0 || i === 3) put("magnifier", x - 0.8, z - 0.1 * side, facing + 0.5, null, TOP4);
    if (i === 2) put("viewer", x + 0.1, z - 0.15 * side, facing - 0.3, null, TOP4);
    for (const dx of [-0.55, 0.45]) {
      put("stool", x + dx, z + 0.95 * side, facing + Math.PI + rng.range(-0.3, 0.3), [0.45, 0.45]);
    }
    if (!asleep) {
      sources.push({ position: new THREE63.Vector3(x + 0.85 - 0.2, TOP4 + 0.35, z - 0.25 * side + 0.2 * side), color: AMBER3, radius: 2.2, strength: 0.55, dust: 3 });
    }
    counts.furniture += 5;
  });
  kit.model("case", display_case_exports, { seed: seed + 801, model: "conservation", content: "tablet" }, { castShadow: true });
  put("case", -1.9, -6.2, HALF_PI2, [1.2, 0.8]);
  put("case", -1.9, -2.6, HALF_PI2 + Math.PI, [1.2, 0.8]);
  kit.model("cart", complex_cart_exports, { seed: seed + 803, model: "cassettes", load: "full" }, { castShadow: false });
  put("cart", 13, -4.6, HALF_PI2 + 0.25, [1.1, 0.7]);
  put("cart", 8.9, -2.85, 0.15, [1.1, 0.7]);
  counts.furniture += 4;
  const lantern = kit.model("lantern", filament_chandelier_exports, { seed: seed + 811, model: "lantern", state: asleep ? "off" : "lit", height: 3.4, chain: r.h - 3.4 }, { cut: VIEW_HIDE2 });
  const hooks = /* @__PURE__ */ new Set();
  for (const x of [2, 10]) {
    const z = -5;
    put("lantern", x, z, 0);
    hooks.add(`${x},${z}`);
    const light = lantern.userData.lightPoint ?? new THREE63.Vector3(0, 3.4, 0);
    if (!asleep) sources.push({ position: new THREE63.Vector3(x + light.x, light.y - 0.8, z + light.z), color: AMBER3, radius: 4.2, strength: 0.62, dust: 8 });
    counts.lamps += 1;
  }
  kit.model("sconce", filament_lamp_exports, { seed: seed + 812, mount: "wall", height: 6, state: asleep ? "off" : "lit" }, { cut: WALL_CUT2 });
  const sconce = kit.models.get("sconce").prototype;
  for (const x of [1.3, 7, 12.7]) {
    put("sconce", x, northFace, 0);
    const light = sconce.userData.lightPoint ?? new THREE63.Vector3(0, 6, 0.2);
    if (!asleep) sources.push({ position: new THREE63.Vector3(x + light.x, light.y - 1.6, northFace + light.z + 0.9), color: AMBER3, radius: 3.8, strength: 0.6, dust: 4 });
    counts.lamps += 1;
  }
  kit.build();
  group.add(kit.group);
  let nextSlide = 4 + rng.range(0, 3);
  let slid = null;
  const archive = live.userData.archive;
  const update = (time) => {
    kit.update();
    if (time >= nextSlide) {
      if (slid) {
        archive.slide(slid[0], slid[1], 0, 1.1);
        slid = null;
        nextSlide = time + 4 + rng.range(0, 5);
      } else {
        slid = [rng.int(0, archive.cols - 1), rng.int(1, 9)];
        archive.slide(slid[0], slid[1], 1, 1.1);
        nextSlide = time + 3 + rng.range(0, 2);
      }
    }
  };
  return {
    group,
    objects,
    kit,
    hooks,
    stair: stair.userData.stair,
    stairAt: { ...STAIR, rotY: Math.PI },
    mezzanine: { x: mezzX, z: mezzZ, length: mezzLength, width: MEZZANINE.width, top: MEZZANINE.top },
    catalogue: catalogue.userData.catalogue,
    east: eastObject.userData.door,
    /** La porte de l'Atelier (le monde la montre avec l'une ou l'autre pièce). */
    eastObject,
    update,
    /**
     * Montre ou cache le côté sud (mur, linteau de la porte du Sas, rayonnages et échelles) : vu du Sas, porte
     * ouverte, on n'en verrait que les dos.
     */
    setSouthWall(visible) {
      for (const key of ["wall-south", "lintel", "shelf-south", "ladder"]) {
        for (const mesh of kit.models.get(key)?.meshes ?? []) mesh.visible = visible;
      }
    },
    stats: () => kit.stats(),
    dispose() {
      kit.dispose();
      for (const object of objects) {
        object.traverse((child) => {
          child.geometry?.dispose();
          child.material?.userData?.depthMaterial?.dispose();
          child.material?.dispose?.();
        });
      }
      group.clear();
    }
  };
}

// src/worlds/ancient-complex-atelier.js
import * as THREE73 from "three";

// src/assets/buildings/structure/riveted-beam.js
var riveted_beam_exports = {};
__export(riveted_beam_exports, {
  create: () => create92,
  dispose: () => disposeObject,
  meta: () => meta92,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE64 from "three";
var MODELS18 = { beam: "Poutre en I", "beam-rail": "Poutre-rail (aile basse pour un palan)", rail: "Rail de laiton (profil en T)" };
var SUPPORTS = {
  corbels: "Corbeaux de pierre aux bouts",
  brackets: "Consoles de bronze aux bouts",
  consoles: "Consoles le long d'un mur",
  hangers: "Suspentes au plafond",
  floor: "Pos\xE9e au sol",
  none: "Sans appui"
};
var PATINAS = { new: "Neuve", patinated: "Patin\xE9e", verdigris: "Vert-de-gris" };
var BEAM_METAL = { new: METALS.bronze, patinated: METALS.patinatedBronze, verdigris: METALS.oxidizedCopper };
var RAIL_METAL = { new: METALS.gold, patinated: METALS.blackenedBrass, verdigris: METALS.oxidizedCopper };
var WALL3 = 0.42;
var HANG = 0.5;
var params57 = {
  seed: seedParam("Change la place des joints et des \xE9clisses, le pas des raidisseurs, le ton de chaque tron\xE7on, les coulures de vert-de-gris, quelques rivets manquants."),
  model: choiceParam("Mod\xE8le", MODELS18, "Poutre en I de 0,2 \xD7 0,4 m, poutre-rail \xE0 aile basse \xE9largie et polie (un palan y roule), ou rail de laiton en T de 0,12 m (pont roulant, potence \xE0 sonde)."),
  length: numberParam("Longueur", 12, 2, 24, "Longueur de la poutre ou du rail.", { step: 0.5, unit: "m" }),
  height: numberParam("Hauteur", 5, 0, 14, "Hauteur du dessous du profil (ignor\xE9e pos\xE9e au sol). Plafond de l'Atelier : 5,5 m, poutres \xE0 5,0 m.", { step: 0.1, unit: "m" }),
  support: choiceParam("Appui", SUPPORTS, "Corbeaux de pierre ou consoles de bronze aux deux bouts (les bouts entrent dans le mur), consoles tous les 2 m le long d'un mur (derri\xE8re, \xE0 0,42 m de l'axe), suspentes de 0,5 m sous un plafond, pos\xE9e au sol, ou rien."),
  patina: choiceParam("Patine", PATINAS, "Bronze ou laiton neuf, patin\xE9 (vert-de-gris dans l'ombre), ou couvert de vert-de-gris.", "patinated")
};
var meta92 = {
  id: "buildings/structure/riveted-beam",
  name: "Poutre rivet\xE9e",
  nameEn: "Riveted beam",
  category: "buildings",
  subcategory: "structure",
  description: "Poutre de plafond du Complexe : profil en I de bronze patin\xE9 \xE0 rang\xE9es de rivets d'un pixel, raidisseurs et \xE9clisses rivet\xE9es, de 2 \xE0 24 m. Poutre-rail \xE0 aile basse polie pour un palan, ou rail de laiton en T pour le pont roulant et la potence \xE0 sonde ; sur corbeaux, consoles, suspentes ou au sol. Fiche ATE-16 (rails de E10-05, ETU-08).",
  tags: [
    "poutre",
    "poutre rivet\xE9e",
    "profil en i",
    "rivets",
    "\xE9clisse",
    "raidisseur",
    "rail",
    "rail de palan",
    "laiton",
    "corbeau",
    "console",
    "suspente",
    "plafond",
    "charpente",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "int\xE9rieur",
    "beam",
    "riveted beam",
    "i-beam",
    "girder",
    "rivet rows",
    "splice plate",
    "stiffener",
    "runway rail",
    "brass rail",
    "corbel",
    "wall bracket",
    "hanger rod",
    "ceiling",
    "framework",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol sous le milieu de la poutre, qui suit x ; `height` = dessous du profil ; les bouts (corbeaux, consoles de bout) entrent dans des murs en x = \xB1longueur/2 ; le mur des consoles est en z = \u22120,42",
  footprint: { radius: 6.1, height: 5.6 },
  animated: [],
  params: params57,
  variants: [
    { id: "beam", name: "Poutre sur corbeaux", params: {} },
    { id: "beam-rail", name: "Poutre-rail, consoles", params: { model: "beam-rail", length: 8, support: "brackets" } },
    { id: "rail-wall", name: "Rail de laiton sur consoles", params: { model: "rail", length: 8, support: "consoles", patina: "new" } },
    { id: "rail-floor", name: "Rail au sol", params: { model: "rail", length: 4, support: "floor" } },
    { id: "hung", name: "Suspendue, vert-de-gris", params: { length: 6, support: "hangers", patina: "verdigris" } }
  ]
};
function create92(given = {}) {
  const p = resolveParams(meta92.params, given);
  const rng = createRng(p.seed * 6151 + 433);
  const L2 = p.length;
  const y0 = p.support === "floor" ? 0 : p.height;
  const rail = p.model === "rail";
  const metal = [];
  const stone = [];
  const rivets = [];
  const joints = [];
  for (let x = -L2 / 2 + rng.range(3, 4.5); x < L2 / 2 - 1; x += rng.range(3, 4.5)) joints.push(x);
  const cuts = [-L2 / 2, ...joints, L2 / 2];
  const sectionTone = cuts.slice(1).map(() => rng.range(-0.08, 0.08));
  let top, running, flangeW;
  if (rail) {
    top = y0 + 0.12;
    running = top;
    flangeW = 0.12;
    cuts.slice(1).forEach((x1, i) => {
      const x0 = cuts[i], l = x1 - x0 - 4e-3, cx = (x0 + x1) / 2, t = sectionTone[i];
      metal.push(withTone(buildBlock([l, 0.02, 0.12], [cx, y0 + 0.01, 0]), t - 0.1));
      metal.push(withTone(buildBlock([l, 0.05, 0.03], [cx, y0 + 0.045, 0]), t - 0.3));
      metal.push(withTone(buildBlock([l, 0.05, 0.07], [cx, y0 + 0.095, 0]), (x, y2, z, nx, ny) => t + (ny > 0.5 ? 0.35 : 0.05)));
      if (i > 0) for (const s of [-1, 1]) {
        metal.push(withTone(buildBlock([0.24, 0.045, 0.012], [x0, y0 + 0.045, s * 0.022]), 0.1));
        for (const dx of [-0.07, 0.07]) rivets.push({ position: [x0 + dx, y0 + 0.045, s * 0.029], size: [PX * 0.8, PX * 0.8], normal: [0, 0, s], tone: 0.4 });
      }
    });
  } else {
    const H2 = 0.4, tf = 0.06, tw = 0.05, W4 = 0.2;
    const Wb = p.model === "beam-rail" ? 0.28 : W4;
    const tb = p.model === "beam-rail" ? 0.07 : tf;
    top = y0 + H2;
    running = y0 + tb;
    flangeW = Wb;
    const webY0 = y0 + tb, webY1 = top - tf, webH = webY1 - webY0, webY = (webY0 + webY1) / 2;
    cuts.slice(1).forEach((x1, i) => {
      const x0 = cuts[i], l = x1 - x0 - 6e-3, cx = (x0 + x1) / 2, t = sectionTone[i];
      metal.push(withTone(buildBlock([l, tf, W4], [cx, top - tf / 2, 0]), (x, y2, z, nx, ny) => t + (ny > 0.5 ? -0.17 : 0.08)));
      metal.push(withTone(buildBlock([l, webH, tw], [cx, webY, 0]), t - 0.3));
      metal.push(withTone(buildBlock([l, tb, Wb], [cx, y0 + tb / 2, 0]), (x, y2, z, nx, ny) => t + (ny > 0.5 ? -0.12 : 0.05)));
      if (p.model === "beam-rail") {
        for (const s of [-1, 1]) metal.push(withTone(buildBlock([l, 4e-3, 0.05], [cx, running + 2e-3, s * (tw / 2 + 0.045)]), 0.55));
      }
    });
    const pitch = rng.range(1.1, 1.6);
    const stiffeners = [];
    for (let x = -L2 / 2 + pitch / 2 + rng.range(0, 0.3); x < L2 / 2 - 0.2; x += pitch) {
      if (joints.some((j) => Math.abs(j - x) < 0.3)) continue;
      stiffeners.push(x);
      for (const s of [-1, 1]) {
        const d = (Math.min(W4, Wb) - tw) / 2 - 0.01;
        metal.push(withTone(buildBlock([0.025, webH, d], [x, webY, s * (tw / 2 + d / 2)]), 0.12));
      }
    }
    for (const x of joints) {
      for (const s of [-1, 1]) {
        metal.push(withTone(buildBlock([0.34, webH - 0.03, 0.014], [x, webY, s * (tw / 2 + 7e-3)]), 0.15));
        for (const dx of [-0.11, 0, 0.11]) for (const dy of [-1, 1]) {
          rivets.push({ position: [x + dx, webY + dy * webH * 0.26, s * (tw / 2 + 0.018)], size: [PX, PX], normal: [0, 0, s], tone: 0.45 });
        }
      }
      metal.push(withTone(buildBlock([0.36, 0.012, W4 - 0.02], [x, top + 6e-3, 0]), -0.05));
      for (const dx of [-0.12, -0.04, 0.04, 0.12]) for (const dz of [-1, 1]) {
        rivets.push({ position: [x + dx, top + 0.0135, dz * 0.05], size: [PX * 0.9, PX * 0.9], normal: [0, 1, 0], tone: 0.35 });
      }
    }
    const near = (x, list, d) => list.some((j) => Math.abs(j - x) < d);
    for (let x = -L2 / 2 + 0.125; x < L2 / 2 - 0.05; x += 0.25) {
      if (near(x, joints, 0.22)) continue;
      for (const s of [-1, 1]) {
        if (rng.next() > 0.05) rivets.push({ position: [x + s * 0.0625, top + 2e-3, s * 0.055], size: [PX * 0.9, PX * 0.9], normal: [0, 1, 0], tone: 0.3 });
        if (near(x, stiffeners, 0.06)) continue;
        if (rng.next() > 0.05) rivets.push({ position: [x, webY + 0.08, s * (tw / 2 + 3e-3)], size: [PX * 0.9, PX * 0.9], normal: [0, 0, s], tone: 0.5 });
      }
    }
    const streaks = { new: 2, patinated: 6, verdigris: 12 }[p.patina] + rng.int(0, 3);
    for (let k = 0; k < streaks; k++) {
      const x = rng.range(-L2 / 2 + 0.2, L2 / 2 - 0.2), s = rng.next() < 0.5 ? -1 : 1;
      const h = rng.range(0.08, webH - 0.02);
      rivets.push({ position: [x, webY1 - h / 2, s * (tw / 2 + 2e-3)], size: [PX * 0.7, h], normal: [0, 0, s], tone: -0.55 });
    }
    if (p.support === "corbels") {
      for (const s of [-1, 1]) {
        const xw = s * L2 / 2, xi = s * (L2 / 2 - 0.55);
        const outline = [[xw, 0], [xi, 0], [xi, 0.12], [s * (L2 / 2 - 0.22), 0.38], [xw, 0.38]];
        const g = buildPrism(outline, -0.17, () => 0.17);
        g.rotateX(Math.PI / 2);
        g.translate(0, y0 - 0.015, 0);
        const t = rng.range(-0.06, 0.06);
        stone.push(withTone(g, (x, y2, z, nx, ny) => t + (ny > 0.5 ? 0.1 : 0)));
        metal.push(withTone(buildBlock([0.5, 0.015, Wb + 0.06], [s * (L2 / 2 - 0.26), y0 - 75e-4, 0]), -0.05));
      }
    } else if (p.support === "brackets") {
      for (const s of [-1, 1]) endBracket(metal, rivets, s, L2, y0, top, Wb);
    }
  }
  const along = (step) => {
    const n = Math.max(2, Math.round(L2 / step) + 1);
    return Array.from({ length: n }, (_, i) => -L2 / 2 + 0.3 + i * (L2 - 0.6) / (n - 1));
  };
  if (p.support === "consoles") {
    for (const x of along(2)) {
      const arm = y0 - 0.06;
      metal.push(withTone(buildBlock([0.16, 0.5, 0.025], [x, arm - 0.18, -WALL3 + 0.0125]), -0.1));
      metal.push(withTone(beam([x, arm + 0.03, -WALL3 + 0.02], [x, arm + 0.03, flangeW / 2 + 0.03], 0.08, 0.06), 0.05));
      metal.push(withTone(beam([x, arm - 0.4, -WALL3 + 0.03], [x, arm, -0.02], 0.05, 0.04), -0.05));
      for (const dy of [0.02, -0.36]) rivets.push({ position: [x, arm + dy, -WALL3 + 0.027], size: [PX, PX], normal: [0, 0, 1], tone: 0.4 });
    }
  } else if (p.support === "hangers") {
    for (const x of along(2)) {
      metal.push(withTone(buildBlock([0.03, HANG, 0.03], [x, top + HANG / 2, 0]), 0.05));
      metal.push(withTone(buildBlock([0.08, 0.05, flangeW + 0.04], [x, top + 0.025, 0]), 0.1));
      metal.push(withTone(buildBlock([0.14, 0.02, 0.14], [x, top + HANG - 0.01, 0]), -0.25));
      metal.push(withTone(buildBlock([0.07, 0.05, 0.07], [x, top + HANG * 0.55, 0]), 0.2));
    }
  } else if (p.support === "floor" && rail) {
    for (const x of along(0.6)) {
      metal.push(withTone(buildBlock([0.08, 0.014, 0.22], [x, 7e-3, 0]), -0.15));
      for (const s of [-1, 1]) rivets.push({ position: [x, 0.0145, s * 0.085], size: [PX * 0.8, PX * 0.8], normal: [0, 1, 0], tone: 0.4 });
    }
  } else if (p.support === "floor") {
    for (const s of [-1, 1]) metal.push(withTone(buildBlock([0.12, 0.08, 0.5], [s * L2 * 0.32, 0.04, 0]), -0.7));
  } else if (rail && (p.support === "corbels" || p.support === "brackets")) {
    for (const s of [-1, 1]) endBracket(metal, rivets, s, L2, y0, top, flangeW);
  }
  const lift = p.support === "floor" && !rail ? 0.08 : 0;
  if (rivets.length) metal.push(buildQuads(rivets));
  const ramp = (rail ? RAIL_METAL : BEAM_METAL)[p.patina];
  const group = new THREE64.Group();
  group.name = meta92.name;
  const add = (name, geometries, material) => {
    if (!geometries.length) return;
    const geometry = mergeToned(geometries);
    if (lift) geometry.translate(0, lift, 0);
    const mesh = new THREE64.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add("metal", metal, metalMaterial(ramp, { id: 30, tone: true }));
  add("stone", stone, stoneMaterial(STONES.smoked, { seed: p.seed % 97, id: 20 }));
  const y = running + lift;
  group.userData.rail = {
    start: new THREE64.Vector3(-L2 / 2, y, 0),
    end: new THREE64.Vector3(L2 / 2, y, 0),
    running: y,
    underside: y0 + lift,
    top: top + lift,
    length: L2,
    wall: -WALL3
  };
  group.userData.asset = { id: meta92.id, params: p };
  return group;
}
function endBracket(metal, rivets, s, L2, y0, top, w) {
  const xw = s * L2 / 2;
  metal.push(withTone(buildBlock([0.025, 0.8, w + 0.12], [xw - s * 0.0125, y0 - 0.2, 0]), -0.1));
  metal.push(withTone(buildBlock([0.5, 0.025, w + 0.04], [xw - s * 0.25, y0 - 0.0125, 0]), 0.05));
  for (const dz of [-1, 1]) {
    metal.push(withTone(beam([xw - s * 0.02, y0 - 0.55, dz * (w / 2 - 0.01)], [xw - s * 0.45, y0 - 0.02, dz * (w / 2 - 0.01)], 0.04, 0.03), -0.05));
  }
  for (const dy of [-0.08, -0.5]) for (const dz of [-1, 1]) {
    rivets.push({ position: [xw - s * 0.027, y0 + dy, dz * (w / 2 + 0.02)], size: [PX, PX], normal: [-s, 0, 0], tone: 0.4 });
  }
  void top;
}

// src/assets/furniture/storage/tool-rack.js
var tool_rack_exports = {};
__export(tool_rack_exports, {
  create: () => create93,
  dispose: () => disposeObject,
  meta: () => meta93,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE65 from "three";
var FILLS2 = {
  some: "Quelques outils pris",
  full: "Plein",
  empty: "Presque vide"
};
var PAINT2 = { ramp: ["#5f5a5c", "#948f86", "#bfb9a9", "#d9d2bc"] };
var W2 = 2;
var H = 1.2;
var BOTTOM = 1;
var BOARD = 0.04;
var TOOLS2 = {
  hammer: [[0.035, 0.28, 0, -0.14, 0, 0], [0.14, 0.05, 0, 0.02, 0, 1]],
  mallet: [[0.03, 0.24, 0, -0.14, 0, 0], [0.13, 0.08, 0, 0.02, 0, 0]],
  wrench: [[0.032, 0.26, 0, -0.13, 0, 1], [0.085, 0.04, 0, 0.02, 0, 1], [0.022, 0.05, -0.03, 0.06, 0, 1], [0.022, 0.05, 0.03, 0.06, 0, 1]],
  pliers: [[0.026, 0.19, -0.022, -0.14, -0.12, 1], [0.026, 0.19, 0.022, -0.14, 0.12, 1], [0.05, 0.08, 0, 0, 0, 1]],
  saw: [[0.36, 0.024, 0, 0, 0, 1], [0.024, 0.13, -0.17, -0.06, 0, 1], [0.024, 0.13, 0.17, -0.06, 0, 1], [0.34, 0.016, 0, -0.115, 0, 1], [0.045, 0.1, 0.205, -0.03, 0.4, 0]],
  screwdriver: [[0.045, 0.11, 0, -0.06, 0, 0], [0.02, 0.15, 0, -0.19, 0, 1]],
  file: [[0.038, 0.09, 0, -0.05, 0, 0], [0.03, 0.22, 0, -0.2, 0, 1]],
  chisel: [[0.045, 0.1, 0, -0.06, 0, 0], [0.032, 0.14, 0, -0.18, 0, 1]],
  compass: [[0.045, 0.045, 0, 0, 0, 1], [0.02, 0.2, -0.03, -0.1, -0.2, 1], [0.02, 0.2, 0.03, -0.1, 0.2, 1]],
  square: [[0.22, 0.032, 0.09, 0, 0, 1], [0.032, 0.17, 0, -0.07, 0, 0]],
  snips: [[0.028, 0.16, -0.02, -0.12, -0.18, 0], [0.028, 0.16, 0.02, -0.12, 0.18, 0], [0.045, 0.1, 0, 0, 0, 1]],
  caliper: [[0.028, 0.3, 0, -0.12, 0, 1], [0.07, 0.03, 0.03, 0.02, 0, 1], [0.06, 0.03, 0.025, -0.06, 0, 1]]
};
var ORDER = ["hammer", "mallet", "wrench", "pliers", "saw", "screwdriver", "file", "chisel", "compass", "square", "snips", "caliper"];
var WIDTH = { saw: 0.44, square: 0.3 };
var params58 = {
  seed: seedParam("Change l'ordre des emplacements, les outils manquants, les tons des planches, l'usure de la peinture, le pench\xE9 des outils."),
  fill: choiceParam("Garni", FILLS2, "Tous les outils \xE0 leur place, quelques-uns pris (leur silhouette peinte reste vide), ou presque tous pris.")
};
var meta93 = {
  id: "furniture/storage/tool-rack",
  name: "R\xE2telier \xE0 outils",
  nameEn: "Tool rack",
  category: "furniture",
  subcategory: "storage",
  description: "R\xE2telier mural de l'Atelier du Complexe : planche de ch\xEAne noirci \xE0 crochets de bronze o\xF9 chaque outil a sa silhouette peinte en blanc us\xE9 ; un outil pris laisse sa forme blanche vide. Marteau, cl\xE9, pince, scie, compas, \xE9querre... sur deux rangs, et une tablette. Plein, quelques outils pris, presque vide. Fiche ATE-05.",
  tags: [
    "r\xE2telier",
    "panneau \xE0 outils",
    "outils",
    "silhouettes",
    "peinture",
    "crochets",
    "marteau",
    "cl\xE9",
    "pince",
    "scie",
    "compas",
    "\xE9querre",
    "ch\xEAne noirci",
    "bronze",
    "mural",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "rangement",
    "int\xE9rieur",
    "tool rack",
    "pegboard",
    "tools",
    "shadow board",
    "paint",
    "hooks",
    "hammer",
    "wrench",
    "pliers",
    "saw",
    "compass",
    "square",
    "blackened oak",
    "bronze fittings",
    "wall mounted",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "storage",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au pied du mur, au milieu de la planche ; le dos contre le mur (z = 0), les outils vers +z ; le bas de la planche \xE0 1,0 m",
  footprint: { radius: 1.05, height: 2.2 },
  animated: [],
  params: params58,
  variants: variantsOf("fill", params58.fill)
};
function create93(given = {}) {
  const p = resolveParams(meta93.params, given);
  const rng = createRng(p.seed * 7919 + 733);
  const wood = [], metal = [], paint = [];
  const z0 = BOARD;
  const plankH = H / 3;
  for (let k = 0; k < 3; k++) {
    const t = rng.range(-0.08, 0.08);
    const y = BOTTOM + plankH * (k + 0.5);
    wood.push(withTone(buildBlock([W2, plankH - 8e-3, BOARD], [0, y, BOARD / 2]), (x, yy, z, nx, ny) => t + (ny > 0.5 ? 0.12 : 0) - (nx || ny < -0.5 ? 0.12 : 0)));
  }
  wood.push(withTone(buildBlock([W2 - 0.01, H - 0.01, BOARD - 0.012], [0, BOTTOM + H / 2, BOARD / 2 - 4e-3]), -0.8));
  for (const s of [-1, 1]) wood.push(withTone(buildBlock([0.08, H + 0.16, 0.025], [s * (W2 / 2 - 0.15), BOTTOM + H / 2, -0]), -0.25));
  const shelfY = BOTTOM + 0.04;
  wood.push(withTone(buildBlock([W2 - 0.2, 0.03, 0.15], [0, shelfY, z0 + 0.075]), (x, y, z, nx, ny) => ny > 0.5 ? 0.15 : -0.1));
  for (const s of [-1, 1]) {
    const x = s * (W2 / 2 - 0.3);
    metal.push(withTone(beam([x, shelfY - 0.015, z0 + 0.13], [x, shelfY - 0.16, z0 + 5e-3], PX * 0.5, PX * 0.5), -0.1));
    metal.push(withTone(buildBlock([0.025, 0.012, 0.14], [x, shelfY - 0.021, z0 + 0.07]), 0.05));
  }
  let bx = -W2 / 2 + 0.2;
  while (bx < W2 / 2 - 0.25) {
    const w = rng.range(0.1, 0.2);
    if (rng.chance(0.55)) {
      const h = rng.range(0.05, 0.1);
      if (rng.chance(0.35)) metal.push(withTone(plain(new THREE65.CylinderGeometry(0.045, 0.045, h + 0.03, 6)).translate(bx + 0.045, shelfY + 0.015 + (h + 0.03) / 2, z0 + 0.08), (x, y, z, nx, ny) => ny > 0.5 ? -0.6 : 0.05));
      else wood.push(withTone(buildBlock([w, h, 0.11], [bx + w / 2, shelfY + 0.015 + h / 2, z0 + 0.075]), (x, y, z, nx, ny) => ny > 0.5 ? 0.2 : 0.02));
    }
    bx += w + rng.range(0.05, 0.15);
  }
  const order = ORDER.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const missing = { full: 0, some: rng.int(2, 4), empty: rng.int(9, 11) }[p.fill];
  const gone = /* @__PURE__ */ new Set();
  while (gone.size < missing) gone.add(rng.int(0, order.length - 1));
  const rows = [order.slice(0, 6), order.slice(6)];
  const slots = [];
  const wear = (k) => rng.chance(0.25) ? -0.35 : rng.range(-0.08, 0.1);
  rows.forEach((row, r) => {
    const hookY = BOTTOM + H - 0.12 - r * 0.5;
    const total = row.reduce((sum, t) => sum + (WIDTH[t] ?? 0.24), 0);
    const gap = (W2 - 0.2 - total) / (row.length - 1);
    let x = -W2 / 2 + 0.1;
    row.forEach((tool, i) => {
      const w = WIDTH[tool] ?? 0.24;
      const cx = x + w / 2;
      x += w + gap;
      const index = r * 6 + i;
      const present = !gone.has(index);
      const tilt = present ? rng.range(-0.06, 0.06) : 0;
      const m = new THREE65.Matrix4().makeRotationZ(tilt).setPosition(cx, hookY, 0);
      const paintTone = wear(index);
      for (const [w2, h2, px, py, a, mat] of TOOLS2[tool]) {
        const s = buildBlock([w2 + PX * 1.1, h2 + PX * 1.1, 3e-3], [cx + px, hookY + py, z0 + 15e-4], [0, 0, a]);
        paint.push(withTone(s, paintTone));
        if (!present) continue;
        const g = buildBlock([w2, h2, mat ? 0.018 : 0.026], [px, py, z0 + 0.03], [0, 0, a]).applyMatrix4(m);
        if (mat) metal.push(withTone(g, (xx, y, z, nx, ny, nz) => nz > 0.5 ? -0.18 : ny > 0.5 ? 0.25 : -0.3));
        else wood.push(withTone(g, (xx, y, z, nx, ny, nz) => nz > 0.5 ? 0.45 : 0.25));
      }
      metal.push(withTone(beam([cx, hookY + 0.045, z0], [cx, hookY + 0.045, z0 + 0.06], PX * 0.5, PX * 0.5), 0.3));
      metal.push(withTone(beam([cx, hookY + 0.04, z0 + 0.055], [cx, hookY + 0.08, z0 + 0.055], PX * 0.45, PX * 0.45), 0.4));
      slots.push({ tool, present, hook: new THREE65.Vector3(cx, hookY + 0.06, z0 + 0.06) });
    });
  });
  const flecks = [];
  for (let i = 0; i < rng.int(3, 7); i++) flecks.push({ position: [rng.range(-0.95, 0.95), BOTTOM + rng.range(0.1, 1.1), z0 + 1e-3], size: [PX * 0.4, PX * rng.range(0.4, 1)], normal: [0, 0, 1], tone: -0.2 });
  paint.push(buildQuads(flecks));
  const group = new THREE65.Group();
  group.name = meta93.name;
  const woodMesh = new THREE65.Mesh(mergeToned(wood), createToonMaterial({
    ramp: WOODS.blackenedOak.ramp,
    ink: WOODS.blackenedOak.ink,
    steps: [0.26, 0.48, 0.74],
    tone: true,
    crease: true,
    pattern: "speckle",
    patternParams: [16, 0.05, 0.12, 1],
    seed: p.seed % 97,
    id: 20
  }));
  woodMesh.name = "wood";
  const metalMesh = new THREE65.Mesh(mergeToned(metal), metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  metalMesh.name = "bronze";
  const paintMesh = new THREE65.Mesh(mergeToned(paint), createToonMaterial({ ramp: PAINT2.ramp, steps: [0.25, 0.5, 0.75], tone: true, outline: false, id: 21 }));
  paintMesh.name = "paint";
  for (const mesh of [woodMesh, metalMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  paintMesh.receiveShadow = true;
  group.add(woodMesh, metalMesh, paintMesh);
  group.userData.rack = { slots };
  group.userData.asset = { id: meta93.id, params: p };
  return group;
}

// src/assets/furniture/tables/light-table.js
var light_table_exports = {};
__export(light_table_exports, {
  create: () => create94,
  dispose: () => disposeObject,
  meta: () => meta94,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE66 from "three";
var STATES12 = { on: "Allum\xE9e", off: "\xC9teinte" };
var HALOS5 = { off: "Sans halo", on: "\xC9claire le d\xE9cor (dans le noir)" };
var MILKY = { ramp: ["#45484e", "#6c7074", "#999b98", "#c2c2ba"], ink: "#24262a" };
var params59 = {
  seed: seedParam("Change les feuilles de cuivre (nombre, place, dessin grav\xE9), la r\xE8gle et le compas, les tons du bronze."),
  state: choiceParam("Lumi\xE8re", STATES12, "Verre \xE9clair\xE9 par-dessous en ambre p\xE2le, ou \xE9teint (gris laiteux)."),
  tilt: numberParam("Inclinaison", 10, 0, 20, "Le plateau se rel\xE8ve vers l'arri\xE8re, charni\xE8re \xE0 l'avant.", { step: 1, unit: "\xB0" }),
  halo: choiceParam("Halo", HALOS5, "Allum\xE9e, la table \xE9claire le d\xE9cor autour d'elle dans le noir (une des 12 lumi\xE8res de halo de la sc\xE8ne).")
};
var meta94 = {
  id: "furniture/tables/light-table",
  name: "Table \xE0 calques lumineuse",
  nameEn: "Light table",
  category: "furniture",
  subcategory: "tables",
  description: "Table \xE0 calques de l'Atelier du Complexe : caisson de bronze \xE0 plateau inclinable, verre d\xE9poli \xE9clair\xE9 par-dessous en ambre p\xE2le (la lumi\xE8re filtre par les fentes), feuilles de cuivre fin grav\xE9es de plans tenues par quatre pinces, r\xE8gle et compas. Allum\xE9e ou \xE9teinte. Fiche ATE-15.",
  tags: [
    "table \xE0 calques",
    "table lumineuse",
    "plateau inclinable",
    "verre d\xE9poli",
    "lumi\xE8re",
    "ambre",
    "feuilles de cuivre",
    "plans",
    "gravure",
    "pinces",
    "r\xE8gle",
    "compas",
    "caisson",
    "bronze",
    "dessin",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "meuble",
    "int\xE9rieur",
    "light table",
    "tracing table",
    "drafting table",
    "tilting top",
    "frosted glass",
    "backlight",
    "amber glow",
    "copper sheets",
    "blueprints",
    "engraving",
    "clips",
    "ruler",
    "drafting compass",
    "bronze fittings",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "furniture",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre ; l'avant (charni\xE8re) vers +z",
  footprint: { radius: 0.92, height: 1.25 },
  animated: [],
  params: params59,
  variants: [
    { id: "on", name: "Allum\xE9e", params: {} },
    { id: "flat", name: "Plateau \xE0 plat", params: { tilt: 0 } },
    { id: "off", name: "\xC9teinte, relev\xE9e", params: { state: "off", tilt: 20 } }
  ]
};
var W3 = 1.5;
var D = 1;
var HINGE = 0.9;
var BOX = 0.16;
var lit3 = (t = 0) => (x, y, z, nx, ny) => t + (ny > 0.5 ? 0.12 : ny < -0.5 ? -0.3 : 0);
function drawing(rng, w, d) {
  const kind = rng.pick(["plan", "gear", "section"]);
  const s = [];
  const hw = w / 2 - 0.05, hd = d / 2 - 0.05;
  if (kind === "plan") {
    const door = rng.range(-hw * 0.5, hw * 0.5);
    s.push([-hw, -hd, door - 0.04, -hd], [door + 0.04, -hd, hw, -hd], [hw, -hd, hw, hd], [hw, hd, -hw, hd], [-hw, hd, -hw, -hd]);
    const x = rng.range(-hw * 0.4, hw * 0.4);
    s.push([x, -hd, x, rng.range(0, hd * 0.6)]);
    if (rng.chance(0.6)) s.push([x, 0, hw, 0]);
  } else if (kind === "gear") {
    const r = Math.min(hw, hd) * 0.9;
    for (let i = 0; i < 8; i++) {
      const a0 = i / 8 * Math.PI * 2, a1 = (i + 1) / 8 * Math.PI * 2;
      s.push([Math.cos(a0) * r, Math.sin(a0) * r, Math.cos(a1) * r, Math.sin(a1) * r]);
    }
    s.push([-r * 0.4, 0, r * 0.4, 0], [0, -r * 0.4, 0, r * 0.4]);
  } else {
    const n = rng.int(3, 4);
    let x = -hw, z = hd;
    for (let i = 0; i < n; i++) {
      const x1 = x + 2 * hw / n, z1 = z - rng.range(0.04, 2 * hd / n);
      s.push([x, z, x1, z], [x1, z, x1, z1]);
      x = x1;
      z = z1;
    }
    s.push([-hw, -hd + 0.03, hw, -hd + 0.03]);
  }
  return s;
}
function create94(given = {}) {
  const p = resolveParams(meta94.params, given);
  const rng = createRng(p.seed * 5281 + 443);
  const bronze = [], copper = [], glass = [];
  const tone = rng.range(-0.06, 0.06);
  const a = THREE66.MathUtils.degToRad(p.tilt);
  const top = new THREE66.Matrix4().makeTranslation(0, HINGE, D / 2).multiply(new THREE66.Matrix4().makeRotationX(a));
  const tb = [], tc = [], tg = [];
  tb.push(withTone(buildBlock([W3, 0.03, 0.05], [0, -0.015, -0.025]), lit3(tone - 0.12)));
  tb.push(withTone(buildBlock([W3, 0.03, 0.05], [0, -0.015, -D + 0.025]), lit3(tone - 0.12)));
  for (const s of [-1, 1]) tb.push(withTone(buildBlock([0.05, 0.03, D - 0.1], [s * (W3 / 2 - 0.025), -0.015, -D / 2]), lit3(tone - 0.12)));
  tb.push(withTone(buildBlock([W3, BOX - 0.03, 0.03], [0, -0.03 - (BOX - 0.03) / 2, -0.015]), lit3(tone)));
  tb.push(withTone(buildBlock([W3, BOX - 0.03, 0.03], [0, -0.03 - (BOX - 0.03) / 2, -D + 0.015]), lit3(tone)));
  for (const s of [-1, 1]) tb.push(withTone(buildBlock([0.03, BOX - 0.03, D - 0.06], [s * (W3 / 2 - 0.015), -0.03 - (BOX - 0.03) / 2, -D / 2]), lit3(tone)));
  tb.push(withTone(buildBlock([W3 - 0.06, 0.02, D - 0.06], [0, -BOX + 0.01, -D / 2]), -0.4));
  const slit = (size, position) => tg.push(buildBlock(size, position));
  for (let i = 0; i < 7; i++) slit([0.1, 0.022, 6e-3], [-0.6 + i * 0.2, -0.09, 3e-3]);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) slit([6e-3, 0.022, 0.1], [s * (W3 / 2 + 3e-3), -0.09, -0.15 - i * 0.23]);
  tg.push(buildBlock([W3 - 0.1, 0.012, D - 0.1], [0, -0.012, -D / 2]));
  const sheets = rng.int(1, 4);
  for (let k = 0; k < sheets; k++) {
    const w = rng.range(0.42, 0.62), d = rng.range(0.32, 0.46);
    const m = new THREE66.Matrix4().makeTranslation(rng.range(-0.4, 0.4), 2e-3 + k * 3e-3, -D / 2 + rng.range(-0.2, 0.2)).multiply(new THREE66.Matrix4().makeRotationY(rng.range(-0.25, 0.25)));
    const t = rng.range(-0.08, 0.08);
    tc.push(withTone(buildBlock([w, 3e-3, d], [0, 0, 0]).applyMatrix4(m), (x, y, z, nx, ny) => t + (ny > 0.5 ? -0.3 : -0.45)));
    if (k === sheets - 1 || rng.chance(0.5)) {
      for (const [x0, z0, x1, z1] of drawing(rng, w, d)) {
        tc.push(withTone(beam([x0, 25e-4, z0], [x1, 25e-4, z1], 0.022, 2e-3).applyMatrix4(m), -0.95));
      }
    }
  }
  for (const z of [-0.03, -D + 0.03]) {
    for (const x of [-0.45 + rng.range(-0.08, 0.08), 0.45 + rng.range(-0.08, 0.08)]) {
      tb.push(withTone(buildBlock([0.06, 0.02, 0.08], [x, 0.012, z]), lit3(0.35)));
      tb.push(withTone(buildBlock([0.03, 0.016, 0.04], [x, 0.03, z + (z > -0.5 ? 0.012 : -0.012)]), lit3(0.25)));
    }
  }
  const ruler = new THREE66.Matrix4().makeTranslation(rng.range(-0.3, 0.3), 6e-3, -0.12 - rng.range(0, 0.12)).multiply(new THREE66.Matrix4().makeRotationY(rng.range(-0.3, 0.3)));
  tb.push(withTone(buildBlock([0.7, 8e-3, 0.06], [0, 0, 0]).applyMatrix4(ruler), lit3(0.35)));
  for (let i = 1; i < 14; i++) tb.push(withTone(buildBlock([8e-3, 3e-3, i % 2 ? 0.014 : 0.026], [-0.35 + i * 0.05, 5e-3, 0.03 - (i % 2 ? 7e-3 : 0.013)]).applyMatrix4(ruler), -0.8));
  const cx = rng.range(-0.55, 0.55), cz = -D / 2 + rng.range(-0.25, 0.25), open = rng.range(0.15, 0.4), turn = rng.range(0, Math.PI * 2);
  for (const s of [-1, 1]) {
    const end = [cx + Math.cos(turn + s * open) * 0.2, 8e-3, cz + Math.sin(turn + s * open) * 0.2];
    tb.push(withTone(beam([cx, 0.012, cz], end, 0.016, 0.012), lit3(0.3)));
  }
  tb.push(withTone(buildBlock([0.04, 0.03, 0.04], [cx, 0.015, cz]), lit3(0.4)));
  for (const g of tb) bronze.push(g.applyMatrix4(top));
  for (const g of tc) copper.push(g.applyMatrix4(top));
  for (const g of tg) glass.push(g.applyMatrix4(top));
  const legTop = HINGE - BOX - 5e-3;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) bronze.push(withTone(buildBlock([0.05, legTop, 0.05], [sx * 0.66, legTop / 2, sz * 0.42]), lit3(tone - 0.05)));
    bronze.push(withTone(buildBlock([0.04, 0.05, 0.84], [sx * 0.66, legTop - 0.03, 0]), lit3(tone)));
    bronze.push(withTone(buildBlock([0.03, 0.03, 0.84], [sx * 0.66, 0.16, 0]), lit3(tone - 0.1)));
    bronze.push(withTone(buildBlock([0.08, 0.02, 0.08], [sx * 0.66, 0.01, 0.42]), -0.2));
    bronze.push(withTone(buildBlock([0.08, 0.02, 0.08], [sx * 0.66, 0.01, -0.42]), -0.2));
    if (a > 0.01) {
      const foot = new THREE66.Vector3(sx * 0.6, legTop - 0.03, -0.4);
      const under = new THREE66.Vector3(sx * 0.6, -BOX, -D * 0.8).applyMatrix4(top);
      bronze.push(withTone(beam(foot, under, 0.025, 0.025), lit3(0.05)));
    }
  }
  for (const sz of [-1, 1]) bronze.push(withTone(buildBlock([1.32, 0.05, 0.04], [0, legTop - 0.03, sz * 0.42]), lit3(tone)));
  bronze.push(withTone(buildBlock([1.32, 0.03, 0.03], [0, 0.16, 0]), lit3(tone - 0.1)));
  for (const x of [-0.5, 0.5]) bronze.push(withTone(buildBlock([0.1, 0.035, 0.035], [x, HINGE - 0.02, D / 2 + 5e-3]), lit3(0.2)));
  const group = new THREE66.Group();
  group.name = meta94.name;
  const on = p.state === "on";
  const glassMaterial = on ? glowMaterial("amber", { level: 3, id: 40 }) : createToonMaterial({ ramp: MILKY.ramp, ink: MILKY.ink, steps: [0.25, 0.5, 0.78], id: 40 });
  for (const [name, list, material, shadow] of [
    ["bronze", bronze, metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }), true],
    ["sheets", copper, metalMaterial(METALS.copper, { id: 31, tone: true, steps: [0.28, 0.46, 0.68, 0.94] }), false],
    ["glass", glass, glassMaterial, false]
  ]) {
    const mesh = new THREE66.Mesh(mergeToned(list), material);
    mesh.name = name;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const lightPoint = new THREE66.Vector3(0, 0.25, -D / 2).applyMatrix4(top);
  const halo = p.halo === "on" && on ? createGlowLight() : null;
  if (halo) {
    glassMaterial.addEventListener("dispose", () => halo.release());
    const color = rgb(GLOWS.amber.light);
    const world = new THREE66.Vector3();
    const baseUpdate = group.updateMatrixWorld.bind(group);
    group.updateMatrixWorld = (force) => {
      baseUpdate(force);
      const flick = Math.sin(Math.floor(sharedUniforms.uTime.value * 4) * 12.9898 + p.seed) * 0.5 + 0.5;
      halo.set(group.localToWorld(world.copy(lightPoint)), color, 2.6 + flick * 0.15, 0.9);
    };
  }
  group.userData.surface = { y: HINGE, size: [W3 - 0.1, D - 0.1], tilt: p.tilt };
  group.userData.lightPoint = lightPoint;
  group.userData.asset = { id: meta94.id, params: p };
  return group;
}

// src/assets/furniture/tables/workbench.js
var workbench_exports = {};
__export(workbench_exports, {
  create: () => create95,
  dispose: () => disposeObject,
  meta: () => meta95,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE67 from "three";
var KINDS8 = {
  central: "\xC9tabli central (2,6 m, \xE9tau, plaque de bronze)",
  watchmaker: "\xC9tabli d'horloger (plateau en U, mini-tiroirs, loupe)"
};
var CLUTTERS = {
  used: "Servi (quelques outils, une pi\xE8ce dans l'\xE9tau)",
  tidy: "Rang\xE9 (rien dessus)",
  busy: "En plein travail (charg\xE9)"
};
var SIZES10 = { central: [2.6, 0.9, 0.92, 0.08], watchmaker: [1.2, 0.7, 0.95, 0.06] };
var FIXED12 = 255;
var JAW = 0;
var HANDLE = 1;
var params60 = {
  seed: seedParam("Change les tons des planches, le c\xF4t\xE9 de l'\xE9tau, les taches d'huile, le tiroir entrouvert, la place des outils et des pi\xE8ces."),
  kind: choiceParam("Mod\xE8le", KINDS8, "\xC9tabli central de l'Atelier, ou \xE9tabli d'horloger du coin sud-est."),
  clutter: choiceParam("Encombrement", CLUTTERS, "Ce qui tra\xEEne dessus : rien, quelques outils et une pi\xE8ce serr\xE9e dans l'\xE9tau, ou tout un chantier.")
};
var meta95 = {
  id: "furniture/tables/workbench",
  name: "\xC9tabli",
  nameEn: "Workbench",
  category: "furniture",
  subcategory: "tables",
  description: "\xC9tabli de l'Atelier du Complexe, en ch\xEAne noirci : \xE9tabli central \xE0 plateau de planches, plaque de bronze encastr\xE9e, \xE9tau de laiton \xE0 vis et deux tiroirs ; ou \xE9tabli d'horloger \xE0 plateau \xE9chancr\xE9, rang\xE9e de mini-tiroirs et loupe binoculaire. Rang\xE9, servi ou en plein travail ; l'\xE9tau s'ouvre et se serre. Fiches ATE-01, ATE-14.",
  tags: [
    "\xE9tabli",
    "\xE9tabli d'horloger",
    "\xE9tau",
    "plateau",
    "ch\xEAne noirci",
    "plaque de bronze",
    "tiroirs",
    "mini-tiroirs",
    "loupe",
    "outils",
    "limaille",
    "taches d'huile",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "mobilier",
    "pilotable",
    "int\xE9rieur",
    "workbench",
    "watchmaker bench",
    "vise",
    "bench top",
    "blackened oak",
    "bronze plate",
    "drawers",
    "small drawers",
    "magnifier",
    "tools",
    "metal filings",
    "oil stains",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "furniture",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre de l'\xE9tabli ; l'avant (tiroirs, \xE9tau, \xE9chancrure) regarde +z",
  footprint: { radius: 1.45, height: 1.4 },
  animated: ["vise"],
  params: params60,
  variants: [
    { id: "central", name: "Central, servi", params: {} },
    { id: "central-busy", name: "Central, en plein travail", params: { clutter: "busy" } },
    { id: "watchmaker", name: "Horloger, servi", params: { kind: "watchmaker" } },
    { id: "watchmaker-tidy", name: "Horloger, rang\xE9", params: { kind: "watchmaker", clutter: "tidy" } }
  ]
};
function create95(given = {}) {
  const p = resolveParams(meta95.params, given);
  const rng = createRng(p.seed * 7919 + 211);
  const [W4, D2, H2, T2] = SIZES10[p.kind];
  const watch = p.kind === "watchmaker";
  const wood = [], metal = [];
  const y0 = H2 - T2;
  const front = D2 / 2;
  const level = { tidy: 0, used: 1, busy: 2 }[p.clutter];
  const notch = watch ? { w: 0.44, d: 0.28 } : null;
  const planks = watch ? 3 : rng.int(4, 5);
  const plankTone = Array.from({ length: planks }, () => rng.range(-0.08, 0.08));
  const plankAt = (z) => Math.min(planks - 1, Math.max(0, Math.floor((z + D2 / 2) / D2 * planks)));
  const stains = Array.from({ length: watch ? 1 : rng.int(2, 4) }, () => ({
    x: rng.range(-0.42, 0.42) * W4,
    z: rng.range(-0.3, 0.3) * D2,
    r: rng.range(0.08, 0.17)
  }));
  const topTone = (x, y, z, nx, ny) => {
    let t = plankTone[plankAt(z)];
    if (ny > 0.5) {
      t -= 0.1;
      if (Math.abs(z) < D2 * 0.25) t += 0.07;
      for (const s of stains) if (Math.hypot(x - s.x, (z - s.z) * 1.4) < s.r) t -= 0.32;
    } else if (ny < -0.5) t -= 0.3;
    return t;
  };
  const tops = notch ? [
    [[W4, T2, D2 - notch.d], [0, y0 + T2 / 2, -notch.d / 2]],
    [[(W4 - notch.w) / 2, T2, notch.d], [-(W4 + notch.w) / 4, y0 + T2 / 2, front - notch.d / 2]],
    [[(W4 - notch.w) / 2, T2, notch.d], [(W4 + notch.w) / 4, y0 + T2 / 2, front - notch.d / 2]]
  ] : [[[W4, T2, D2], [0, y0 + T2 / 2, 0]]];
  for (const [size, at] of tops) wood.push([withTone(gridBlock(size, at, { cell: 0.1 }), topTone), FIXED12]);
  const joints = [];
  for (let k = 1; k < planks; k++) {
    const z = -D2 / 2 + k * D2 / planks;
    if (notch && z > front - notch.d) {
      for (const s of [-1, 1]) joints.push({ position: [s * (W4 + notch.w) / 4, H2 + 1e-3, z], size: [(W4 - notch.w) / 2 - 0.01, PX * 0.4], normal: [0, 1, 0], tone: -0.55 });
    } else joints.push({ position: [0, H2 + 1e-3, z], size: [W4 - 0.01, PX * 0.4], normal: [0, 1, 0], tone: -0.55 });
  }
  if (joints.length) wood.push([buildQuads(joints), FIXED12]);
  const legW = watch ? 0.07 : 0.11;
  const legX = W4 / 2 - legW / 2 - 0.05, legZ = D2 / 2 - legW / 2 - 0.05;
  const apron = watch ? 0.07 : 0.11;
  const legTone = (x, y, z, nx, ny) => -0.12 + (ny > 0.5 ? 0.1 : 0) - 0.1 * (1 - Math.min(1, y / 0.3));
  if (!watch) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) wood.push([withTone(buildBlock([legW, y0, legW], [sx * legX, y0 / 2, sz * legZ]), legTone), FIXED12]);
    wood.push([withTone(buildBlock([2 * legX, apron, 0.03], [0, y0 - apron / 2, legZ + legW / 2 - 0.015]), -0.08), FIXED12]);
    wood.push([withTone(buildBlock([2 * legX, apron, 0.03], [0, y0 - apron / 2, -legZ - legW / 2 + 0.015]), -0.15), FIXED12]);
    for (const sx of [-1, 1]) wood.push([withTone(buildBlock([0.03, apron, 2 * legZ], [sx * (legX + legW / 2 - 0.015), y0 - apron / 2, 0]), -0.12), FIXED12]);
    for (const sz of [-1, 1]) wood.push([withTone(buildBlock([2 * legX, 0.07, 0.05], [0, 0.18, sz * legZ]), legTone), FIXED12]);
    for (const sx of [-1, 1]) wood.push([withTone(buildBlock([0.05, 0.07, 2 * legZ], [sx * legX, 0.18, 0]), legTone), FIXED12]);
    wood.push([withTone(buildBlock([2 * legX - 0.2, 0.025, 2 * legZ - 0.06], [0, 0.225, 0]), (x, y, z, nx, ny) => ny > 0.5 ? -0.15 : -0.3), FIXED12]);
  }
  const drawer = (cx, cy, w, h, z, ajar, tone = -0.02) => {
    const out = ajar ? rng.range(0.08, 0.16) : 0;
    if (ajar) wood.push([withTone(buildBlock([w - 0.03, h - 0.02, out + 0.02], [cx, cy, z - 0.01 + out / 2]), (x, y, zz, nx, ny) => ny > 0.5 ? -0.55 : -0.3), FIXED12]);
    wood.push([withTone(buildBlock([w, h, 0.02], [cx, cy, z + out + 0.01]), tone + 0.12), FIXED12]);
    metal.push([withTone(buildBlock([Math.min(w * 0.4, PX * 2), PX * 0.6, 0.02], [cx, cy, z + out + 0.03]), 0.35), FIXED12]);
  };
  if (!watch) {
    const ajar = rng.int(-1, 1);
    for (const [k, s] of [[0, -1], [1, 1]]) drawer(s * W4 * 0.2, y0 - apron / 2, 0.55, apron - 0.025, legZ + legW / 2, ajar === k);
  } else {
    const cw = (W4 - notch.w) / 2 - 0.04;
    const ajar = rng.int(0, 5);
    for (const [k, s] of [[0, -1], [1, 1]]) {
      const cx = s * (notch.w / 2 + cw / 2 + 0.02);
      wood.push([withTone(buildBlock([cw, y0 - 0.06, D2 - 0.08], [cx, 0.06 + (y0 - 0.06) / 2, -0.01]), (x, y, z, nx, ny) => -0.18 + (ny > 0.5 ? 0.1 : 0)), FIXED12]);
      wood.push([withTone(buildBlock([cw - 0.04, 0.06, D2 - 0.12], [cx, 0.03, -0.01]), -0.6), FIXED12]);
      const dh = (y0 - 0.1) / 3;
      for (let r = 0; r < 3; r++) drawer(cx, y0 - 0.02 - dh / 2 - r * dh, cw - 0.04, dh - 0.03, D2 / 2 - 0.05, ajar === k * 3 + r, -0.02 + r % 2 * 0.04);
    }
    wood.push([withTone(buildBlock([notch.w, y0 - 0.35, 0.02], [0, 0.35 + (y0 - 0.35) / 2, front - notch.d - 0.02]), -0.35), FIXED12]);
    const lip = PX * 0.5, lh = 0.025;
    metal.push([withTone(buildBlock([W4, lh, lip], [0, H2 + lh / 2, -D2 / 2 + lip / 2]), 0.05), FIXED12]);
    for (const s of [-1, 1]) metal.push([withTone(buildBlock([lip, lh, D2 - lip], [s * (W4 / 2 - lip / 2), H2 + lh / 2, lip / 2]), 0.15), FIXED12]);
    const mw = W4 - 0.12, mh = 0.16, md = 0.14;
    const mz = -D2 / 2 + lip + md / 2;
    wood.push([withTone(buildBlock([mw, mh, md], [0, H2 + mh / 2, mz]), (x, y, z, nx, ny) => ny > 0.5 ? -0.02 : -0.4), FIXED12]);
    const faces = [], knobs = [];
    const fw = mw / 6, fh = mh / 2;
    const pulled = level > 0 ? rng.int(0, 11) : -1;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) {
      const x = -mw / 2 + fw * (c + 0.5), y = H2 + fh * (r + 0.5);
      const k = r * 6 + c;
      const out = k === pulled ? 0.05 : 0;
      if (out) wood.push([withTone(buildBlock([fw - PX * 0.6, fh - PX * 0.6, out], [x, y, mz + md / 2 + out / 2]), -0.5), FIXED12]);
      faces.push({ position: [x, y, mz + md / 2 + 2e-3 + out], size: [fw - PX * 0.55, fh - PX * 0.55], normal: [0, 0, 1], tone: rng.range(-0.06, 0.08) + (r ? 0.04 : 0) });
      knobs.push({ position: [x, y, mz + md / 2 + 4e-3 + out], size: [PX * 0.6, PX * 0.6], normal: [0, 0, 1], tone: 0.5 });
    }
    wood.push([buildQuads(faces), FIXED12]);
    metal.push([buildQuads(knobs), FIXED12]);
  }
  const viseSide = rng.chance(0.5) ? 1 : -1;
  if (!watch) {
    const px = -viseSide * W4 * 0.17, pz = -D2 * 0.08;
    metal.push([withTone(gridBlock([1, 0.012, 0.6], [px, H2 + 2e-3, pz], { cell: 0.1 }), (x, y, z, nx, ny) => {
      if (ny < 0.5) return -0.2;
      let t = 0;
      for (const s of stains) if (Math.hypot(x - s.x, (z - s.z) * 1.4) < s.r * 0.8) t -= 0.25;
      return t + (Math.hypot(x - px, z - pz) < 0.2 ? 0.08 : 0);
    }), FIXED12]);
    const rivets = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rivets.push({ position: [px + sx * 0.46, H2 + 85e-4, pz + sz * 0.26], size: [PX * 0.6, PX * 0.6], normal: [0, 1, 0], tone: 0.45 });
    metal.push([buildQuads(rivets), FIXED12]);
  }
  const vs = watch ? 0.5 : 1;
  const vx = watch ? viseSide * (W4 / 2 - 0.12) : viseSide * (W4 / 2 - 0.42);
  const jw = 0.3 * vs, jh = 0.15 * vs, jt = 0.07 * vs, drop = 0.14 * vs;
  const jawZ = front + 0.04 * vs;
  const vise = { open: 0, jaws: new THREE67.Vector3(vx, H2 + jh / 2, jawZ), minGap: watch ? 6e-3 : 0.012, maxGap: 0.16 * vs };
  const brass2 = (top, side) => (x, y, z, nx, ny) => ny > 0.5 ? top : side;
  metal.push([withTone(buildBlock([0.16 * vs, 0.045 * vs, 0.3 * vs], [vx, H2 + 0.0225 * vs, jawZ - 0.15 * vs]), brass2(0.05, -0.3)), FIXED12]);
  metal.push([withTone(buildBlock([jw, jh, jt], [vx, H2 + jh / 2, jawZ - jt / 2]), brass2(0.45, 0.18)), FIXED12]);
  metal.push([withTone(buildBlock([jw * 0.6, 0.11 * vs, 0.12 * vs], [vx, y0 - 0.055 * vs, front - 0.04 * vs]), -0.45), FIXED12]);
  const jz = jawZ + vise.minGap + jt / 2;
  const screwY = H2 - drop / 2;
  metal.push([withTone(buildBlock([jw, jh + drop, jt], [vx, H2 + (jh - drop) / 2, jz]), (x, y, z, nx, ny, nzz) => ny > 0.5 ? 0.45 : nzz > 0.5 ? 0.25 : 0.05), JAW]);
  metal.push([withTone(buildBlock([jw + 0.01, PX * 0.6, jt + 0.01], [vx, H2 - drop * 0.15, jz]), -0.5), JAW]);
  const hub = new THREE67.Vector3(vx, screwY, jz + jt / 2 + 0.12 * vs);
  metal.push([withTone(beam([vx, screwY, jz + jt / 2], hub, PX * 0.7 * Math.max(vs, 0.7), PX * 0.7 * Math.max(vs, 0.7), Math.PI / 4), 0.3), JAW]);
  metal.push([withTone(plain(new THREE67.CylinderGeometry(0.03 * vs + 6e-3, 0.03 * vs + 6e-3, 0.04 * vs, 8)).rotateX(Math.PI / 2).translate(hub.x, hub.y, hub.z), 0.15), HANDLE]);
  metal.push([withTone(beam([vx - 0.18 * vs, hub.y, hub.z], [vx + 0.18 * vs, hub.y, hub.z], PX * 0.6, PX * 0.6), 0.35), HANDLE]);
  for (const s of [-1, 1]) metal.push([withTone(plain(new THREE67.SphereGeometry(0.022 * vs + 8e-3, 6, 4)).translate(vx + s * 0.19 * vs, hub.y, hub.z), -0.45), HANDLE]);
  const handleSpin = rng.range(0.6, 1.2);
  const tools = [];
  const free = (x0, x1, z0, z1, r) => {
    for (let tries = 0; tries < 12; tries++) {
      const x = rng.range(x0, x1), z = rng.range(z0, z1);
      if (Math.abs(x - vx) < 0.25 && z > jawZ - 0.25) continue;
      if (tools.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r)) {
        tools.push({ x, z, r });
        return [x, z];
      }
    }
    return null;
  };
  const hammer = (x, z, a) => {
    const c = Math.cos(a), s = Math.sin(a);
    wood.push([withTone(beam([x - c * 0.18, H2 + 0.02, z - s * 0.18], [x + c * 0.14, H2 + 0.02, z + s * 0.14], 0.04, 0.035), 0.5), FIXED12]);
    metal.push([withTone(buildBlock([0.06, 0.06, 0.17], [x + c * 0.17, H2 + 0.03, z + s * 0.17], [0, -a, 0]), brass2(0.15, -0.35)), FIXED12]);
  };
  const file = (x, z, a) => {
    const c = Math.cos(a), s = Math.sin(a);
    metal.push([withTone(beam([x - c * 0.1, H2 + 0.01, z - s * 0.1], [x + c * 0.16, H2 + 0.01, z + s * 0.16], 0.04, 0.018), brass2(0.1, -0.4)), FIXED12]);
    wood.push([withTone(beam([x - c * 0.22, H2 + 0.018, z - s * 0.22], [x - c * 0.1, H2 + 0.018, z - s * 0.1], 0.04, 0.035), 0.5), FIXED12]);
  };
  const gear = (x, z, r) => {
    const g = gearWheel({ teeth: r > 0.07 ? 10 : 8, module: r * 2 / (r > 0.07 ? 10 : 8), depth: 0.016, spokes: 0 });
    g.rotateX(-Math.PI / 2).translate(x, H2 + 2e-3, z);
    metal.push([withTone(g, (xx, y, zz, nx, ny) => ny > 0.5 ? 0.25 : -0.1), FIXED12]);
  };
  const coil = (x, z) => {
    metal.push([withTone(ring({ radius: 0.05, height: 0.03, y: H2, thickness: 0.022, segments: 10 }).translate(x, 0, z), (xx, y, zz, nx, ny) => ny > 0.5 ? 0.4 : 0), FIXED12]);
  };
  const box3 = (x, z, a) => {
    wood.push([withTone(buildBlock([0.2, 0.07, 0.14], [x, H2 + 0.035, z], [0, a, 0]), (xx, y, zz, nx, ny) => ny > 0.5 ? 0.1 : -0.15), FIXED12]);
    metal.push([withTone(buildBlock([0.21, 0.012, 0.012], [x, H2 + 0.06, z], [0, a, 0]), 0.2), FIXED12]);
  };
  const filings = (x, z, n, spread) => {
    const bits = [];
    for (let i = 0; i < n; i++) bits.push({ position: [x + rng.range(-spread, spread), H2 + 15e-4, z + rng.range(-spread, spread) * 0.7], size: [PX * 0.4, PX * 0.4], normal: [0, 1, 0], tone: rng.range(0.25, 0.6) });
    metal.push([buildQuads(bits), FIXED12]);
  };
  const piece = (pz) => {
    if (rng.chance(0.5)) {
      metal.push([withTone(buildBlock([0.05 * vs, 0.2 * vs, 0.022 * vs], [vx + rng.range(-0.04, 0.04) * vs, H2 + 0.1 * vs + 0.02, pz]), 0.2), FIXED12]);
    } else {
      const g = gearWheel({ teeth: 10, module: 0.024 * vs, depth: 0.02 * vs, spokes: 3 });
      g.rotateY(Math.PI / 2).translate(vx - 0.01 * vs, H2 + jh + 0.04 * vs, pz);
      metal.push([withTone(g, 0.25), FIXED12]);
    }
  };
  let gap = vise.minGap;
  if (level > 0) {
    gap = 0.024 * vs;
    piece(jawZ + gap / 2);
    const xs = watch ? [-W4 / 2 + 0.1, W4 / 2 - 0.1] : [-W4 / 2 + 0.15, W4 / 2 - 0.15];
    const zs = watch ? [-D2 / 2 + 0.25, front - 0.06] : [-D2 / 2 + 0.12, front - 0.12];
    const n = level === 1 ? watch ? 4 : 3 : watch ? 7 : 7;
    for (let i = 0; i < n; i++) {
      const kind = watch ? ["gear", "gear", "coil", "filings", "box"][i % 5] : ["hammer", "file", "gear", "coil", "box", "filings", "gear"][i % 7];
      const r = { hammer: 0.2, file: 0.2, gear: watch ? 0.05 : 0.09, coil: 0.08, box: 0.15, filings: 0.1 }[kind];
      const spot = free(xs[0] + r, xs[1] - r, zs[0] + r * 0.5, zs[1] - r * 0.5, r);
      if (!spot) continue;
      const [x, z] = spot;
      if (watch && notch && Math.abs(x) < notch.w / 2 + r && z > front - notch.d - r * 0.5) continue;
      const a = rng.range(-0.6, 0.6);
      if (kind === "hammer") hammer(x, z, a);
      else if (kind === "file") file(x, z, a);
      else if (kind === "gear") gear(x, z, watch ? rng.range(0.025, 0.04) : rng.range(0.05, 0.09));
      else if (kind === "coil") coil(x, z);
      else if (kind === "box") box3(x, z, a);
      else filings(x, z, watch ? 6 : 10, 0.08);
    }
    filings(vx, jawZ + 0.05, watch ? 4 : 9, 0.1 * vs);
  }
  const group = new THREE67.Group();
  group.name = meta95.name;
  const woodMerged = mergeParts(wood);
  const woodMesh = new THREE67.Mesh(woodMerged.geometry, createToonMaterial({
    ramp: WOODS.blackenedOak.ramp,
    ink: WOODS.blackenedOak.ink,
    steps: [0.26, 0.48, 0.74],
    tone: true,
    crease: true,
    pattern: "speckle",
    patternParams: [16, 0.05, 0.12, 1],
    seed: p.seed % 97,
    id: 20
  }));
  woodMesh.name = "wood";
  const metalMerged = mergeParts(metal);
  const metalMesh = new THREE67.Mesh(metalMerged.geometry, metalMaterial(METALS.patinatedBronze, { id: 30, tone: true }));
  metalMesh.name = "bronze";
  for (const mesh of [woodMesh, metalMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const rig = createRigidParts(metalMerged.geometry, metalMerged.partOf, 2);
  if (watch) {
    const loupe = create91({ seed: p.seed, kind: "binocular", mount: "desk" });
    loupe.position.set(-viseSide * 0.3, H2, -D2 / 2 + 0.28);
    loupe.name = "magnifier";
    loupe.userData.arm.setPose({ yaw: viseSide * rng.range(0.45, 0.75), pitch: 0.5, tilt: -0.5 });
    group.add(loupe);
  }
  const tmp = new THREE67.Matrix4();
  const time = () => sharedUniforms.uTime.value;
  let tween = null;
  const pose = (g) => {
    const d = g - vise.minGap;
    rig.matrices[JAW].makeTranslation(0, 0, d);
    rig.matrices[HANDLE].makeTranslation(0, 0, d).multiply(tmp.makeTranslation(hub.x, hub.y, hub.z)).multiply(tmp.makeRotationZ(handleSpin - d / 6e-3 * 0.35)).multiply(tmp.makeTranslation(-hub.x, -hub.y, -hub.z));
    rig.apply();
    vise.gap = g;
  };
  vise.setOpen = (t, seconds = 0) => {
    const target = vise.minGap + THREE67.MathUtils.clamp(t, 0, 1) * (vise.maxGap - vise.minGap);
    vise.open = THREE67.MathUtils.clamp(t, 0, 1);
    if (seconds > 0) tween = { from: vise.gap, to: target, start: time(), seconds };
    else {
      tween = null;
      pose(target);
    }
  };
  pose(gap);
  vise.open = (gap - vise.minGap) / (vise.maxGap - vise.minGap);
  const baseUpdate = group.updateMatrixWorld.bind(group);
  group.updateMatrixWorld = (force) => {
    if (tween) {
      const u = THREE67.MathUtils.clamp((time() - tween.start) / tween.seconds, 0, 1);
      pose(tween.from + (tween.to - tween.from) * u * u * (3 - 2 * u));
      if (u >= 1) tween = null;
    }
    baseUpdate(force);
  };
  group.userData.vise = vise;
  group.userData.surface = { y: H2, size: [W4, D2] };
  group.userData.asset = { id: meta95.id, params: p };
  return group;
}

// src/assets/props/machines/cable-reel.js
var cable_reel_exports = {};
__export(cable_reel_exports, {
  create: () => create96,
  dispose: () => disposeObject,
  meta: () => meta96,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE68 from "three";
var FILLS3 = { full: "Plein", half: "\xC0 moiti\xE9", low: "Presque vide" };
var POSES4 = { standing: "Debout (sur la tranche)", lying: "Couch\xE9 sur une joue" };
var CABLES = { copper: "Cuivre nu", sheathed: "Gain\xE9 de tissu goudronn\xE9" };
var SHEATH2 = { ramp: ["#141016", "#2a2226", "#463a36", "#6a5848"], ink: "#0a0809" };
var params61 = {
  seed: seedParam("Change le trac\xE9 du bout libre, les tons des planches, le tour du touret (boulons), les spires du dessus."),
  fill: choiceParam("C\xE2ble", FILLS3, "Touret plein, \xE0 moiti\xE9, ou presque vide (le f\xFBt de bois appara\xEEt)."),
  pose: choiceParam("Pose", POSES4, "Debout sur la tranche (il peut rouler) ou couch\xE9 \xE0 plat sur une joue."),
  cable: choiceParam("Gaine", CABLES, "C\xE2ble de cuivre nu, ou gain\xE9 de tissu goudronn\xE9.")
};
var meta96 = {
  id: "props/machines/cable-reel",
  name: "Touret de c\xE2ble",
  nameEn: "Cable reel",
  category: "props",
  subcategory: "machines",
  description: "Touret de l'Atelier du Complexe : deux joues de planches cercl\xE9es de fer, moyeu \xE0 trou carr\xE9, c\xE2ble de cuivre en spires serr\xE9es dont le bout libre serpente au sol sur 1,5 m. Plein, \xE0 moiti\xE9 ou presque vide ; debout ou couch\xE9 ; cuivre nu ou gain\xE9. Fiche ATE-08.",
  tags: [
    "touret",
    "bobine",
    "c\xE2ble",
    "cuivre",
    "spires",
    "joues",
    "planches",
    "cercle de fer",
    "moyeu",
    "gaine",
    "tissu goudronn\xE9",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "machine",
    "int\xE9rieur",
    "cable reel",
    "cable drum",
    "spool",
    "copper wire",
    "coils",
    "flanges",
    "planks",
    "iron hoop",
    "hub",
    "sheath",
    "tarred cloth",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol sous le centre du touret ; debout, l'axe suit x et le bout libre part vers +z",
  footprint: { radius: 2.1, height: 1.25 },
  animated: [],
  params: params61,
  variants: [
    { id: "full", name: "Plein, debout", params: {} },
    { id: "half", name: "\xC0 moiti\xE9", params: { fill: "half" } },
    { id: "low-lying", name: "Presque vide, couch\xE9", params: { fill: "low", pose: "lying" } },
    { id: "sheathed", name: "C\xE2ble gain\xE9", params: { cable: "sheathed" } }
  ]
};
var R2 = 0.6;
var HALF3 = 0.35;
var FLANGE = 0.05;
var CORE2 = 0.2;
var LIFT = HALF3 + 0.045;
function create96(given = {}) {
  const p = resolveParams(meta96.params, given);
  const rng = createRng(p.seed * 4703 + 389);
  const wood = [], iron = [], wire = [];
  const radius = { full: 0.53, half: 0.39, low: 0.25 }[p.fill];
  for (const side of [-1, 1]) {
    const y = side * (HALF3 - FLANGE / 2);
    const t0 = rng.range(-0.06, 0.06);
    for (let i = 0; i < 8; i++) {
      const x = -R2 + 0.075 + i * 0.15;
      const chord = 2 * Math.sqrt(Math.max(0, R2 * R2 - (Math.abs(x) + 0.035) ** 2));
      wood.push(withTone(buildBlock([0.145, FLANGE, chord], [x, y, 0]), (xx, yy, zz, nx, ny) => t0 + (i % 2 ? 0.1 : -0.06) + (Math.abs(ny) > 0.5 ? 0.08 : -0.1)));
    }
    for (const a of [0, Math.PI / 2]) {
      const g = buildBlock([0.08, 0.025, 2 * R2 - 0.16], [0, y + side * (FLANGE / 2 + 0.0125), 0]);
      g.rotateY(a + 0.25);
      wood.push(withTone(g, t0 - 0.12));
    }
    iron.push(withTone(plain(buildLathe([[R2 - 5e-3, -FLANGE / 2 - 4e-3], [R2 + 0.022, -FLANGE / 2 - 4e-3], [R2 + 0.022, FLANGE / 2 + 4e-3], [R2 - 5e-3, FLANGE / 2 + 4e-3]], { segments: 20, facets: true })).translate(0, y, 0), 0));
    const plate2 = y + side * (FLANGE / 2 + 0.03);
    iron.push(withTone(buildBlock([0.22, 0.012, 0.22], [0, plate2, 0], [0, 0.785, 0]), 0.1));
    iron.push(withTone(buildBlock([0.08, 4e-3, 0.08], [0, plate2 + side * 7e-3, 0], [0, 0.785, 0]), -1));
    for (let k = 0; k < 4; k++) {
      const a = k / 4 * Math.PI * 2;
      iron.push(withTone(buildBlock([0.025, 0.02, 0.025], [Math.cos(a) * 0.32, y + side * (FLANGE / 2 + 0.01), Math.sin(a) * 0.32]), 0.25));
    }
  }
  wood.push(withTone(plain(new THREE68.CylinderGeometry(CORE2, CORE2, 2 * (HALF3 - FLANGE), 10)), -0.2));
  const n = 12, inner = HALF3 - FLANGE, step = 2 * inner / n;
  const short = rng.int(0, 5);
  for (let i = 0; i < n; i++) {
    const r = radius - (i >= n - short ? rng.range(0.02, 0.045) : 0);
    const g = plain(new THREE68.CylinderGeometry(r, r, step, 16));
    g.translate(0, -inner + step * (i + 0.5), 0);
    wire.push(withTone(g, (x, y, z, nx, ny) => (i % 2 ? 0.08 : -0.12) + (Math.abs(ny) > 0.5 ? -0.25 : 0)));
  }
  const spin = rng.range(0, Math.PI * 2);
  const place = new THREE68.Matrix4();
  if (p.pose === "lying") place.makeTranslation(0, LIFT, 0).multiply(new THREE68.Matrix4().makeRotationY(spin));
  else place.makeTranslation(0, R2 + 0.022, 0).multiply(new THREE68.Matrix4().makeRotationZ(Math.PI / 2)).multiply(new THREE68.Matrix4().makeRotationY(spin));
  for (const list of [wood, iron, wire]) for (const g of list) g.applyMatrix4(place);
  const cr = PX * 0.45;
  const points = [];
  const xs = rng.range(-0.18, 0.18);
  if (p.pose === "lying") {
    const top = LIFT + rng.range(-0.15, 0.15);
    points.push([xs, top, radius - 0.01], [xs, top - 0.05, radius + 0.08], [xs * 1.2, cr + 0.05, radius + 0.2]);
  } else {
    const c = R2 + 0.022, a = 0.45;
    points.push([xs, c - Math.cos(a) * radius, Math.sin(a) * radius - 0.01], [xs, cr + 0.12, Math.sin(a) * radius + 0.12], [xs, cr, Math.sin(a) * radius + 0.32]);
  }
  const last = points[points.length - 1];
  const phase = rng.range(0, Math.PI * 2), amp = rng.range(0.12, 0.3), turn = rng.range(-0.5, 0.5);
  for (let k = 1; k <= 6; k++) {
    const t = k / 6;
    const along = 1.3 * t;
    points.push([last[0] + Math.sin(phase + t * 5) * amp * t + Math.sin(turn) * along, cr, last[2] + Math.cos(turn) * along]);
  }
  const freeEnd = new THREE68.Vector3(...points[points.length - 1]);
  const free = withTone(cable(points, { radius: cr, sides: 5, segments: 40 }), 0.1);
  const tip = withTone(plain(new THREE68.CylinderGeometry(cr * 1.5, cr * 1.5, 0.08, 6)), 0.3);
  const dir = new THREE68.Vector3().subVectors(freeEnd, new THREE68.Vector3(...points[points.length - 2])).normalize();
  tip.applyQuaternion(new THREE68.Quaternion().setFromUnitVectors(new THREE68.Vector3(0, 1, 0), dir));
  tip.translate(freeEnd.x, freeEnd.y, freeEnd.z);
  iron.push(tip);
  const center = new THREE68.Vector3(0, p.pose === "lying" ? LIFT : R2 + 0.022, 0);
  const axis = p.pose === "lying" ? new THREE68.Vector3(0, 1, 0) : new THREE68.Vector3(1, 0, 0);
  const woodParts = mergeParts(wood.map((g) => [g, 0]));
  const ironParts = mergeParts([[tip, 255], ...iron.filter((g) => g !== tip).map((g) => [g, 0])]);
  const wireParts = mergeParts([[free, 255], ...wire.map((g) => [g, 0])]);
  const group = new THREE68.Group();
  group.name = meta96.name;
  const cableMaterial = p.cable === "sheathed" ? createToonMaterial({ ramp: SHEATH2.ramp, ink: SHEATH2.ink, steps: [0.25, 0.48, 0.75], tone: true, id: 32 }) : metalMaterial(METALS.copper, { id: 32, tone: true, steps: [0.28, 0.46, 0.68, 0.95] });
  const meshes = [
    ["wood", woodParts, createToonMaterial({ ramp: WOODS.oak.ramp, ink: WOODS.oak.ink, steps: [0.26, 0.48, 0.74], tone: true, crease: true, pattern: "speckle", patternParams: [16, 0.05, 0.12, 1], seed: p.seed % 97, id: 20 })],
    ["iron", ironParts, metalMaterial(METALS.iron, { id: 30, tone: true })],
    ["cable", wireParts, cableMaterial]
  ].map(([name, parts, material]) => {
    const mesh = new THREE68.Mesh(parts.geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return createRigidParts(mesh.geometry, parts.partOf, 1);
  });
  const rotation = new THREE68.Matrix4();
  const setTurn = (angle) => {
    rotation.makeTranslation(center.x, center.y, center.z).multiply(new THREE68.Matrix4().makeRotationAxis(axis, angle)).multiply(new THREE68.Matrix4().makeTranslation(-center.x, -center.y, -center.z));
    for (const rig of meshes) {
      rig.matrices[0].copy(rotation);
      rig.apply();
    }
  };
  group.userData.reel = { setTurn, axis, center, freeEnd, radius: R2 };
  group.userData.asset = { id: meta96.id, params: p };
  return group;
}

// src/assets/props/machines/coil-furnace.js
var coil_furnace_exports = {};
__export(coil_furnace_exports, {
  create: () => create97,
  dispose: () => disposeObject,
  meta: () => meta97,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE69 from "three";
var STATES13 = { full: "\xC0 plein feu", standby: "En veille (braises)", off: "\xC9teint" };
var HALOS6 = { off: "Sans halo", on: "\xC9claire le d\xE9cor (dans le noir)" };
var FIREBRICK = { ramp: ["#3a2524", "#6e4734", "#a07250", "#cfa474"], ink: "#21141a" };
var FIXED13 = 255;
var NEEDLE2 = 0;
var HEAT = { off: 0, standby: 1, full: 2 };
var params62 = {
  seed: seedParam("Change les tons et les \xE9cornures des briques, la suie, le c\xF4t\xE9 de la pince et du creuset, les lingots au pied."),
  state: choiceParam("\xC9tat", STATES13, "\xC0 plein feu (bouche qui palpite, chambre port\xE9e au rouge), en veille (braises sourdes), ou \xE9teint."),
  halo: choiceParam("Halo", HALOS6, "La bouche \xE9claire le d\xE9cor en orange dans le noir (une des 12 lumi\xE8res de halo de la sc\xE8ne).")
};
var meta97 = {
  id: "props/machines/coil-furnace",
  name: "Four \xE0 bobines",
  nameEn: "Coil furnace",
  category: "props",
  subcategory: "machines",
  description: "Four de l'Atelier du Complexe : cuve de brique r\xE9fractaire \xE0 bouche orange, chambre de chauffe ceinte d'une bobine de cuivre \xE0 12 spires qui laisse voir le rouge entre elles, hotte noircie de suie, cadran \xE0 aiguille, creuset et pince au pied. \xC0 plein feu la bouche palpite ; en veille, des braises ; \xE9teint, froid. Fiche ATE-03.",
  tags: [
    "four",
    "four \xE0 bobines",
    "forge",
    "fonderie",
    "brique r\xE9fractaire",
    "bobine",
    "spires",
    "cuivre",
    "bouche",
    "feu",
    "braises",
    "hotte",
    "suie",
    "creuset",
    "pince",
    "lingots",
    "cadran",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "machine",
    "lumi\xE8re",
    "anim\xE9",
    "pilotable",
    "int\xE9rieur",
    "furnace",
    "coil furnace",
    "smithy",
    "foundry",
    "firebrick",
    "coil",
    "windings",
    "copper",
    "fire mouth",
    "fire",
    "embers",
    "hood",
    "soot",
    "crucible",
    "tongs",
    "ingots",
    "gauge",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "heating",
    "light",
    "animated",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre de la cuve ; la bouche regarde +z",
  footprint: { radius: 1.1, height: 1.8 },
  animated: ["fire"],
  params: params62,
  variants: [
    { id: "full", name: "\xC0 plein feu", params: {} },
    { id: "standby", name: "En veille", params: { state: "standby" } },
    { id: "off", name: "\xC9teint", params: { state: "off" } }
  ]
};
function create97(given = {}) {
  const p = resolveParams(meta97.params, given);
  const rng = createRng(p.seed * 7919 + 977);
  const brick = [], metal = [], fire = [];
  const S = 1.4, baseH = 0.8;
  const half2 = S / 2;
  const mouth = { w: 0.44, y0: 0.22, y1: 0.52, depth: 0.22 };
  const rowH = 0.1, brickL = 0.25;
  const inner = half2 - 0.015, back = half2 - mouth.depth;
  brick.push([withTone(buildBlock([2 * inner, baseH, back + inner], [0, baseH / 2, (back - inner) / 2]), -0.75), FIXED13]);
  const frontD = inner - back, frontZ = (inner + back) / 2;
  const sideW = inner - mouth.w / 2 - 0.03;
  for (const s of [-1, 1]) brick.push([withTone(buildBlock([sideW, baseH, frontD], [s * (inner - sideW / 2), baseH / 2, frontZ]), -0.75), FIXED13]);
  brick.push([withTone(buildBlock([mouth.w + 0.06, mouth.y0, frontD], [0, mouth.y0 / 2, frontZ]), -0.75), FIXED13]);
  brick.push([withTone(buildBlock([mouth.w + 0.06, baseH - mouth.y1 - 0.03, frontD], [0, (baseH + mouth.y1 + 0.03) / 2, frontZ]), -0.75), FIXED13]);
  const faces = [];
  const sootFrom = 0.45;
  for (let side2 = 0; side2 < 4; side2++) {
    const a = side2 * Math.PI / 2;
    const n = [Math.sin(a), 0, Math.cos(a)];
    const t = [Math.cos(a), 0, -Math.sin(a)];
    for (let r = 0; r * rowH < baseH - 1e-3; r++) {
      const y = r * rowH + rowH / 2;
      const shift = r % 2 ? brickL / 2 : 0;
      for (let u = -half2 - shift; u < half2; u += brickL) {
        const u0 = Math.max(-half2, u), u1 = Math.min(half2, u + brickL);
        if (u1 - u0 < 0.04) continue;
        const c = (u0 + u1) / 2;
        if (side2 === 0 && y > mouth.y0 && y < mouth.y1 && Math.abs(c) < mouth.w / 2 + brickL * 0.3) {
          if (u1 > -mouth.w / 2 && u0 < mouth.w / 2) {
            for (const [b0, b1] of [[u0, -mouth.w / 2], [mouth.w / 2, u1]]) {
              if (b1 - b0 < 0.03) continue;
              const cc = (b0 + b1) / 2;
              faces.push({ position: [t[0] * cc + n[0] * half2, y, t[2] * cc + n[2] * half2], size: [b1 - b0 - PX * 0.5, rowH - PX * 0.5], normal: n, tone: rng.range(-0.1, 0.1) });
            }
            continue;
          }
        }
        let tone = rng.range(-0.12, 0.12) + (r % 2 ? 0.04 : -0.04);
        if (y > sootFrom) tone -= 0.4 * Math.min(1, (y - sootFrom) / (baseH - sootFrom)) * (side2 === 0 && Math.abs(c) < 0.35 ? 1.3 : 0.6);
        if (rng.chance(0.06)) tone -= 0.35;
        faces.push({ position: [t[0] * c + n[0] * half2, y, t[2] * c + n[2] * half2], size: [u1 - u0 - PX * 0.5, rowH - PX * 0.5], normal: n, tone });
      }
    }
  }
  brick.push([buildQuads(faces), FIXED13]);
  brick.push([withTone(buildBlock([S + 0.04, 0.06, S + 0.04], [0, baseH + 0.03, 0]), (x, y, z, nx, ny) => ny > 0.5 ? -0.25 : -0.1), FIXED13]);
  brick.push([withTone(buildBlock([mouth.w + 0.24, 0.1, 0.08], [0, mouth.y1 + 0.05, half2 + 0.03]), (x, y, z, nx, ny) => ny > 0.5 ? -0.3 : 0.12), FIXED13]);
  brick.push([withTone(buildBlock([mouth.w + 0.24, 0.06, 0.12], [0, mouth.y0 - 0.03, half2 + 0.05]), (x, y, z, nx, ny) => ny > 0.5 ? -0.2 : 0.05), FIXED13]);
  for (const s of [-1, 1]) brick.push([withTone(buildBlock([0.03, mouth.y1 - mouth.y0, mouth.depth], [s * (mouth.w / 2 + 0.015), (mouth.y0 + mouth.y1) / 2, half2 - mouth.depth / 2]), -0.55), FIXED13]);
  brick.push([withTone(buildBlock([mouth.w, 0.03, mouth.depth], [0, mouth.y1 + 0.015, half2 - mouth.depth / 2]), -0.8), FIXED13]);
  const mouthCenter = new THREE69.Vector3(0, (mouth.y0 + mouth.y1) / 2, half2 - mouth.depth + 0.02);
  fire.push([withShade(buildQuads([{ position: [0, mouthCenter.y, half2 - mouth.depth + 6e-3], size: [mouth.w, mouth.y1 - mouth.y0], normal: [0, 0, 1] }]), 0, 2), 0]);
  fire.push([withShade(buildQuads([{ position: [0, mouth.y0 + 0.01, half2 - mouth.depth / 2], size: [mouth.w, mouth.depth], normal: [0, 1, 0] }]), 0, 2), 1]);
  const coilY0 = baseH + 0.1, coilY1 = baseH + 0.6, coilR = 0.4;
  fire.push([withShade(plain(new THREE69.CylinderGeometry(0.31, 0.31, coilY1 - coilY0 + 0.04, 12, 1, true)).translate(0, (coilY0 + coilY1) / 2, 0), 0, 2), 2]);
  brick.push([withTone(buildLathe([[0.33, coilY0 - 0.12], [0.46, coilY0 - 0.12], [0.46, coilY0 - 0.06], [0.33, coilY0 - 0.06]], { segments: 12, facets: true }), (x, y, z, nx, ny) => ny > 0.5 ? -0.05 : 0.08), FIXED13]);
  for (let k = 0; k < 12; k++) {
    const y = coilY0 + k / 11 * (coilY1 - coilY0);
    metal.push([withTone(ring({ radius: coilR - 0.025, height: 0.028, y: y - 0.014, thickness: 0.035, segments: 16 }), (x, yy, z, nx, ny) => ny > 0.5 ? 0.25 : ny < -0.5 ? -0.5 : k % 2 ? 0.08 : -0.06), FIXED13]);
  }
  brick.push([withTone(buildLathe([[0, coilY1 + 0.02], [0.44, coilY1 + 0.02], [0.44, coilY1 + 0.09], [0, coilY1 + 0.09]], { segments: 12, facets: true }), (x, y, z, nx, ny) => ny > 0.5 ? -0.5 : -0.15), FIXED13]);
  for (const s of [-1, 1]) {
    const z = s * 0.08;
    metal.push([withTone(beam([coilR + 0.01, s > 0 ? coilY1 : coilY0, z], [0.58, baseH + 0.22, z], PX * 0.6, PX * 0.6), 0.2), FIXED13]);
    metal.push([withTone(plain(new THREE69.CylinderGeometry(0.035, 0.045, 0.16, 6)).translate(0.58, baseH + 0.14, z), -0.65), FIXED13]);
  }
  const hoodY0 = coilY1 + 0.14, hoodY1 = 1.74;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) metal.push([withTone(beam([sx * 0.56, baseH + 0.06, sz * 0.56], [sx * 0.5, hoodY0 + 0.02, sz * 0.5], 0.04, 0.04), (x, y) => -0.45 - 0.25 * THREE69.MathUtils.smoothstep(y, 1.2, 1.5)), FIXED13]);
  metal.push([withTone(buildPrism([[-0.58, -0.58], [0.58, -0.58], [0.58, 0.58], [-0.58, 0.58]], hoodY0, () => hoodY0 + 0.05), (x, y, z, nx, ny) => ny < -0.5 ? -0.9 : -0.35), FIXED13]);
  const hood = buildLathe([[0.82, hoodY0 + 0.05], [0.25, hoodY1 - 0.08], [0.15, hoodY1 - 0.08], [0.15, hoodY0 + 0.02]], { segments: 4, facets: true, start: Math.PI / 4 });
  metal.push([withTone(hood, (x, y) => -0.35 - 0.45 * THREE69.MathUtils.smoothstep(y, hoodY0, hoodY1)), FIXED13]);
  metal.push([withTone(buildLathe([[0.16, hoodY1 - 0.1], [0.19, hoodY1 - 0.1], [0.19, 1.8], [0.16, 1.8]], { segments: 8, facets: true }), -0.85), FIXED13]);
  const dialAt = [0.42, 0.64, half2 + 0.012];
  const gauge = dial({ radius: 0.07, position: dialAt, normal: [0, 0, 1], ticks: 8, needle: null, depth: 0.02 });
  metal.push([withTone(gauge.face, (x, y, z, nx, ny, nz) => nz > 0.5 ? 0.55 : 0.1), FIXED13]);
  metal.push([withTone(gauge.marks, -0.8), FIXED13]);
  metal.push([withTone(buildBlock([0.11, 0.16, 0.012], [dialAt[0], dialAt[1] - 0.03, half2 + 6e-3]), -0.3), FIXED13]);
  const needleAt = new THREE69.Vector3(dialAt[0], dialAt[1], half2 + 0.036);
  metal.push([withTone(buildBlock([PX * 0.45, 0.055, 6e-3], [needleAt.x, needleAt.y + 0.0275, needleAt.z]), -0.95), NEEDLE2]);
  const side = rng.chance(0.5) ? 1 : -1;
  const cx = side * 0.95, cz = rng.range(0.1, 0.45);
  brick.push([withTone(buildLathe([[0, 0], [0.09, 0], [0.12, 0.2], [0.105, 0.2], [0.08, 0.04], [0, 0.04]], { segments: 8, facets: true }).translate(cx, 0, cz), (x, y, z, nx, ny) => ny > 0.5 ? -0.6 : 0.05 - 0.4 * (y / 0.2)), FIXED13]);
  metal.push([withTone(ring({ radius: 0.11, height: 0.025, y: 0.14, thickness: 0.018, segments: 8 }).translate(cx, 0, cz), -0.5), FIXED13]);
  const tz = rng.range(-0.4, -0.05);
  for (const s of [-1, 1]) metal.push([withTone(beam([side * (half2 + 0.18), 0.02, tz + s * 0.07], [side * (half2 + 0.03), 0.95, tz - s * 0.015], PX * 0.5, PX * 0.5), -0.55), FIXED13]);
  const ingots = rng.int(0, 3);
  for (let i = 0; i < ingots; i++) {
    metal.push([withTone(buildBlock([0.2, 0.05, 0.08], [-side * 0.92 + rng.range(-0.04, 0.04), 0.025 + (i > 1 ? 0.05 : 0), 0.3 + i % 2 * 0.1 - (i > 1 ? 0.05 : 0)], [0, rng.range(-0.3, 0.3) + (i > 1 ? Math.PI / 2 : 0), 0], { taper: 0.15 }), (x, y, z, nx, ny) => ny > 0.5 ? 0.35 : 0.1), FIXED13]);
  }
  const group = new THREE69.Group();
  group.name = meta97.name;
  const brickMesh = new THREE69.Mesh(mergeParts(brick).geometry, createToonMaterial({
    ramp: FIREBRICK.ramp,
    ink: FIREBRICK.ink,
    steps: [0.28, 0.5, 0.76],
    tone: true,
    crease: true,
    pattern: "speckle",
    patternParams: [16, 0.06, 0.18, 1],
    seed: p.seed % 97,
    id: 20
  }));
  brickMesh.name = "brick";
  const metalMerged = mergeParts(metal);
  const metalMesh = new THREE69.Mesh(metalMerged.geometry, metalMaterial(METALS.copper, { id: 30, tone: true, steps: [0.28, 0.46, 0.68, 0.95] }));
  metalMesh.name = "metal";
  for (const mesh of [brickMesh, metalMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const fireMerged = mergeParts(fire.map(([g]) => [g, FIXED13]));
  const fireGeometry = fireMerged.geometry;
  const fireMaterial = glowMixMaterial([0, 1, 2, 3].map((level) => [FORGE_GLOW, level]), { id: 40 });
  const fireMesh = new THREE69.Mesh(fireGeometry, fireMaterial);
  fireMesh.name = "fire";
  group.add(fireMesh);
  const ranges = [];
  {
    let o = 0;
    for (const [g] of fire) {
      ranges.push([o, g.attributes.position.count]);
      o += g.attributes.position.count;
    }
  }
  const rig = createRigidParts(metalMerged.geometry, metalMerged.partOf, 1);
  const halo = p.halo === "on" ? createGlowLight() : null;
  if (halo) fireMaterial.addEventListener("dispose", () => halo.release());
  const haloColor = rgb(FORGE_GLOW.light);
  const haloAt = new THREE69.Vector3(0, mouthCenter.y, half2 + 0.25);
  const shade = fireGeometry.attributes.aShade;
  const tmp = new THREE69.Matrix4();
  const furnace = {
    heat: p.state,
    mouth: haloAt.clone(),
    setHeat(state) {
      furnace.heat = HEAT[state] === void 0 ? "full" : state;
      const h = HEAT[furnace.heat];
      const a = [-1.9, -0.6, 1.05][h];
      rig.matrices[NEEDLE2].makeTranslation(needleAt.x, needleAt.y, needleAt.z).multiply(tmp.makeRotationZ(-a)).multiply(tmp.makeTranslation(-needleAt.x, -needleAt.y, -needleAt.z));
      rig.apply();
      shown = -1;
      update(sharedUniforms.uTime.value);
    }
  };
  const hash = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  let shown = -1;
  let pulse = 0;
  const levels = [0, 0, 0];
  function update(time) {
    const h = HEAT[furnace.heat];
    const step = Math.floor(time * 6);
    const r = hash(step, p.seed);
    pulse = r;
    if (h === 2) {
      levels[0] = r > 0.55 ? 3 : 2;
      levels[1] = r > 0.3 ? 3 : 2;
      levels[2] = r > 0.8 ? 2 : 1;
    } else if (h === 1) {
      levels[0] = r > 0.7 ? 1 : 0;
      levels[1] = r > 0.4 ? 2 : 1;
      levels[2] = 0;
    } else {
      levels[0] = levels[1] = levels[2] = 0;
    }
    const key = levels[0] * 16 + levels[1] * 4 + levels[2];
    if (key === shown) return;
    shown = key;
    ranges.forEach(([start, count], i) => shade.array.fill((levels[i] + 0.5) / 4, start, start + count));
    shade.needsUpdate = true;
  }
  furnace.setHeat(p.state);
  const baseUpdate = group.updateMatrixWorld.bind(group);
  let last = -1;
  const haloWorld = new THREE69.Vector3();
  group.updateMatrixWorld = (force) => {
    const time = sharedUniforms.uTime.value;
    if (time !== last) {
      last = time;
      update(time);
    }
    baseUpdate(force);
    if (halo) {
      const h = HEAT[furnace.heat];
      if (h === 0) halo.set(haloWorld.set(0, -100, 0), haloColor, 0, 0);
      else halo.set(group.localToWorld(haloWorld.copy(haloAt)), haloColor, h === 2 ? 3.6 + pulse * 0.5 : 1.6, h === 2 ? 1.3 + pulse * 0.25 : 0.8);
    }
  };
  group.userData.furnace = furnace;
  group.userData.lightPoint = haloAt.clone();
  group.userData.asset = { id: meta97.id, params: p };
  return group;
}

// src/assets/props/machines/metal-lathe.js
var metal_lathe_exports = {};
__export(metal_lathe_exports, {
  create: () => create98,
  dispose: () => disposeObject,
  meta: () => meta98,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE70 from "three";
var STATES14 = { idle: "\xC0 l'arr\xEAt", running: "En marche" };
var WORKS = { bar: "Une barre", gear: "Une roue dent\xE9e", none: "Rien" };
var FIXED14 = 255;
var SPINDLE = 0;
var DRIVE = 1;
var TAIL_WHEEL = 2;
var SPEED = Math.PI * 2 * 0.8;
var RATIO = 1.8;
var params63 = {
  seed: seedParam("Change la place du chariot et de la contre-pointe, l'usure de la fonte, les copeaux, l'angle de d\xE9part du mandrin."),
  state: choiceParam("\xC9tat", STATES14, "\xC0 l'arr\xEAt, ou en marche : le mandrin, la pi\xE8ce et les poulies tournent, la courroie d\xE9file."),
  work: choiceParam("Pi\xE8ce", WORKS, "Ce qui est serr\xE9 dans le mandrin : une barre tenue par la contre-pointe, une roue dent\xE9e, ou rien.")
};
var meta98 = {
  id: "props/machines/metal-lathe",
  name: "Tour \xE0 m\xE9taux",
  nameEn: "Metal lathe",
  category: "props",
  subcategory: "machines",
  description: "Tour \xE0 m\xE9taux \xE0 courroie de l'Atelier du Complexe : banc de fonte sur pieds \xE9vas\xE9s, poup\xE9e \xE0 mandrin de bronze et poulie \xE9tag\xE9e, courroie de cuir vers un petit moteur \xE0 bobine de cuivre, chariot porte-outil, contre-pointe \xE0 volant. En marche, le mandrin, la pi\xE8ce et les poulies tournent et la courroie d\xE9file. Fiche ATE-02.",
  tags: [
    "tour",
    "tour \xE0 m\xE9taux",
    "mandrin",
    "poulie \xE9tag\xE9e",
    "courroie",
    "cuir",
    "contre-pointe",
    "volant",
    "chariot",
    "banc de fonte",
    "copeaux",
    "moteur",
    "bobine",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "machine",
    "anim\xE9",
    "pilotable",
    "int\xE9rieur",
    "lathe",
    "metal lathe",
    "chuck",
    "step pulley",
    "belt",
    "leather",
    "tailstock",
    "handwheel",
    "carriage",
    "cast iron bed",
    "metal chips",
    "motor",
    "coil",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "machine tool",
    "animated",
    "scriptable",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre du banc ; l'axe de la broche suit x (poup\xE9e vers \u2212x), l'op\xE9rateur se tient c\xF4t\xE9 +z",
  footprint: { radius: 0.95, height: 1.25 },
  animated: ["spindle"],
  params: params63,
  variants: [
    { id: "bar", name: "Une barre", params: {} },
    { id: "gear", name: "Une roue, en marche", params: { work: "gear", state: "running" } },
    { id: "none", name: "\xC0 vide", params: { work: "none" } }
  ]
};
function create98(given = {}) {
  const p = resolveParams(meta98.params, given);
  const rng = createRng(p.seed * 7919 + 613);
  const iron = [], bronze = [], leather = [];
  const ironTone = (top = 0.08, side = -0.05) => (x, y, z, nx, ny) => ny > 0.5 ? top : ny < -0.5 ? -0.3 : side;
  const wear = rng.range(-0.05, 0.05);
  const legX = 0.56, bedY = 0.82;
  for (const s of [-1, 1]) {
    iron.push([withTone(buildBlock([0.2, bedY, 0.46], [s * legX, bedY / 2, 0], [0, 0, 0], { taper: 0.35 }), (x, y, z, nx, ny) => wear - 0.04 - 0.12 * (1 - Math.min(1, y / 0.4)) + (ny > 0.5 ? 0.1 : 0)), FIXED14]);
    iron.push([withTone(buildBlock([0.26, 0.04, 0.5], [s * legX, 0.02, 0]), -0.2), FIXED14]);
    iron.push([withTone(buildBlock([0.012, 0.3, 0.2], [s * (legX + 0.105), 0.4, 0]), -0.35), FIXED14]);
  }
  const tray = { y: 0.58, w: 2 * legX - 0.2, d: 0.4 };
  iron.push([withTone(buildBlock([tray.w, 0.03, tray.d], [0, tray.y, 0]), ironTone(-0.25, -0.1)), FIXED14]);
  for (const s of [-1, 1]) iron.push([withTone(buildBlock([tray.w, 0.06, 0.02], [0, tray.y + 0.03, s * (tray.d / 2 - 0.01)]), ironTone(0.05, -0.05)), FIXED14]);
  const bedL = 1.6, bedTop = 0.92;
  iron.push([withTone(buildBlock([bedL, bedTop - bedY - 0.02, 0.3], [0, bedY + (bedTop - bedY - 0.02) / 2, 0]), ironTone(-0.6, -0.02)), FIXED14]);
  for (const s of [-1, 1]) {
    iron.push([withTone(buildBlock([bedL, 0.03, 0.1], [0, bedTop - 0.015, s * 0.095]), (x, y, z, nx, ny) => ny > 0.5 ? 0.22 + wear : -0.05), FIXED14]);
  }
  bronze.push([withTone(beam([-0.72, 0.85, 0.17], [0.76, 0.85, 0.17], PX * 0.4, PX * 0.4, Math.PI / 4), 0.1), FIXED14]);
  for (const x of [-0.7, 0.74]) iron.push([withTone(buildBlock([0.04, 0.06, 0.04], [x, 0.85, 0.16]), 0), FIXED14]);
  const axisY = 1.05, headX0 = -0.78, headX1 = -0.4;
  iron.push([withTone(buildBlock([headX1 - headX0, 0.3, 0.3], [(headX0 + headX1) / 2, bedTop + 0.15, 0]), ironTone(0.12, 0)), FIXED14]);
  iron.push([withTone(buildBlock([headX1 - headX0 + 0.02, 0.03, 0.32], [(headX0 + headX1) / 2, bedTop + 0.315, 0]), ironTone(0.2, 0.05)), FIXED14]);
  bronze.push([withTone(plain(new THREE70.CylinderGeometry(0.02, 0.026, 0.05, 6)).translate(-0.5, bedTop + 0.355, 0.06), 0.3), FIXED14]);
  for (const x of [headX0 + 5e-3, headX1 - 5e-3]) {
    bronze.push([withTone(plain(new THREE70.CylinderGeometry(0.05, 0.05, 0.02, 8)).rotateZ(Math.PI / 2).translate(x, axisY, 0), 0.2), FIXED14]);
  }
  const spindleAt = new THREE70.Vector3(0, axisY, 0);
  const chuckX = headX1 + 0.01, chuckR = 0.1;
  bronze.push([withTone(buildLathe([[0.03, 0], [chuckR, 0], [chuckR, 0.07], [chuckR - 0.015, 0.09], [0.03, 0.09]], { segments: 12, facets: true }).rotateZ(-Math.PI / 2).translate(chuckX, axisY, 0), (x, y, z, nx) => nx > 0.5 ? 0.15 : 0), SPINDLE]);
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * Math.PI * 2;
    const jaw = buildBlock([0.03, 0.035, 0.035], [chuckX + 0.1, axisY + Math.cos(a) * 0.055, Math.sin(a) * 0.055], [-a, 0, 0]);
    bronze.push([withTone(jaw, 0.45), SPINDLE]);
  }
  bronze.push([buildQuads([{ position: [chuckX + 0.045, axisY + chuckR + 2e-3, 0], size: [0.05, PX * 0.7], normal: [0, 1, 0], tone: 0.7 }]), SPINDLE]);
  bronze.push([buildQuads([{ position: [chuckX + 0.0905, axisY - 0.07, 0.03], size: [PX * 0.6, PX * 0.6], normal: [1, 0, 0], tone: -0.9 }]), SPINDLE]);
  const steps = [0.13, 0.1, 0.07];
  steps.forEach((r, i) => {
    const x0 = headX0 - 0.03 - i * 0.05;
    bronze.push([withTone(plain(new THREE70.CylinderGeometry(r, r, 0.04, 14)).rotateZ(Math.PI / 2).translate(x0 - 0.02, axisY, 0), (x, y, z, nx) => Math.abs(nx) > 0.5 ? -0.05 + i * 0.05 : 0.15), SPINDLE]);
    bronze.push([withTone(plain(new THREE70.CylinderGeometry(r - 0.02, r - 0.02, 0.012, 14)).rotateZ(Math.PI / 2).translate(x0 - 0.046, axisY, 0), -0.6), SPINDLE]);
  });
  bronze.push([buildQuads([{ position: [headX0 - 0.031, axisY + 0.085, 0], size: [PX * 0.8, PX * 0.8], normal: [1, 0, 0], tone: 0.8 }]), SPINDLE]);
  const tipX = chuckX + 0.13;
  let workEnd = tipX;
  if (p.work === "bar") {
    workEnd = rng.range(0.2, 0.42);
    bronze.push([withTone(plain(new THREE70.CylinderGeometry(0.035, 0.035, workEnd - chuckX - 0.05, 8)).rotateZ(Math.PI / 2).translate((chuckX + 0.05 + workEnd) / 2, axisY, 0), (x, y, z, nx, ny) => ny > 0.3 ? 0.4 : -0.05), SPINDLE]);
    const gx = rng.range(chuckX + 0.25, workEnd - 0.1);
    bronze.push([withTone(plain(new THREE70.CylinderGeometry(0.037, 0.037, 0.03, 8)).rotateZ(Math.PI / 2).translate(gx, axisY, 0), -0.55), SPINDLE]);
    bronze.push([buildQuads([{ position: [(chuckX + workEnd) / 2, axisY + 0.0365, 0], size: [0.06, PX * 0.5], normal: [0, 1, 0], tone: 0.9 }]), SPINDLE]);
  } else if (p.work === "gear") {
    const g = gearWheel({ teeth: 14, module: 0.022, depth: 0.05, spokes: 4 });
    g.rotateY(Math.PI / 2).translate(chuckX + 0.12, axisY, 0);
    bronze.push([withTone(g, (x, y, z, nx) => Math.abs(nx) > 0.5 ? 0.3 : 0.05), SPINDLE]);
    workEnd = chuckX + 0.17;
  }
  const carriageX = p.work === "bar" ? rng.range(chuckX + 0.3, Math.max(chuckX + 0.32, workEnd - 0.12)) : rng.range(0, 0.25);
  iron.push([withTone(buildBlock([0.24, 0.05, 0.34], [carriageX, bedTop + 0.025, 0]), ironTone(0.15, 0.02)), FIXED14]);
  iron.push([withTone(buildBlock([0.22, 0.18, 0.05], [carriageX, bedTop - 0.06, 0.19]), ironTone(0.12, 0.04)), FIXED14]);
  iron.push([withTone(buildBlock([0.14, 0.05, 0.2], [carriageX, bedTop + 0.075, 0.03]), ironTone(0.15, 0)), FIXED14]);
  iron.push([withTone(buildBlock([0.07, 0.07, 0.07], [carriageX, bedTop + 0.135, 0.02]), ironTone(0.2, 0.05)), FIXED14]);
  bronze.push([withTone(beam([carriageX, axisY - 0.02, 0.06], [carriageX, axisY - 0.02, p.work === "none" ? -0.02 : 0.045], PX * 0.5, PX * 0.5), 0.6), FIXED14]);
  bronze.push([withTone(ring({ radius: 0.05, height: 0.012, thickness: 0.014, segments: 10 }).rotateX(Math.PI / 2).translate(carriageX - 0.04, bedTop - 0.07, 0.225), 0.25), FIXED14]);
  bronze.push([withTone(beam([carriageX - 0.04, bedTop - 0.07, 0.215], [carriageX - 0.04, bedTop - 0.07, 0.25], PX * 0.6, PX * 0.6), 0.1), FIXED14]);
  bronze.push([withTone(beam([carriageX + 0.06, bedTop - 0.03, 0.215], [carriageX + 0.06, bedTop + 0.02, 0.26], PX * 0.45, PX * 0.45), 0.2), FIXED14]);
  const tailX = p.work === "bar" ? workEnd + 0.14 : rng.range(0.5, 0.62);
  iron.push([withTone(buildBlock([0.24, 0.05, 0.26], [tailX, bedTop + 0.025, 0]), ironTone(0.12, 0)), FIXED14]);
  iron.push([withTone(buildBlock([0.2, axisY - bedTop - 0.02, 0.17], [tailX, bedTop + 0.05 + (axisY - bedTop - 0.05) / 2, 0], [0, 0, 0], { taper: 0.15 }), ironTone(0.1, 0.02)), FIXED14]);
  iron.push([withTone(plain(new THREE70.CylinderGeometry(0.06, 0.06, 0.22, 10)).rotateZ(Math.PI / 2).translate(tailX + 0.01, axisY, 0), (x, y, z, nx, ny) => ny > 0.3 ? 0.15 : -0.05), FIXED14]);
  const quillEnd = p.work === "bar" ? workEnd + 0.01 : tailX - 0.22;
  bronze.push([withTone(plain(new THREE70.CylinderGeometry(0.03, 0.03, tailX - 0.1 - quillEnd, 8)).rotateZ(Math.PI / 2).translate((tailX - 0.1 + quillEnd) / 2, axisY, 0), 0.2), FIXED14]);
  bronze.push([withTone(plain(new THREE70.ConeGeometry(0.03, 0.04, 6)).rotateZ(Math.PI / 2).translate(quillEnd - 0.02, axisY, 0), 0.5), FIXED14]);
  const tailWheel = new THREE70.Vector3(tailX + 0.17, axisY, 0);
  bronze.push([withTone(beam([tailX + 0.11, axisY, 0], [tailWheel.x, axisY, 0], PX * 0.6, PX * 0.6, Math.PI / 4), 0.1), FIXED14]);
  bronze.push([withTone(ring({ radius: 0.065, height: 0.016, thickness: 0.016, segments: 12 }).rotateZ(Math.PI / 2).translate(tailWheel.x + 8e-3, axisY, 0), 0.3), TAIL_WHEEL]);
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * Math.PI * 2 + 0.4;
    bronze.push([withTone(beam([tailWheel.x, axisY, 0], [tailWheel.x, axisY + Math.cos(a) * 0.066, Math.sin(a) * 0.066], PX * 0.35, PX * 0.35), 0.15), TAIL_WHEEL]);
  }
  const knobA = 0.4;
  bronze.push([withTone(beam([tailWheel.x, axisY + Math.cos(knobA) * 0.07, Math.sin(knobA) * 0.07], [tailWheel.x + 0.06, axisY + Math.cos(knobA) * 0.07, Math.sin(knobA) * 0.07], 0.022, 0.022), -0.5), TAIL_WHEEL]);
  const beltX = headX0 - 0.03 - 0.05 - 0.02;
  const motor = new THREE70.Vector3(beltX + 0.13, 0.2, 0);
  iron.push([withTone(buildBlock([0.24, 0.05, 0.3], [motor.x, 0.025, 0]), ironTone(0, -0.15)), FIXED14]);
  for (const s of [-1, 1]) iron.push([withTone(buildBlock([0.03, 0.26, 0.24], [motor.x + s * 0.1, 0.15, 0], [0, 0, 0], { taper: 0.2 }), ironTone(0.1, 0)), FIXED14]);
  for (let k = 0; k < 5; k++) {
    bronze.push([withTone(plain(new THREE70.CylinderGeometry(0.085, 0.085, 0.03, 12)).rotateZ(Math.PI / 2).translate(motor.x - 0.068 + k * 0.034, motor.y, 0), (x, y, z, nx) => Math.abs(nx) > 0.5 ? -0.55 : k % 2 ? 0.25 : 0.05), FIXED14]);
  }
  const driveR = 0.05;
  const drive = new THREE70.Vector3(beltX, motor.y, 0);
  bronze.push([withTone(beam([beltX - 0.02, motor.y, 0], [motor.x - 0.1, motor.y, 0], PX * 0.6, PX * 0.6, Math.PI / 4), 0.1), FIXED14]);
  bronze.push([withTone(plain(new THREE70.CylinderGeometry(driveR, driveR, 0.045, 10)).rotateZ(Math.PI / 2).translate(drive.x, drive.y, drive.z), (x, y, z, nx) => Math.abs(nx) > 0.5 ? 0 : 0.2), DRIVE]);
  bronze.push([buildQuads([{ position: [drive.x - 0.023, drive.y + driveR * 0.55, 0], size: [PX * 0.7, PX * 0.7], normal: [-1, 0, 0], tone: 0.8 }]), DRIVE]);
  const upper = new THREE70.Vector3(beltX, axisY, 0);
  const lower = drive.clone();
  const beltSegments = [];
  const strand = (side) => {
    const r1 = steps[1] + 6e-3, r2 = driveR + 6e-3;
    const a = upper.clone().add(new THREE70.Vector3(0, 0, side * r1));
    const b = lower.clone().add(new THREE70.Vector3(0, 0, side * r2));
    const n = 10;
    for (let i = 0; i < n; i++) {
      const q0 = a.clone().lerp(b, i / n), q1 = a.clone().lerp(b, (i + 1) / n);
      const g = beam(q0, q1, 0.035, 0.012, 0, new THREE70.Vector3(1, 0, 0));
      leather.push(g);
      beltSegments.push({ geometry: g, order: side > 0 ? i : n - 1 - i });
    }
  };
  strand(1);
  strand(-1);
  const arc = (c, r, a0, a1) => {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n;
      const q0 = new THREE70.Vector3(c.x, c.y + Math.sin(t0) * r, c.z + Math.cos(t0) * r);
      const q1 = new THREE70.Vector3(c.x, c.y + Math.sin(t1) * r, c.z + Math.cos(t1) * r);
      const g = beam(q0, q1, 0.035, 0.012, 0, new THREE70.Vector3(1, 0, 0));
      leather.push(g);
      beltSegments.push({ geometry: g, order: i });
    }
  };
  arc(upper, steps[1] + 6e-3, 0, Math.PI);
  arc(new THREE70.Vector3(lower.x, lower.y, lower.z), driveR + 6e-3, Math.PI, Math.PI * 2);
  const chips = [];
  for (let i = 0; i < rng.int(10, 18); i++) {
    const inTray = rng.chance(0.7);
    const x = inTray ? rng.range(-tray.w / 2 + 0.05, tray.w / 2 - 0.05) : rng.range(-0.5, 0.6);
    const z = inTray ? rng.range(-tray.d / 2 + 0.04, tray.d / 2 - 0.04) : rng.range(0.3, 0.55);
    chips.push({ position: [x, inTray ? tray.y + 0.016 : 2e-3, z], size: [PX * rng.range(0.5, 0.9), PX * 0.45], normal: [0, 1, 0], tone: rng.range(0.3, 0.7) });
  }
  bronze.push([buildQuads(chips), FIXED14]);
  const sorted = (list) => [...list.filter(([, k]) => k === FIXED14), ...list.filter(([, k]) => k !== FIXED14)];
  const group = new THREE70.Group();
  group.name = meta98.name;
  const ironMesh = new THREE70.Mesh(mergeParts(iron).geometry, metalMaterial(METALS.castIron, { id: 30, tone: true, grain: 0.05, seed: p.seed % 97 }));
  ironMesh.name = "iron";
  const bronzeMerged = mergeParts(sorted(bronze));
  const bronzeMesh = new THREE70.Mesh(bronzeMerged.geometry, metalMaterial(METALS.patinatedBronze, { id: 31, tone: true }));
  bronzeMesh.name = "bronze";
  const beltGeometry = mergeParts(leather.map((g) => [withTone(g, 0), FIXED14])).geometry;
  const beltMesh = new THREE70.Mesh(beltGeometry, createToonMaterial({ ramp: ["#120c08", "#2b1d14", "#4a3424", "#6e4f36"], ink: FABRICS.tarredLeather.ink, steps: [0.3, 0.55, 0.8], tone: true, id: 32 }));
  beltMesh.name = "belt";
  for (const mesh of [ironMesh, bronzeMesh, beltMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const rig = createRigidParts(bronzeMerged.geometry, bronzeMerged.partOf, 3);
  const beltTone = beltGeometry.attributes.aTone;
  const ranges = [];
  {
    let offset = 0;
    for (const s of beltSegments) {
      ranges.push([offset, s.geometry.attributes.position.count, s.order]);
      offset += s.geometry.attributes.position.count;
    }
  }
  const tmp = new THREE70.Matrix4();
  const turnX = (m, c, a) => m.makeTranslation(c.x, c.y, c.z).multiply(tmp.makeRotationX(a)).multiply(tmp.makeTranslation(-c.x, -c.y, -c.z));
  const lathe = {
    running: p.state === "running",
    angle: rng.range(0, Math.PI * 2),
    /** Où se tient l'opérateur (repère de l'asset), face au chariot. */
    operator: new THREE70.Vector3(carriageX - 0.1, 0, 0.75),
    setRunning(on) {
      lathe.running = !!on;
    }
  };
  let beltPhase = -1;
  const pose = () => {
    const a = lathe.angle;
    turnX(rig.matrices[SPINDLE], spindleAt, -a);
    turnX(rig.matrices[DRIVE], drive, -a * RATIO);
    turnX(rig.matrices[TAIL_WHEEL], tailWheel, 0);
    rig.apply();
    const phase = Math.floor(a / (Math.PI * 2) * 6) % 2;
    if (phase !== beltPhase) {
      beltPhase = phase;
      for (const [start, count, order] of ranges) beltTone.array.fill((order + phase) % 2 ? -0.18 : 0.08, start, start + count);
      beltTone.needsUpdate = true;
    }
  };
  pose();
  const baseUpdate = group.updateMatrixWorld.bind(group);
  let last = -1;
  group.updateMatrixWorld = (force) => {
    const time = Math.floor(sharedUniforms.uTime.value * 12) / 12;
    if (time !== last) {
      if (last >= 0 && lathe.running) {
        lathe.angle += Math.min(0.25, time - last) * SPEED;
        pose();
      }
      last = time;
    }
    baseUpdate(force);
  };
  group.userData.lathe = lathe;
  group.userData.asset = { id: meta98.id, params: p };
  return group;
}

// src/assets/props/machines/oil-drum.js
var oil_drum_exports = {};
__export(oil_drum_exports, {
  create: () => create99,
  dispose: () => disposeObject,
  meta: () => meta99,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE71 from "three";
var CONTENTS3 = { oil: "Huile (coulures noires)", electrolyte: "\xC9lectrolyte (vert-de-gris, bandeau rouge)" };
var POSES5 = { standing: "Debout", lying: "Couch\xE9 sur cales, robinet et bac", pallet: "Trois f\xFBts sur une palette" };
var SKINS = {
  oil: { ramp: ["#1c1d26", "#2f323d", "#4a4e5a", "#727782"], ink: "#101118", steps: [0.3, 0.52, 0.76] },
  electrolyte: { ramp: ["#8e2219", "#17251f", "#2a463e", "#466c60", "#8fb3a0"], ink: "#0c1411", steps: [0.03, 0.3, 0.52, 0.8] }
};
var params64 = {
  seed: seedParam("Change les bosses, les coulures, le ton de la t\xF4le et le tour du f\xFBt (place de la bonde et de la plaque)."),
  content: choiceParam("Contenu", CONTENTS3, "Huile (t\xF4le grise, coulures noires) ou \xE9lectrolyte (t\xF4le vert-de-gris, cro\xFBtes p\xE2les, bandeau rouge)."),
  pose: choiceParam("Pose", POSES5, "Un f\xFBt debout, un f\xFBt couch\xE9 sur cales avec robinet et bac d'\xE9gouttage, ou trois f\xFBts sur une palette.")
};
var meta99 = {
  id: "props/machines/oil-drum",
  name: "F\xFBt d'huile",
  nameEn: "Oil drum",
  category: "props",
  subcategory: "machines",
  description: "F\xFBt de l'Atelier du Complexe : t\xF4le bossel\xE9e \xE0 trois cercles de cuivre, bonde et \xE9vent, plaque de laiton grav\xE9e ; huile \xE0 coulures noires ou \xE9lectrolyte vert-de-gris \xE0 bandeau rouge. Debout, couch\xE9 sur cales avec robinet et bac, ou trois f\xFBts sur une palette. Fiche ATE-13.",
  tags: [
    "f\xFBt",
    "tonneau",
    "baril",
    "huile",
    "\xE9lectrolyte",
    "cercles de cuivre",
    "bonde",
    "\xE9vent",
    "plaque de laiton",
    "coulures",
    "bosses",
    "robinet",
    "bac d'\xE9gouttage",
    "cales",
    "palette",
    "avertissement",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "int\xE9rieur",
    "drum",
    "barrel",
    "oil",
    "electrolyte",
    "copper hoops",
    "bung",
    "vent",
    "brass plate",
    "drips",
    "dents",
    "tap",
    "drip tray",
    "chocks",
    "pallet",
    "warning band",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre du f\xFBt (ou de la palette) ; couch\xE9, l'axe suit x et le robinet regarde +x",
  footprint: { radius: 0.8, height: 0.96 },
  animated: [],
  params: params64,
  variants: [
    { id: "oil", name: "Huile, debout", params: {} },
    { id: "electrolyte", name: "\xC9lectrolyte, debout", params: { content: "electrolyte" } },
    { id: "lying", name: "Couch\xE9 sur cales", params: { pose: "lying" } },
    { id: "pallet", name: "Trois f\xFBts sur palette", params: { pose: "pallet", content: "electrolyte" } }
  ]
};
var RADIUS = 0.25;
var HEIGHT2 = 0.8;
var BAND5 = 1 / 16;
var lit4 = (t = 0) => (x, y, z, nx, ny) => t + (ny > 0.5 ? 0.14 : ny < -0.5 ? -0.3 : 0);
function drum(rng, content, skin, copper, { spin = 0, tap = false } = {}) {
  const parts = { skin: [], copper: [] };
  const body = plain(new THREE71.CylinderGeometry(RADIUS, RADIUS, HEIGHT2, 16, 8, true));
  body.translate(0, HEIGHT2 / 2, 0);
  const dents = Array.from({ length: rng.int(0, 3) }, () => ({ a: rng.range(0, Math.PI * 2), y: rng.range(0.15, 0.65), depth: rng.range(0.012, 0.03) }));
  const pos = body.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(x, z);
    let push = 0;
    for (const d of dents) {
      const da = Math.atan2(Math.sin(a - d.a), Math.cos(a - d.a));
      push += d.depth * Math.exp(-(da * da) / 0.12 - (y - d.y) ** 2 / 0.012);
    }
    const s = (RADIUS - push) / RADIUS;
    pos.setXYZ(i, x * s, y, z * s);
  }
  body.computeVertexNormals();
  const t0 = rng.range(-0.07, 0.07);
  parts.skin.push(withTone(body, (x, y) => t0 + 0.06 + (y > HEIGHT2 - 0.12 ? -0.06 : 0)));
  parts.skin.push(withTone(plain(new THREE71.CylinderGeometry(RADIUS - 0.012, RADIUS - 0.012, 0.012, 16)).translate(0, HEIGHT2 - 0.03, 0), t0 + 0.12));
  parts.skin.push(withTone(plain(new THREE71.CylinderGeometry(RADIUS, RADIUS, 0.01, 16)).translate(0, 5e-3, 0), -0.3));
  for (const [y, h] of [[HEIGHT2 - BAND5 / 2, BAND5], [HEIGHT2 * 0.33, BAND5 * 0.8], [HEIGHT2 * 0.67, BAND5 * 0.8]]) {
    parts.copper.push(withTone(ring({ radius: RADIUS - 4e-3, thickness: 0.016, height: h, y: y - h / 2, segments: 16 }), (x, yy, z, nx, ny) => ny > 0.5 ? 0.15 : ny < -0.5 ? -0.3 : -0.05));
  }
  parts.copper.push(withTone(ring({ radius: RADIUS - 4e-3, thickness: 0.012, height: 0.03, y: 0, segments: 16 }), -0.25));
  const lid = HEIGHT2 - 0.024;
  parts.copper.push(withTone(plain(new THREE71.CylinderGeometry(0.038, 0.04, 0.03, 8)).translate(0, lid + 0.015, 0.14), lit4(0.15)));
  parts.copper.push(withTone(buildBlock([0.02, 0.012, 0.05], [0, lid + 0.034, 0.14]), lit4(0)));
  parts.copper.push(withTone(plain(new THREE71.CylinderGeometry(0.02, 0.02, 0.022, 6)).translate(-0.06, lid + 0.011, -0.14), lit4(0.1)));
  const plateY = HEIGHT2 * 0.5;
  parts.copper.push(withTone(buildBlock([0.17, 0.11, 8e-3], [0, plateY, RADIUS + 4e-3]), 0.4));
  for (const [x, y] of [[-0.07, 0.04], [0.07, 0.04], [-0.07, -0.04], [0.07, -0.04]]) parts.copper.push(withTone(buildBlock([0.012, 0.012, 6e-3], [x, plateY + y, RADIUS + 0.011]), -0.4));
  for (let k = 0; k < 3; k++) {
    const vertical = rng.chance(0.5);
    parts.copper.push(withTone(buildBlock(vertical ? [0.014, rng.range(0.03, 0.06), 4e-3] : [rng.range(0.03, 0.08), 0.014, 4e-3], [rng.range(-0.04, 0.04), plateY + rng.range(-0.02, 0.02), RADIUS + 0.01]), -0.9));
  }
  const streakTone = content === "oil" ? -0.95 : 0.95;
  const streaks = rng.int(2, 5);
  for (let k = 0; k < streaks; k++) {
    const a = rng.range(-0.55, 0.55);
    const len = rng.range(0.12, content === "oil" ? 0.45 : 0.3);
    const w = rng.range(0.02, 0.035);
    const g = buildBlock([w, len, 4e-3], [0, HEIGHT2 - 0.07 - len / 2, RADIUS + 3e-3]);
    g.rotateY(a);
    parts.skin.push(withTone(g, streakTone));
    const top = buildBlock([w, 4e-3, 0.06], [0, lid + 2e-3, RADIUS - 0.04]);
    top.rotateY(a);
    parts.skin.push(withTone(top, streakTone));
  }
  if (content === "electrolyte") {
    const band = plain(new THREE71.CylinderGeometry(RADIUS + 4e-3, RADIUS + 4e-3, 0.07, 16, 1, true, 0.55, Math.PI * 2 - 1.1));
    band.translate(0, HEIGHT2 * 0.5 + 0, 0);
    parts.skin.push(withTone(band, -3));
  }
  if (tap) {
    parts.copper.push(withTone(plain(new THREE71.CylinderGeometry(0.018, 0.018, 0.07, 6)).translate(0.17, HEIGHT2 + 0.025, 0), lit4(0.2)));
    parts.copper.push(withTone(buildBlock([0.07, 0.03, 0.03], [0.2, HEIGHT2 + 0.06, 0]), lit4(0.2)));
    parts.copper.push(withTone(buildBlock([0.014, 0.014, 0.09], [0.17, HEIGHT2 + 0.075, 0]), lit4(0.35)));
  }
  const m = new THREE71.Matrix4().makeRotationY(spin);
  for (const g of parts.skin) skin.push(g.applyMatrix4(m));
  for (const g of parts.copper) copper.push(g.applyMatrix4(m));
}
function create99(given = {}) {
  const p = resolveParams(meta99.params, given);
  const rng = createRng(p.seed * 3313 + 97);
  const skin = [], copper = [], wood = [];
  const drums = [];
  const group = new THREE71.Group();
  group.name = meta99.name;
  const place = (list, m) => list.map((g) => g.applyMatrix4(m));
  if (p.pose === "lying") {
    const s = [], c = [];
    drum(rng, p.content, s, c, { tap: true });
    const m = new THREE71.Matrix4().makeTranslation(-HEIGHT2 / 2, RADIUS + 0.06, 0).multiply(new THREE71.Matrix4().makeRotationZ(-Math.PI / 2)).multiply(new THREE71.Matrix4().makeRotationY(rng.range(-0.15, 0.15)));
    skin.push(...place(s, m));
    copper.push(...place(c, m));
    for (const x of [-0.24, 0.24]) {
      for (const sz of [-1, 1]) wood.push(withTone(buildBlock([0.12, 0.1, 0.12], [x, 0.05, sz * 0.17], [0, 0, 0]), lit4(rng.range(-0.08, 0.08))));
      wood.push(withTone(buildBlock([0.1, 0.03, 0.44], [x, 0.015, 0]), lit4(-0.1)));
    }
    const tapX = HEIGHT2 / 2 + 0.08;
    copper.push(withTone(buildBlock([0.3, 0.05, 0.36], [tapX + 0.02, 0.025, 0]), (x, y, z, nx, ny) => ny > 0.5 ? -0.6 : -0.2));
    for (const [w, d, dx, dz] of [[0.3, 0.012, 0, 0.174], [0.3, 0.012, 0, -0.174], [0.012, 0.36, 0.144, 0], [0.012, 0.36, -0.144, 0]]) {
      copper.push(withTone(buildBlock([w, 0.07, d], [tapX + 0.02 + dx, 0.035, dz]), lit4(-0.05)));
    }
    skin.push(withTone(buildBlock([0.2, 4e-3, 0.24], [tapX + 0.02, 0.052, 0]), p.content === "oil" ? -0.95 : -0.55));
    drums.push({ center: new THREE71.Vector3(0, RADIUS + 0.06, 0), axis: new THREE71.Vector3(1, 0, 0) });
    group.userData.tap = new THREE71.Vector3(tapX, RADIUS + 0.06 - 0.2, 0);
  } else if (p.pose === "pallet") {
    for (const z of [-0.42, 0, 0.42]) wood.push(withTone(buildBlock([1.2, 0.09, 0.1], [0, 0.045, z]), lit4(-0.15)));
    for (let i = 0; i < 7; i++) wood.push(withTone(buildBlock([0.14, 0.025, 1], [-0.54 + i * 0.18, 0.1025, 0]), lit4((i % 2 ? 0.08 : -0.06) + rng.range(-0.05, 0.05))));
    const top = 0.115;
    const spots = [[-0.29, -0.2], [0.29, -0.2], [rng.range(-0.1, 0.1), 0.25]];
    for (const [x, z] of spots) {
      const s = [], c = [];
      drum(rng, p.content, s, c, { spin: rng.range(-0.7, 0.7) });
      const m = new THREE71.Matrix4().makeTranslation(x, top, z);
      skin.push(...place(s, m));
      copper.push(...place(c, m));
      drums.push({ center: new THREE71.Vector3(x, top, z), axis: new THREE71.Vector3(0, 1, 0) });
    }
  } else {
    drum(rng, p.content, skin, copper, { spin: rng.range(-0.6, 0.6) });
    drums.push({ center: new THREE71.Vector3(), axis: new THREE71.Vector3(0, 1, 0) });
  }
  const look = SKINS[p.content];
  const meshes = [
    ["skin", skin, createToonMaterial({ ramp: look.ramp, ink: look.ink, steps: look.steps, tone: true, crease: true, id: 30 })],
    ["copper", copper, metalMaterial(METALS.copper, { id: 31, tone: true, steps: [0.28, 0.46, 0.68, 0.92] })],
    ["wood", wood, createToonMaterial({ ramp: WOODS.oak.ramp, ink: WOODS.oak.ink, steps: [0.26, 0.48, 0.74], tone: true, crease: true, id: 20 })]
  ];
  for (const [name, list, material] of meshes) {
    if (list.length === 0) {
      material.dispose();
      continue;
    }
    const mesh = new THREE71.Mesh(mergeToned(list), material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.userData.drums = drums;
  group.userData.asset = { id: meta99.id, params: p };
  return group;
}

// src/assets/props/tools/anvil.js
var anvil_exports = {};
__export(anvil_exports, {
  create: () => create100,
  dispose: () => disposeObject,
  meta: () => meta100,
  setWind: () => setWind,
  tick: () => tick
});
import * as THREE72 from "three";
var KINDS9 = {
  stump: "Enclume sur souche (Atelier)",
  "test-block": "Bloc d'essai (salle 4, capteurs)"
};
var params65 = {
  seed: seedParam("Change l'orientation de l'enclume, la souche (hauteur, cernes, fente), les \xE9caillures, le marteau ; pour le bloc, les marques de coups et le bouquet de c\xE2bles."),
  kind: choiceParam("Mod\xE8le", KINDS9, "Enclume de forge sur sa souche, ou bloc d'enclume d'essai sur dalle, bard\xE9 de capteurs (salle 4).")
};
var meta100 = {
  id: "props/tools/anvil",
  name: "Enclume",
  nameEn: "Anvil",
  category: "props",
  subcategory: "tools",
  description: "Enclume du Complexe : enclume de fonte \xE0 bec et talon, table polie, trou carr\xE9, pos\xE9e sur une souche fendue cercl\xE9e de fer (Atelier) ; ou bloc d'acier d'essai sur dalle de pierre, bard\xE9 de 8 capteurs de quartz dont les c\xE2bles fins partent en bouquet (salle 4). Fiches ATE-04, E4-01.",
  tags: [
    "enclume",
    "souche",
    "bec",
    "talon",
    "table",
    "trou carr\xE9",
    "fonte",
    "cercles de fer",
    "marteau",
    "bloc d'essai",
    "acier",
    "capteurs",
    "quartz",
    "c\xE2bles",
    "dalle",
    "forge",
    "atelier",
    "le complexe",
    "complexe",
    "ancien-tech",
    "outil",
    "int\xE9rieur",
    "anvil",
    "stump",
    "horn",
    "heel",
    "face",
    "hardy hole",
    "cast iron",
    "iron hoops",
    "hammer",
    "test block",
    "steel",
    "sensors",
    "quartz crystal",
    "cables",
    "stone slab",
    "smithy",
    "workshop",
    "ancient complex",
    "ancient-tech",
    "tool",
    "indoor",
    "procedural"
  ],
  biomes: ["interior"],
  version: 1,
  added: "2026-11-20",
  units: "1 unit\xE9 = 1 m\xE8tre ; origine au sol, au centre de la souche (ou de la dalle) ; le bec de l'enclume pointe vers +x avant la rotation de la graine",
  footprint: { radius: 1.05, height: 1.05 },
  animated: [],
  params: params65,
  variants: [
    { id: "stump", name: "Sur souche", params: {} },
    { id: "test-block", name: "Bloc d'essai", params: { kind: "test-block" } }
  ]
};
function create100(given = {}) {
  const p = resolveParams(meta100.params, given);
  const rng = createRng(p.seed * 7919 + 449);
  const group = new THREE72.Group();
  group.name = meta100.name;
  if (p.kind === "test-block") buildTestBlock(group, rng, p);
  else buildStump(group, rng, p);
  group.userData.asset = { id: meta100.id, params: p };
  return group;
}
function anvilBody(rng) {
  const parts = [];
  const iron = (top2, side) => (x, y, z, nx, ny) => ny > 0.5 ? top2 : ny < -0.5 ? -0.35 : side;
  parts.push(withTone(buildBlock([0.34, 0.06, 0.22], [-0.02, 0.03, 0]), iron(-0.1, -0.15)));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(withTone(buildBlock([0.08, 0.05, 0.06], [-0.02 + sx * 0.15, 0.025, sz * 0.12]), -0.2));
  parts.push(withTone(buildBlock([0.26, 0.28, 0.16], [-0.02, 0.2, 0], [0, 0, 0], { taper: 0.3 }), iron(0, -0.05)));
  const top = 0.45;
  const face = gridBlock([0.5, 0.13, 0.14], [-0.05, top - 0.065, 0], { cell: 0.06 });
  const chips = Array.from({ length: rng.int(1, 3) }, () => [rng.range(-0.28, 0.18), rng.chance(0.5) ? 0.07 : -0.07]);
  parts.push(withTone(face, (x, y, z, nx, ny) => {
    if (ny > 0.5) return 0.42 + (Math.abs(x + 0.05) < 0.12 ? 0.08 : 0);
    let t = ny < -0.5 ? -0.35 : 0;
    for (const [cx, cz] of chips) if (Math.abs(x - cx) < 0.04 && Math.sign(z) === Math.sign(cz) && y > top - 0.03) t += 0.3;
    return t;
  }));
  parts.push(withTone(buildBlock([0.08, 0.1, 0.12], [0.24, top - 0.07, 0]), iron(0.15, -0.02)));
  const horn = buildLathe([[0, 0], [0.065, 0], [4e-3, 0.22], [0, 0.22]], { segments: 6, facets: true, start: Math.PI / 6 });
  horn.rotateZ(-Math.PI / 2).translate(0.28, top - 0.065, 0);
  parts.push(withTone(horn, (x, y, z, nx, ny) => ny > 0.4 ? 0.28 : -0.05));
  parts.push(withTone(buildBlock([0.06, 0.08, 0.1], [-0.33, top - 0.04, 0]), iron(0.35, -0.02)));
  parts.push(buildQuads([
    { position: [-0.24, top + 15e-4, 0], size: [PX * 0.9, PX * 0.9], normal: [0, 1, 0], tone: -1.1 },
    { position: [-0.16, top + 15e-4, 0], size: [PX * 0.5, PX * 0.5], normal: [0, 1, 0], tone: -1 }
  ]));
  return { parts, top };
}
function buildStump(group, rng, p) {
  const wood = [], iron = [];
  const H2 = rng.range(0.55, 0.64), R3 = rng.range(0.23, 0.26);
  const sides = 9;
  const spin = rng.range(0, Math.PI);
  wood.push(withTone(buildLathe([[0, 0], [R3 + 0.03, 0], [R3 + 0.01, 0.12], [R3, H2], [0, H2]], { segments: sides, facets: true, start: spin }), (x, y, z, nx, ny) => ny > 0.5 ? 0.25 : -0.05 - 0.15 * (1 - Math.min(1, y / 0.15))));
  for (let k = 1; k <= 3; k++) {
    const r = R3 * (k / 4) + rng.range(-0.012, 0.012);
    wood.push(withTone(ring({ radius: r, height: 2e-3, y: H2, thickness: PX * 0.4, segments: sides }), -0.32));
  }
  const crackA = rng.range(0, Math.PI * 2), crackL = rng.range(0.2, 0.42);
  const cn = [Math.cos(crackA), 0, Math.sin(crackA)];
  wood.push(buildQuads([
    { position: [cn[0] * (R3 + 3e-3), H2 - crackL / 2, cn[2] * (R3 + 3e-3)], size: [PX * 0.45, crackL], normal: cn, tone: -1 },
    { position: [cn[0] * R3 * 0.55, H2 + 2e-3, cn[2] * R3 * 0.55], size: [R3 * 0.9, PX * 0.4], normal: [0, 1, 0], tone: -0.9 }
  ]));
  for (const y of [0.1, H2 - 0.08]) iron.push(withTone(ring({ radius: R3 + 6e-3 + (y < 0.2 ? 0.012 : 0), height: 0.04, y, thickness: 0.016, segments: sides }), (x, yy, z, nx, ny) => ny > 0.5 ? 0.2 : 0.02));
  const body = anvilBody(rng);
  const yaw = rng.range(-0.35, 0.35);
  const m = new THREE72.Matrix4().makeRotationY(yaw).setPosition(0, H2, 0);
  for (const g of body.parts) iron.push(g.applyMatrix4(m));
  group.userData.strike = new THREE72.Vector3(-0.05, H2 + body.top, 0).applyMatrix4(new THREE72.Matrix4().makeRotationY(yaw));
  group.userData.surface = { y: H2 + body.top, size: [0.5, 0.14] };
  if (rng.chance(0.7)) {
    const a = rng.range(0, Math.PI * 2);
    const foot = new THREE72.Vector3(Math.cos(a) * (R3 + 0.22), 0, Math.sin(a) * (R3 + 0.22));
    const lean = new THREE72.Vector3(Math.cos(a) * (R3 + 0.02), H2 - 0.08, Math.sin(a) * (R3 + 0.02));
    wood.push(withTone(beam(foot.clone().add(new THREE72.Vector3(0, 0.06, 0)), lean, 0.035, 0.03), 0.45));
    const head = buildBlock([0.15, 0.06, 0.06], [0, 0, 0]);
    head.applyMatrix4(new THREE72.Matrix4().makeRotationY(-a + Math.PI / 2).setPosition(foot.x, 0.04, foot.z));
    iron.push(withTone(head, (x, y, z, nx, ny) => ny > 0.5 ? 0.25 : -0.1));
  }
  const woodMesh = new THREE72.Mesh(mergeToned(wood), createToonMaterial({
    ramp: ["#2a1a17", "#4a2f24", "#71492f", "#9a6a42"],
    ink: WOODS.walnut.ink,
    steps: [0.28, 0.5, 0.76],
    tone: true,
    crease: true,
    pattern: "speckle",
    patternParams: [16, 0.06, 0.14, 1],
    seed: p.seed % 97,
    id: 20
  }));
  woodMesh.name = "stump";
  const ironMesh = new THREE72.Mesh(mergeToned(iron), metalMaterial(METALS.castIron, { id: 30, tone: true, grain: 0.04, seed: p.seed % 97 }));
  ironMesh.name = "anvil";
  for (const mesh of [woodMesh, ironMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
function buildTestBlock(group, rng, p) {
  const stone = [], steel = [], quartz = [];
  const SH = 0.4, S = 1.2;
  const slab = gridBlock([S, SH, S], [0, SH / 2, 0], { cell: 0.15 });
  stone.push(withTone(slab, (x, y, z, nx, ny) => ny > 0.5 ? -0.05 + (Math.max(Math.abs(x), Math.abs(z)) > S / 2 - 0.07 ? 0.12 : 0) : -0.08 - 0.15 * (1 - y / SH)));
  stone.push(buildQuads([
    { position: [0, SH + 1e-3, S / 2 - 0.09], size: [S - 0.18, PX * 0.4], normal: [0, 1, 0], tone: -0.6 },
    { position: [0, SH + 1e-3, -S / 2 + 0.09], size: [S - 0.18, PX * 0.4], normal: [0, 1, 0], tone: -0.6 },
    { position: [S / 2 - 0.09, SH + 1e-3, 0], size: [PX * 0.4, S - 0.18], normal: [0, 1, 0], tone: -0.6 },
    { position: [-S / 2 + 0.09, SH + 1e-3, 0], size: [PX * 0.4, S - 0.18], normal: [0, 1, 0], tone: -0.6 }
  ]));
  const B = 0.6, BH = 0.5, top = SH + BH;
  steel.push(withTone(gridBlock([B, BH, B], [0, SH + BH / 2, 0], { cell: 0.075 }), (x, y, z, nx, ny) => {
    if (ny > 0.5) return 0.12 + (Math.max(Math.abs(x), Math.abs(z)) > B / 2 - 0.05 ? 0.2 : 0);
    return -0.05 - 0.2 * (1 - (y - SH) / BH);
  }));
  const dents = [];
  for (let i = 0; i < rng.int(4, 8); i++) {
    const r = rng.range(0, 0.12), a = rng.range(0, Math.PI * 2);
    dents.push({ position: [Math.cos(a) * r, top + 15e-4, Math.sin(a) * r], size: [PX * rng.range(0.6, 1.1), PX * rng.range(0.6, 1.1)], normal: [0, 1, 0], tone: rng.range(-0.55, -0.3) });
  }
  steel.push(buildQuads(dents));
  steel.push(withTone(buildBlock([B + 0.06, 0.04, B + 0.06], [0, SH + 0.02, 0]), -0.45));
  const sensors = [];
  for (let side = 0; side < 4; side++) {
    const a = side * Math.PI / 2;
    const n = new THREE72.Vector3(Math.sin(a), 0, Math.cos(a));
    const t = new THREE72.Vector3(Math.cos(a), 0, -Math.sin(a));
    for (const u of [-0.15, 0.15]) {
      const c = new THREE72.Vector3().addScaledVector(t, u).addScaledVector(n, B / 2).setY(SH + BH * (side % 2 ? 0.58 : 0.42));
      sensors.push({ c, n });
      steel.push(withTone(beam(c, c.clone().addScaledVector(n, 0.025), 0.07, 0.07), -0.35));
      quartz.push(withTone(beam(c.clone().addScaledVector(n, 0.02), c.clone().addScaledVector(n, 0.05), 0.05, 0.05), 0.9));
    }
  }
  const out = rng.chance(0.5) ? new THREE72.Vector3(-1, 0, 0) : new THREE72.Vector3(0, 0, 1);
  const knot = out.clone().multiplyScalar(S / 2 - 0.12).add(new THREE72.Vector3(out.z ? 0.3 : 0, SH + 0.03, out.x ? -0.3 : 0));
  const exit = knot.clone().addScaledVector(out, 0.16).setY(SH - 0.02);
  const floor = exit.clone().addScaledVector(out, 0.18).setY(0.02);
  sensors.forEach(({ c, n }, i) => {
    const tip = c.clone().addScaledVector(n, 0.05);
    const down = tip.clone().addScaledVector(n, 0.06).setY(SH + 0.02);
    const spread = (i - 3.5) * 0.012;
    const k = knot.clone().add(new THREE72.Vector3(out.z ? spread : 0, 0, out.x ? spread : 0));
    quartz.push(withTone(cable([tip, tip.clone().addScaledVector(n, 0.05).setY(tip.y - 0.05), down, down.clone().lerp(k, 0.5), k], { radius: 0.012, sides: 3 }), -0.95));
  });
  quartz.push(withTone(cable([knot, exit, floor, floor.clone().addScaledVector(out, 0.12)], { radius: 0.035, sides: 5 }), -0.85));
  steel.push(withTone(ring({ radius: 0.036, height: 0.05, thickness: 0.012, segments: 6 }).translate(knot.x, knot.y - 0.025, knot.z), 0.1));
  const stoneMesh = new THREE72.Mesh(mergeToned(stone), stoneMaterial(STONES.smoked, { seed: p.seed % 97, id: 20 }));
  stoneMesh.name = "slab";
  const steelMesh = new THREE72.Mesh(mergeToned(steel), metalMaterial(METALS.iron, { id: 30, tone: true, grain: 0.03, seed: p.seed % 97 }));
  steelMesh.name = "block";
  const quartzMesh = new THREE72.Mesh(mergeToned(quartz), createToonMaterial({ ramp: GLASSES.clear.ramp, ink: GLASSES.clear.ink, steps: [0.25, 0.5, 0.78], tone: true, crease: true, id: 31 }));
  quartzMesh.name = "sensors";
  for (const mesh of [stoneMesh, steelMesh, quartzMesh]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.userData.strike = new THREE72.Vector3(0, top, 0);
  group.userData.surface = { y: top, size: [B, B] };
  group.userData.sensors = sensors.map(({ c, n }) => c.clone().addScaledVector(n, 0.05));
}

// src/worlds/ancient-complex-atelier.js
var ATELIER = { name: "Atelier", x0: 15, x1: 27, z0: -12, z1: -2, h: 5.5 };
var HALF_PI3 = Math.PI / 2;
var AMBER4 = GLOWS.amber.light;
var WALL_CUT3 = { rule: "wall", height: -1 };
var CORNER_CUT2 = { rule: "corner", height: -1 };
var VIEW_HIDE3 = { rule: "view", height: -1 };
var WEST_H = 7;
var BEAM_Y = 5;
var BEAMS_Z = [-10.75, -8.25, -5.75, -3.25];
var NORTH_BAY = 21;
function buildAtelier({ seed, state, colliders, sources, counts, cutObject: cutObject2 }) {
  const rng = createRng(seed * 4241 + 919);
  const r = ATELIER;
  const kit = new InteriorKit();
  const group = new THREE73.Group();
  group.name = "Atelier";
  const objects = [];
  const asleep = state === "asleep";
  const turnY = new THREE73.Vector3(0, 1, 0);
  const addBox = (x, z, rotY, [w, d, oz = 0], active = null) => {
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const swap = Math.abs(s) > 0.5;
    colliders.add(x + s * oz, z + c * oz, (swap ? d : w) / 2, (swap ? w : d) / 2, active);
  };
  const put = (key, x, z, rotY = 0, box3 = null, y = 0) => {
    const index = kit.place(key, x, z, rotY, y);
    if (box3) addBox(x, z, rotY, box3);
    return index;
  };
  const worldPoint = (local, x, z, rotY, y = 0) => local.clone().applyAxisAngle(turnY, rotY).add(new THREE73.Vector3(x, y, z));
  const light = (position, color, radius, strength, dust = 4) => sources.push({ position, color, radius, strength, dust });
  const SMALL = { castShadow: false };
  const SLAB = { castShadow: false };
  kit.model("slab", glyph_floor_slab_exports, { variant: "intact", groove: "dark", seed: seed + 201 }, SLAB);
  kit.model("slab-worn", glyph_floor_slab_exports, { variant: "worn", groove: "dark", seed: seed + 202 }, SLAB);
  kit.model("slab-stained", glyph_floor_slab_exports, { variant: "stained", groove: "dark", seed: seed + 203 }, SLAB);
  const oily = /* @__PURE__ */ new Set(["16,-11", "18,-11", "18,-9", "20,-9", "24,-11", "26,-11", "24,-9", "16,-3", "18,-3"]);
  for (let x = r.x0 + 1; x < r.x1; x += 2) {
    for (let z = r.z0 + 1; z < r.z1; z += 2) {
      const roll = rng.next();
      const turn = rng.int(0, 3) * HALF_PI3;
      const aisle = z === -7 && x < 21;
      const key = oily.has(`${x},${z}`) ? roll < 0.85 ? "slab-stained" : "slab-worn" : aisle ? "slab-worn" : "slab";
      put(key, x, z, turn, null, -0.2);
      counts.slabs += 1;
    }
  }
  const wall = (key, variant, h, glyphs = "dim", cut2 = WALL_CUT3) => {
    kit.model(key, glyph_wall_exports, { seed: seed * 13 + 901 + key.length, variant, height: h, width: 2, glyphs }, { cut: cut2, castShadow: true });
    return key;
  };
  wall("wall", "plain", r.h);
  wall("wall-west", "plain", WEST_H);
  for (let c = r.x0 + 1; c < r.x1; c += 2) {
    if (c !== 20 && c !== 22) {
      put("wall", c, r.z0, 0);
      colliders.add(c, r.z0, 1, 0.3);
    }
    put("wall", c, r.z1, Math.PI);
    colliders.add(c, r.z1, 1, 0.3);
    counts.walls += 2;
  }
  for (let c = r.z0 + 1; c < r.z1; c += 2) {
    put("wall", r.x1, c, -HALF_PI3);
    colliders.add(r.x1, c, 0.3, 1);
    if (c !== -7) {
      put("wall-west", r.x0 + 0.02, c, HALF_PI3);
      colliders.add(r.x0, c, 0.3, 1);
    }
    counts.walls += 2;
  }
  kit.model("pillar-west", glyph_column_exports, { seed: seed + 911, shape: "square", height: WEST_H, diameter: 0.92, glyphs: "dim" }, { cut: CORNER_CUT2, castShadow: true });
  kit.model("pillar", glyph_column_exports, { seed: seed + 912, shape: "square", height: r.h, diameter: 0.9, glyphs: "dim" }, { cut: CORNER_CUT2, castShadow: true });
  for (const z of [r.z0, r.z1]) {
    put("pillar-west", r.x0, z, 0);
    put("pillar", r.x1, z, 0, [0.9, 0.9]);
  }
  const bay = create5({ seed: seed * 31 + 41, model: "double", height: r.h, state: "closed", glyphs: "dim" });
  bay.position.set(NORTH_BAY, 0, r.z0);
  group.add(bay);
  objects.push(bay);
  cutObject2(bay);
  const bayOpen = bay.userData.door.opening.width;
  for (const s of [-1, 1]) colliders.add(NORTH_BAY + s * (2 + bayOpen / 2) / 2, r.z0, (2 - bayOpen / 2) / 2, 0.3);
  counts.doors += 1;
  const beamLength = r.x1 - r.x0 - 0.6;
  const BEAM = { cut: VIEW_HIDE3, castShadow: true };
  kit.model("beam", riveted_beam_exports, { seed: seed + 931, model: "beam", length: beamLength, height: BEAM_Y, support: "corbels" }, BEAM);
  const railBeam = kit.model("beam-rail", riveted_beam_exports, { seed: seed + 932, model: "beam-rail", length: beamLength, height: BEAM_Y, support: "corbels" }, BEAM);
  BEAMS_Z.forEach((z, i) => put(i === 0 ? "beam-rail" : "beam", (r.x0 + r.x1) / 2, z, 0));
  counts.furniture += 4;
  const FURNACE = { x: 18, z: -10.6 };
  const furnace = kit.model("furnace", coil_furnace_exports, { seed: seed + 941, state: asleep ? "standby" : "full" }, { castShadow: true });
  put("furnace", FURNACE.x, FURNACE.z, 0, [1.5, 1.5]);
  const mouth = worldPoint(furnace.userData.lightPoint ?? new THREE73.Vector3(0, 0.6, 0.8), FURNACE.x, FURNACE.z, 0);
  light(mouth, FORGE_GLOW.light, asleep ? 1.8 : 3.8, asleep ? 0.5 : 0.85, asleep ? 2 : 8);
  kit.model("anvil", anvil_exports, { seed: seed + 942, kind: "stump" }, SMALL);
  put("anvil", 18.3, -8.7, 0.35, [0.9, 0.7]);
  const hoistObject = create25({
    seed: seed + 943,
    model: "beam-hoist",
    rails: "off",
    railHeight: railBeam.userData.rail.running,
    load: "ingots",
    lift: 0.85,
    trolley: 0.5
  });
  hoistObject.position.set(19.05, 0, BEAMS_Z[0]);
  hoistObject.traverse((child) => {
    if (!child.isMesh || !child.material.uniforms?.uRamp) return;
    child.castShadow = false;
    enableCutaway(child.material, VIEW_HIDE3.rule, VIEW_HIDE3.height);
    child.customDepthMaterial = child.material.userData.depthMaterial;
  });
  group.add(hoistObject);
  objects.push(hoistObject);
  kit.model("reel", cable_reel_exports, { seed: seed + 944, fill: "half" }, SMALL);
  put("reel", 16.3, -10.9, 0, [0.8, 1.3]);
  counts.furniture += 4;
  kit.model("lathe", metal_lathe_exports, { seed: seed + 951, state: asleep ? "idle" : "running", work: "bar" }, SMALL);
  put("lathe", 23.9, -11.15, 0, [1.7, 0.8]);
  kit.model("drums", oil_drum_exports, { seed: seed + 952, pose: "pallet" }, SMALL);
  put("drums", 26, -10.95, 0.25, [1.3, 1.3]);
  counts.furniture += 2;
  const GANTRY = { x: 22.6, z: -8 };
  const gantryObject = create25({ seed: seed + 961, model: "gantry", load: "crate", lift: 0.25, trolley: 0.5, state: asleep ? "idle" : "loop" });
  gantryObject.position.set(GANTRY.x, 0, GANTRY.z);
  group.add(gantryObject);
  objects.push(gantryObject);
  const gantry = gantryObject.userData.hoist;
  for (const s of [-1, 1]) colliders.add(GANTRY.x + s * 1.42, GANTRY.z, 0.12, 1.25);
  colliders.add(GANTRY.x + gantry.hook.x, GANTRY.z, 0.38, 0.33, () => gantry.bottom < 1.7);
  counts.furniture += 1;
  const BENCH = { x: 21.4, z: -4.6 };
  const bench = kit.model("bench", workbench_exports, { seed: seed + 971, kind: "central", clutter: "used" }, { castShadow: true });
  put("bench", BENCH.x, BENCH.z, 0, [2.7, 1]);
  const top = bench.userData.surface?.y ?? 0.92;
  const lamp = kit.model("bench-lamp", articulated_lamp_exports, { seed: seed + 972, kind: "workshop", mount: "clamp", state: asleep ? "off" : "lit" }, { castShadow: false });
  put("bench-lamp", BENCH.x + 1, BENCH.z - 0.43, Math.PI, null, top);
  if (!asleep) light(worldPoint(lamp.userData.lightPoint ?? new THREE73.Vector3(0, 0.6, 0.3), BENCH.x + 1, BENCH.z - 0.43, Math.PI, top).add(new THREE73.Vector3(0, -0.35, 0)), AMBER4, 2.6, 0.6, 3);
  kit.model("stool", bronze_stool_exports, { seed: seed + 974, model: "workshop" }, SMALL);
  put("stool", BENCH.x + 1.6, BENCH.z + 0.3, rng.range(0, 1), [0.45, 0.45]);
  counts.furniture += 3;
  const east = r.x1 - 0.3;
  kit.model("rack", tool_rack_exports, { seed: seed + 981, fill: "some" }, { cut: WALL_CUT3, castShadow: false });
  put("rack", east, -9.2, -HALF_PI3, [2, 0.35, 0.17]);
  kit.model("prints", parts_shelf_exports, { seed: seed + 982, model: "prints", fill: "some" }, { cut: WALL_CUT3, castShadow: false });
  put("prints", east, -7, -HALF_PI3, [2, 0.55, 0.27]);
  const table = kit.model("light-table", light_table_exports, { seed: seed + 983, state: asleep ? "off" : "on", tilt: 12 }, SMALL);
  put("light-table", east - 0.55, -4.9, -HALF_PI3, [1.5, 1]);
  if (!asleep) light(worldPoint(table.userData.lightPoint ?? new THREE73.Vector3(0, 1, 0), east - 0.55, -4.9, -HALF_PI3), GLOWS.amber.ramp[3], 2, 0.45, 2);
  kit.model("watchmaker", workbench_exports, { seed: seed + 984, kind: "watchmaker" }, SMALL);
  put("watchmaker", east - 0.4, -3.05, -HALF_PI3, [1.2, 0.75]);
  put("stool", east - 1.3, -3, HALF_PI3 + rng.range(-0.3, 0.3), [0.45, 0.45]);
  kit.model("parts", parts_shelf_exports, { seed: seed + 985, model: "parts", fill: "full" }, { cut: WALL_CUT3, castShadow: false });
  put("parts", 23.2, r.z1 - 0.3, Math.PI, [2, 0.55, 0.27]);
  counts.furniture += 6;
  kit.model("cart", complex_cart_exports, { seed: seed + 991, model: "heavy", load: "half" }, SMALL);
  put("cart", 17.6, -3.3, 0.05, [2, 0.95]);
  counts.furniture += 1;
  const TRAY_H = 2.6;
  const face = r.z0 + 0.3;
  const runs = [[[r.x0 + 0.3, face], [19.4, face]], [[22.6, face], [r.x1 - 0.3, face], [r.x1 - 0.3, -10.2]]];
  kit.model("trays", { create: (p) => mergeRuns(runs.map((points) => createRun(points, p))) }, { seed: seed + 995, mount: "wall", height: TRAY_H }, { cut: WALL_CUT3, castShadow: false });
  put("trays", 0, 0, 0);
  const hooks = /* @__PURE__ */ new Set();
  const hanging = kit.model("lamp", filament_lamp_exports, { seed: seed + 997, height: 3.2, chain: r.h - 3.2, state: asleep ? "off" : "lit" }, { cut: VIEW_HIDE3 });
  for (const [x, z] of [[18, -7], [24, -5]]) {
    put("lamp", x, z, 0);
    hooks.add(`${x},${z}`);
    const p = hanging.userData.lightPoint ?? new THREE73.Vector3(0, 3.2, 0);
    if (!asleep) light(new THREE73.Vector3(x + p.x, p.y - 0.8, z + p.z), AMBER4, 4.4, 0.6, 6);
    counts.lamps += 1;
  }
  kit.build();
  group.add(kit.group);
  const update = () => {
    kit.update();
  };
  return {
    group,
    hooks,
    gantry,
    hoist: hoistObject.userData.hoist,
    update,
    /** Montre ou cache le doublage du mur ouest (vu des Archives, il passerait devant leur mur est). */
    setWestWall(visible) {
      for (const key of ["wall-west", "pillar-west"]) for (const mesh of kit.models.get(key)?.meshes ?? []) mesh.visible = visible;
    },
    stats: () => kit.stats(),
    dispose() {
      kit.dispose();
      for (const object of objects) {
        object.traverse((child) => {
          child.geometry?.dispose();
          child.material?.userData?.depthMaterial?.dispose();
          child.material?.dispose?.();
        });
      }
      group.clear();
    }
  };
}
function mergeRuns(groups) {
  const [first, ...rest] = groups;
  for (const mesh of first.children) {
    const others = rest.map((g) => g.getObjectByName(mesh.name)).filter(Boolean);
    if (!others.length) continue;
    const merged = mergeToned([mesh.geometry, ...others.map((o) => o.geometry)]);
    mesh.geometry.dispose();
    mesh.geometry = merged;
  }
  for (const g of rest) disposeObject(g);
  return first;
}

// src/worlds/ancient-complex.js
var COMPLEX_ROOMS = {
  vestibule: { label: "Vestibule" },
  corridor: { label: "Couloir de liaison" },
  sas: { label: "Le Sas", meters: 10 },
  archives: { label: "Les Archives", meters: 18 },
  atelier: { label: "L'Atelier", meters: 12 },
  key: { label: "Salle 1 \xB7 La Clef", meters: 8 },
  cassette: { label: "Salle 2 \xB7 La Cassette", meters: 7 },
  ...Object.fromEntries(
    wings.map(({ id, label, depth }, i) => [id, { label: "Salle " + (i + 3) + " \xB7 " + label, meters: depth }])
  ),
  gallery: { label: "La Grande Galerie", meters: 48 },
  rotunda: { label: "La Rotonde", meters: 14 }
};
var SAS_STATES = {
  check: { label: "V\xE9rification" },
  awake: { label: "\xC9veill\xE9" },
  asleep: { label: "Endormi" }
};
var ROOMS = {
  sas: { name: "Sas de Scellement", x0: -5, x1: 5, z0: 0, z1: 6, h: 5 },
  vestibule: { name: "Vestibule", x0: -3, x1: 3, z0: 6, z1: 10, h: 4 },
  archives: ARCHIVES,
  atelier: ATELIER
};
var WALL_CUT4 = { rule: "wall", height: -1 };
var HIDE_ON_WALL = { rule: "wall", height: -1 };
var CORNER_CUT3 = { rule: "corner", height: -1 };
var VIEW_HIDE4 = { rule: "view", height: -1 };
var AMBER5 = GLOWS.amber.light;
var HALF_PI4 = Math.PI / 2;
var STEP_UP = 0.4;
var DESK = { x: -4.4, z: 3 };
var OPERATOR = { x: -3.45, z: 3, radius: 1 };
var LEVER_STEP = 0.22;
var WAVE_SPEED = 3.4;
var WAVE_REACH = 13;
var cutObject = (object) => {
  object.traverse((child) => {
    if (!child.isMesh || !child.material.uniforms?.uRamp) return;
    enableCutaway(child.material, WALL_CUT4.rule, WALL_CUT4.height);
    child.customDepthMaterial = child.material.userData.depthMaterial;
  });
};
function buildEntrance({ id, seed, state, colliders, counts, sources, sequence, refresh }) {
  const R3 = ROOMS, rooms2 = [{ id, ...R3[id] }], vestibule = id === "vestibule";
  const rng = createRng(seed * 7919 + 501);
  const kit = new InteriorKit();
  const group = new THREE74.Group();
  const objects = [];
  const reveal = { value: new THREE74.Vector4(DESK.x, 1.1, DESK.z, state === "awake" ? WAVE_REACH : 0) };
  const GLYPH_OFF = GLOWS.amber.ramp[0];
  const GROOVE_OFF = STONES.blackBasalt.ink;
  const GROOVE_ON = "#7c3a16";
  const put = (key, x, z, rotY = 0, box3 = null, y = 0) => {
    const index = kit.place(key, x, z, rotY, y);
    if (box3) addBox(x, z, rotY, box3);
    return index;
  };
  const addBox = (x, z, rotY, [w, d, oz = 0]) => {
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const swap = Math.abs(s) > 0.5;
    colliders.add(x + s * oz, z + c * oz, (swap ? d : w) / 2, (swap ? w : d) / 2);
  };
  const onWall = (r, side, t, inset = 0) => {
    const face = 0.3 + inset;
    if (side === "n") return [t, r.z0 + face, 0];
    if (side === "s") return [t, r.z1 - face, Math.PI];
    if (side === "w") return [r.x0 + face, t, HALF_PI4];
    return [r.x1 - face, t, -HALF_PI4];
  };
  const wallItem = (key, r, side, t, inset, box3 = null) => {
    const [x, z, turn] = onWall(r, side, t, inset);
    counts.furniture += 1;
    return put(key, x, z, turn, box3);
  };
  const SLAB = { castShadow: false };
  const grooveReveal = { mesh: "groove", uniform: reveal, off: GROOVE_OFF };
  if (!vestibule) {
    kit.model(
      "slab",
      glyph_floor_slab_exports,
      { variant: "intact", groove: "amber", seed: seed + 1 },
      { ...SLAB, reveal: grooveReveal }
    );
    kit.model(
      "slab-worn",
      glyph_floor_slab_exports,
      { variant: "worn", groove: "amber", seed: seed + 2 },
      { ...SLAB, reveal: grooveReveal }
    );
    kit.model(
      "slab-cracked",
      glyph_floor_slab_exports,
      { variant: "cracked", groove: "amber", seed: seed + 3 },
      { ...SLAB, reveal: grooveReveal }
    );
    kit.model(
      "slab-trapdoor",
      glyph_floor_slab_exports,
      { variant: "trapdoor", groove: "amber", seed: seed + 4 },
      { ...SLAB, reveal: grooveReveal }
    );
    for (const key of ["slab", "slab-worn", "slab-cracked", "slab-trapdoor"]) {
      kit.models.get(key).prototype.traverse((child) => {
        if (child.isMesh && child.name === "groove")
          child.material.uniforms.uRamp.value.forEach((c) => c.copy(rgb(GROOVE_ON)));
      });
    }
  } else {
    kit.model("slab-out", glyph_floor_slab_exports, { variant: "worn", groove: "dark", seed: seed + 5 }, SLAB);
    kit.model("slab-out-cracked", glyph_floor_slab_exports, { variant: "cracked", groove: "dark", seed: seed + 6 }, SLAB);
  }
  const spots = [
    [-2, 1],
    [2, 1],
    [-2, 5],
    [2, 5],
    [-4, 3],
    [4, 1]
  ];
  const trap = spots[rng.int(0, 3)];
  const crack = spots[(spots.indexOf(trap) + 1 + rng.int(0, 3)) % spots.length];
  for (const r of rooms2) {
    for (let x = r.x0 + 1; x < r.x1; x += 2) {
      for (let z = r.z0 + 1; z < r.z1; z += 2) {
        const flip = rng.chance(0.5) ? Math.PI : 0;
        const roll = rng.next();
        let key;
        let turn;
        if (r.id === "sas") {
          const toward = Math.abs(-x - z) >= Math.abs(-x + z) ? 0 : HALF_PI4;
          turn = toward + flip;
          key = x === 0 ? "slab-worn" : trap[0] === x && trap[1] === z ? "slab-trapdoor" : crack[0] === x && crack[1] === z ? "slab-cracked" : "slab";
        } else {
          turn = rng.int(0, 3) * HALF_PI4;
          key = roll < 0.35 ? "slab-out-cracked" : "slab-out";
        }
        put(key, x, z, turn, null, -0.2);
        counts.slabs += 1;
      }
    }
  }
  const pieces = /* @__PURE__ */ new Map();
  const addEdge = (r, axis, line, from, to, inward) => {
    for (let c = from + 1; c < to; c += 2) {
      const key = `${axis}:${line}:${c}`;
      const piece = pieces.get(key);
      if (piece) piece.shared = true;
      else pieces.set(key, { axis, line, c, inward, room: r, shared: false });
    }
  };
  for (const r of rooms2) {
    addEdge(r, "x", r.z0, r.x0, r.x1, 1);
    addEdge(r, "x", r.z1, r.x0, r.x1, -1);
    addEdge(r, "z", r.x0, r.z0, r.z1, 1);
    addEdge(r, "z", r.x1, r.z0, r.z1, -1);
  }
  const wallTurn = (axis, inward) => axis === "x" ? inward > 0 ? 0 : Math.PI : inward > 0 ? HALF_PI4 : -HALF_PI4;
  const wallXZ = (axis, line, c) => axis === "x" ? [c, line] : [line, c];
  const addDoor = ({ axis, line, at, width, object }) => {
    const centers = width === 6 ? [at - 2, at, at + 2] : [at];
    const first = pieces.get(`${axis}:${line}:${centers[0]}`);
    for (const c of centers) pieces.delete(`${axis}:${line}:${c}`);
    const [x, z] = wallXZ(axis, line, at);
    object.position.set(x, 0, z);
    object.rotation.y = wallTurn(axis, first.inward);
    cutObject(object);
    group.add(object);
    objects.push(object);
    const door = object.userData.door;
    const open = door.opening.width;
    for (const s of [-1, 1]) colliders.add(x + s * (width / 2 + open / 2) / 2, z, (width / 2 - open / 2) / 2, 0.3);
    colliders.add(x, z, open / 2, 0.3, () => door.blocking);
    counts.doors += 1;
    return door;
  };
  const iris = addDoor({
    axis: "x",
    line: 6,
    at: 0,
    width: 6,
    object: create76({ seed: seed * 31 + 11, height: R3.sas.h, state: "closed" })
  });
  if (!vestibule) {
    const northObject = create5({
      seed: seed * 31 + 12,
      model: "standard",
      height: R3.sas.h,
      state: "closed",
      glyphs: "lit"
    });
    northObject.traverse((child) => {
      if (child.isMesh && child.name === "glow") enableReveal(child.material, reveal, GLYPH_OFF);
    });
    addDoor({ axis: "x", line: 0, at: 0, width: 2, object: northObject });
  }
  const sill = iris.opening;
  const surfaces = [{ minX: -sill.width / 2, maxX: sill.width / 2, minZ: 5.66, maxZ: 6.34, top: sill.sill }];
  const nicheAt = rng.chance(0.5) ? 1 : 5;
  const wallModel = (h, variant, glyphs) => {
    const key = `wall-${h}-${variant}-${glyphs}`;
    kit.model(
      key,
      glyph_wall_exports,
      { seed: seed * 13 + h * 7 + variant.length, variant, height: h, width: 2, glyphs },
      {
        cut: WALL_CUT4,
        castShadow: true,
        reveal: glyphs === "lit" ? { mesh: "glyphs", uniform: reveal, off: GLYPH_OFF } : null
      }
    );
    return key;
  };
  for (const piece of pieces.values()) {
    const [x, z] = wallXZ(piece.axis, piece.line, piece.c);
    const sas2 = piece.room.id === "sas";
    const variant = sas2 && piece.axis === "z" && piece.line === R3.sas.x0 && piece.c === nicheAt ? "niche" : "plain";
    put(wallModel(piece.room.h, variant, sas2 ? "lit" : "off"), x, z, wallTurn(piece.axis, piece.inward));
    if (piece.axis === "x") colliders.add(x, z, 1, 0.3);
    else colliders.add(x, z, 0.3, 1);
    counts.walls += 1;
  }
  const corners = /* @__PURE__ */ new Map();
  for (const r of rooms2) {
    for (const [x, z] of [
      [r.x0, r.z0],
      [r.x1, r.z0],
      [r.x0, r.z1],
      [r.x1, r.z1]
    ]) {
      const key = `${x},${z}`;
      corners.set(key, Math.max(corners.get(key) ?? 0, r.h));
    }
  }
  for (const [key, h] of corners) {
    const [x, z] = key.split(",").map(Number);
    const model = `pillar-${h}`;
    kit.model(
      model,
      glyph_column_exports,
      { seed: seed + h, shape: "square", height: h, diameter: 0.9 },
      { cut: CORNER_CUT3, castShadow: true }
    );
    put(model, x, z, 0, [0.9, 0.9]);
  }
  const base = {
    group,
    surfaces,
    stats: () => kit.stats(),
    dispose() {
      kit.dispose();
      objects.forEach((o) => disposeObject(o));
    }
  };
  if (vestibule) {
    kit.model("hand-lamp", hand_lamp_exports, { seed: seed + 44, pose: "standing", state: "lit" }, SLAB);
    put("hand-lamp", 1.85, 7, -0.6);
    sources.push({ position: new THREE74.Vector3(1.85, 0.55, 7), color: AMBER5, radius: 2.6, strength: 0.75, dust: 6 });
    counts.furniture += 1;
    kit.build();
    group.add(kit.group);
    return {
      ...base,
      hooks: /* @__PURE__ */ new Set(),
      update() {
        kit.update();
      }
    };
  }
  const sas = R3.sas;
  kit.model("bench", stone_bench_exports, { seed: seed + 21, model: "sas" });
  kit.model("locker", equipment_locker_exports, { seed: seed + 24, model: "locker" }, { cut: HIDE_ON_WALL });
  kit.model(
    "grate",
    vent_grate_exports,
    { seed: seed + 31, model: "wall", height: 0.5, light: "standby" },
    { cut: HIDE_ON_WALL }
  );
  kit.model("plaque", glyph_plaque_exports, { seed: seed + 32, model: "inscription", height: 2.15 }, { cut: HIDE_ON_WALL });
  kit.model(
    "plaque-archives",
    glyph_plaque_exports,
    { seed: seed + 33, model: "direction", room: 1, arrow: "none", height: 2.05 },
    { cut: HIDE_ON_WALL }
  );
  kit.model("pipe", copper_pipe_exports, { seed: seed + 35, piece: "straight", height: 3.4 }, { cut: HIDE_ON_WALL });
  kit.model("valve", wheel_valve_exports, { seed: seed + 37, height: 1.3 }, { cut: HIDE_ON_WALL });
  kit.model("cable", braided_cable_exports, { seed: seed + 40, layout: "floor", gauge: "study", length: 2 }, SLAB);
  kit.model("trunk-open", travel_trunk_exports, {
    seed: seed + 42,
    state: "open",
    content: rng.chance(0.6) ? "cassettes" : "tools"
  });
  kit.model("trunk-closed", travel_trunk_exports, { seed: seed + 43, state: "closed", size: "large" });
  const posts = kit.model("posts", bronze_railing_exports, { seed: seed + 45, kind: "chain", segments: 2, span: 1.1 });
  const railing = (x, z, rotY) => {
    put("posts", x, z, rotY);
    const c = Math.cos(rotY), s = Math.sin(rotY);
    for (const [x1, z1, x2, z2] of posts.userData.blocking) {
      const ax = x + x1 * c + z1 * s, az = z - x1 * s + z1 * c;
      const bx = x + x2 * c + z2 * s, bz = z - x2 * s + z2 * c;
      colliders.add((ax + bx) / 2, (az + bz) / 2, Math.abs(bx - ax) / 2 + 0.08, Math.abs(bz - az) / 2 + 0.08);
    }
    counts.furniture += 1;
  };
  const deskObject = create64({ seed: seed + 27, model: "check" });
  deskObject.position.set(DESK.x, 0, DESK.z);
  deskObject.rotation.y = HALF_PI4;
  group.add(deskObject);
  objects.push(deskObject);
  addBox(DESK.x, DESK.z, HALF_PI4, [1, 0.55]);
  counts.furniture += 1;
  const desk = deskObject.userData.desk;
  wallItem("plaque", sas, "w", 3, 0.01);
  wallItem("grate", sas, "w", nicheAt === 1 ? 5 : 1, 0);
  put("cable", sas.x0 + 0.5, nicheAt === 1 ? 1.3 : 4.7, HALF_PI4);
  for (const t of [2, 4]) wallItem("locker", sas, "e", t, 0, [1.8, 0.4, 0.2]);
  for (const t of [2, 4]) wallItem("pipe", sas, "e", t, 0);
  wallItem("pipe", sas, "n", 3, 0);
  wallItem("valve", sas, "n", 4.1, 0, [0.4, 0.3, 0.15]);
  for (const t of [-2.6, 2.6]) wallItem("bench", sas, "n", t, 0.3, [2.2, 0.55]);
  wallItem("plaque-archives", sas, "n", 1.45, 0.01);
  put("trunk-open", -3.8, 5.15, Math.PI - 0.12, [0.8, 0.5]);
  put("trunk-closed", 3.75, 5.2, Math.PI + 0.08, [0.95, 0.6]);
  counts.furniture += 2;
  railing(-1.6, 4.15, HALF_PI4);
  railing(1.6, 4.15, HALF_PI4);
  const lampModels = {
    hanging: { asset: filament_lamp_exports, params: { height: 3, chain: 1.5 }, cut: VIEW_HIDE4, radius: 4.4, drop: 0.8 },
    wall: { asset: filament_lamp_exports, params: { mount: "wall", height: 2.6 }, cut: HIDE_ON_WALL, radius: 3.6, drop: 0 }
  };
  const lamps = [];
  const hooks = /* @__PURE__ */ new Set();
  const _v = new THREE74.Vector3();
  const lamp = (kind, x, z, turn, lit5) => {
    const spec = lampModels[kind];
    const onKey = `lamp-${kind}-on`;
    const offKey = `lamp-${kind}-off`;
    const proto = kit.model(onKey, spec.asset, { seed: seed + 70, ...spec.params, state: "lit" }, { cut: spec.cut });
    kit.model(offKey, spec.asset, { seed: seed + 70, ...spec.params, state: "off" }, { cut: spec.cut });
    const on = kit.place(onKey, x, z, turn);
    const off = kit.place(offKey, x, z, turn);
    if (kind === "hanging") hooks.add(`${x},${z}`);
    _v.copy(proto.userData.lightPoint ?? new THREE74.Vector3(0, 2.5, 0)).applyAxisAngle(new THREE74.Vector3(0, 1, 0), turn);
    const source = {
      position: new THREE74.Vector3(x + _v.x, _v.y - spec.drop, z + _v.z),
      color: AMBER5,
      radius: spec.radius,
      strength: 0.62,
      on: lit5
    };
    sources.push(source);
    lamps.push({
      onKey,
      offKey,
      on,
      off,
      source,
      rest: lit5,
      distance: source.position.distanceTo(_v.set(reveal.value.x, reveal.value.y, reveal.value.z))
    });
    counts.lamps += 1;
  };
  const keep = rng.chance(0.5) ? -2 : 2;
  const awake = state === "awake";
  lamp("hanging", -2, 3, 0, awake || keep === -2);
  lamp("hanging", 2, 3, 0, awake || keep === 2);
  {
    const [x, z, turn] = onWall(sas, "e", 3, 0);
    lamp("wall", x, z, turn, awake);
  }
  {
    const [x, z, turn] = onWall(sas, "w", nicheAt === 1 ? 4.8 : 1.2, 0);
    lamp("wall", x, z, turn, awake);
  }
  kit.build();
  group.add(kit.group);
  for (const l of lamps) {
    kit.setVisible(l.onKey, l.on, l.source.on);
    kit.setVisible(l.offKey, l.off, !l.source.on);
  }
  const checking = state === "check";
  const verifiedLevers = desk.levers.map((_, i) => i % 2 === 0);
  const setLamp = (l, lit5) => {
    if (l.source.on === lit5) return;
    l.source.on = lit5;
    kit.setVisible(l.onKey, l.on, lit5);
    kit.setVisible(l.offKey, l.off, !lit5);
    refresh();
  };
  if (checking && sequence.phase === "done") verifiedLevers.forEach((v, i) => desk.setLever(i, v));
  let time = 0;
  const near = (p, x, z, d) => Math.hypot(p.x - x, p.z - z) < d;
  const updateSequence = (target) => {
    const s = sequence;
    if (s.phase === "idle" && near(target, OPERATOR.x, OPERATOR.z, OPERATOR.radius)) {
      s.phase = "levers";
      s.start = time;
      s.lever = 0;
    }
    if (s.phase === "levers") {
      while (s.lever < desk.levers.length && time - s.start >= (s.lever + 1) * LEVER_STEP) {
        desk.setLever(s.lever, verifiedLevers[s.lever]);
        s.lever += 1;
      }
      if (s.lever >= desk.levers.length && time - s.start >= (desk.levers.length + 2) * LEVER_STEP) {
        s.phase = "wave";
        s.start = time;
      }
    }
    if (s.phase === "wave") {
      s.radius = Math.min(WAVE_REACH, (time - s.start) * WAVE_SPEED);
      if (s.radius >= WAVE_REACH) s.phase = "done";
    }
    reveal.value.w = s.radius;
    for (const l of lamps) setLamp(l, l.rest || s.radius > l.distance);
  };
  return {
    ...base,
    hooks,
    update(target, dt, elapsed) {
      time = elapsed;
      updateSequence(target);
      kit.update();
    }
  };
}
var extensions = wings.map(wingPlan);
var studies = [
  { id: "key", z: -30, x0: 10.4, half: 4 },
  { id: "cassette", z: -42, x0: 11.4, half: 3 }
];
var rects = Object.entries({ ...ROOMS, corridor: CORRIDOR, gallery: GALLERY });
function locate(x, z, layout2) {
  for (const [id, r] of layout2?.rects ?? rects) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return id;
  for (const study of layout2 ? [] : studies)
    if (x >= study.x0 && x < 18.7 && Math.abs(z - study.z) < study.half && (x <= 18.4 || Math.abs(z - study.z) < 0.7))
      return study.id;
  if (Math.hypot(x - 21, z + 75) <= 7 || z < -68 && z > -69 && Math.abs(x - 21) < 1.4) return "rotunda";
  for (const e of extensions) if ((!layout2 || e.ray) && e.contains(x, z)) return e.ray && e.localZ(x, z) > e.d ? "link-" + e.id : e.id;
  return null;
}
var passages = [
  ["sas", "vestibule", { x: 0, z: 6 }],
  ["sas", "archives", { x: 0, z: 0 }],
  ["archives", "atelier", { x: 15, z: -7 }],
  ["atelier", "corridor", { x: 21, z: -12 }],
  ["corridor", "gallery", { x: 21, z: -20 }],
  ["gallery", "rotunda", { x: 21, z: -68 }],
  ...studies.map((s) => ["gallery", s.id, { x: 18.7, z: s.z }]),
  ...extensions.flatMap(
    (e) => e.ray ? [
      ["rotunda", "link-" + e.id, e.point(0, e.end)],
      ["link-" + e.id, e.id, e.point(0, e.d)]
    ] : [["gallery", e.id, e.point(0, e.end)]]
  )
];
function prepareZone(root, id, edges2) {
  const coverage = { value: 1 }, doors = /* @__PURE__ */ new Map();
  root.updateWorldMatrix(true, true);
  function register(obj) {
    if (obj.userData.door) {
      const pos = obj.getWorldPosition(new THREE74.Vector3());
      const edge = edges2.find(([a, b, p]) => (id === a || id === b) && Math.hypot(p.x - pos.x, p.z - pos.z) < 0.2);
      if (edge) doors.set(edge[0] === id ? edge[1] : edge[0], { object: obj, door: obj.userData.door, point: edge[2] });
      return;
    }
    const m = obj.material;
    if (m?.uniforms?.uRamp && !m.uniforms.uRoomCoverage) {
      m.uniforms.uRoomCoverage = coverage;
      m.fragmentShader = m.fragmentShader.replace(
        "void main() {",
        `uniform float uRoomCoverage;
 void main() {
 if(uRoomCoverage<1.0){
 vec2 a=mod(floor(gl_FragCoord.xy),4.0);
 vec2 b=mod(a,2.0);
 vec2 c=floor(a/2.0);
 float threshold=(4.0*mod(2.0*b.x+3.0*b.y,4.0)+mod(2.0*c.x+3.0*c.y,4.0)+0.5)/16.0;
 if(uRoomCoverage<=threshold) discard;
 }`
      );
    }
    for (const child of obj.children) register(child);
  }
  register(root);
  return { coverage, doors };
}
function makeCeiling(seed, r, hookSet, key) {
  const ceilingKit = new InteriorKit();
  ceilingKit.model(
    "vault",
    coffered_vault_exports,
    { seed: seed + 80 + key, display: "ceiling", hook: "none" },
    { castShadow: false }
  );
  ceilingKit.model(
    "vault-hook",
    coffered_vault_exports,
    { seed: seed + 81 + key, display: "ceiling", hook: "hook" },
    { castShadow: false }
  );
  for (let x = r.x0 + 1; x < r.x1; x += 2) {
    for (let z = r.z0 + 1; z < r.z1; z += 2)
      ceilingKit.place(hookSet.has(`${x},${z}`) ? "vault-hook" : "vault", x, z, 0, r.h);
  }
  ceilingKit.build();
  ceilingKit.group.visible = false;
  return ceilingKit;
}
function buildZone(context) {
  const { id, seed, counts, colliders } = context;
  if (context.layout?.rooms[id]) {
    const part2 = context.layout.build(context);
    const roof2 = makeCeiling(seed, context.layout.rooms[id], /* @__PURE__ */ new Set(), 30);
    return {
      ...part2,
      ceiling: roof2.group,
      dispose() {
        roof2.dispose();
        part2.dispose();
      }
    };
  }
  const r = ROOMS[id];
  const study = studies.find((s) => s.id === id);
  if (!r && !study) {
    const wing = extensions.find((e) => e.id === id || "link-" + e.id === id);
    if (wing) return buildWing(wing, { ...context, link: id !== wing.id });
    return { ...buildGallery(context), h: { corridor: CORRIDOR, gallery: GALLERY, rotunda: ROTUNDA }[id].h };
  }
  const entry = id === "sas" || id === "vestibule";
  const part = entry ? buildEntrance(context) : study ? buildStudy({ ...context, z: study.z, seed: seed + (id === "key" ? 0 : 41) }) : id === "archives" ? buildArchives(context) : buildAtelier(context);
  const roof = r && makeCeiling(seed, r, part.hooks, id === "archives" ? 10 : id === "atelier" ? 20 : 0);
  let back;
  if (!entry) {
    const x = study ? 18.7 : id === "archives" ? 0 : 15, z = study ? study.z : id === "archives" ? 0 : -7;
    back = create5({
      model: study ? "study" : "standard",
      number: id === "key" ? 1 : 2,
      seed,
      height: study ? 4 : id === "archives" ? 5 : 7,
      state: "closed"
    });
    back.position.set(x, 0, z);
    back.rotation.y = study ? HALF_PI4 : id === "archives" ? 0 : -HALF_PI4;
    cutObject(back);
    part.group.add(back);
    counts.doors++;
    const door = back.userData.door;
    colliders.add(x, z, id === "archives" ? 1 : 0.3, id === "archives" ? 0.3 : 1, () => door.blocking);
    if (!study) {
      const opening = door.opening.width / 2;
      for (const sign of [-1, 1]) {
        const offset = sign * (1 + opening) / 2, half2 = (1 - opening) / 2;
        if (id === "archives") colliders.add(x + offset, z, half2, 0.3);
        else colliders.add(x, z + offset, 0.3, half2);
      }
    }
  }
  return {
    ...part,
    ceiling: roof ? roof.group : part.ceiling,
    h: r?.h ?? part.h,
    update(target, dt, time) {
      if (entry) part.update(target, dt, time);
      else part.update(time);
    },
    dispose() {
      if (back) disposeObject(back);
      roof?.dispose();
      part.dispose();
    }
  };
}
function createAncientComplex({ seed = 1, state = "check", diorama = false, layout: layout2 = null } = {}) {
  const zoneAt = (x, z) => locate(x, z, layout2);
  const edges2 = layout2 ? [...layout2.edges, ...passages.filter(([a]) => a === "rotunda" || a.startsWith("link-"))] : passages;
  seed = THREE74.MathUtils.clamp(Math.round(seed) || 0, 0, 9999);
  if (!(state in SAS_STATES)) state = "check";
  const group = new THREE74.Group();
  const bounds2 = { minX: -16, maxX: 55, minZ: -122, maxZ: 11 };
  const story = createStudySequence();
  const sequence = {
    phase: state === "check" ? "idle" : "done",
    start: 0,
    lever: 0,
    radius: state === "awake" ? WAVE_REACH : 0
  };
  const first = layout2 ? layout2.spawn.clone() : new THREE74.Vector3(0, 0, 4.2);
  const last = first.clone();
  const focus = new THREE74.Vector3();
  let current, time = 0, thirdPerson = false, daylight = null;
  if (!diorama) {
    daylight = createDaylight({ azimuth: THREE74.MathUtils.degToRad(160), elevation: THREE74.MathUtils.degToRad(62) });
    daylight.setSun(THREE74.MathUtils.degToRad(160), THREE74.MathUtils.degToRad(62));
    group.add(daylight.light, daylight.light.target);
  }
  const unlocked = () => sequence.phase === "done";
  const route = layout2?.route ?? [
    { x: 0, z: 2, pass: true },
    { x: -3.3, z: 2.6, pass: true },
    { x: -3.35, z: 2.6 },
    // devant le pupitre : la vérification commence
    { x: -0.3, z: 1.8, pass: true, gate: () => unlocked(), wait: [-3.35, 2.6] },
    { x: 0, z: 1.7 },
    // devant la porte nord, qui s'ouvre
    { x: 0, z: -1.6, pass: true }
  ];
  let routeIndex = 0, planned = !!layout2;
  function archivesTour(archives) {
    const st = archives.stair;
    const at = archives.stairAt;
    const c = Math.cos(at.rotY), sn = Math.sin(at.rotY);
    const point = (radius, t, extra = {}) => {
      const lx = Math.sin(t) * radius, lz = Math.cos(t) * radius;
      return { x: at.x + c * lx + sn * lz, z: at.z - sn * lx + c * lz, pass: true, ...extra };
    };
    const step = st.treads[1].a0 - st.treads[0].a0;
    const enter2 = st.landing.a0 - 2 * step;
    const tight = { reach: 0.25 };
    const below = [
      point(1.75, enter2),
      point(0.66, enter2, tight),
      point(0.66, st.landing.a0 + 0.2, tight),
      point(0.66, st.landing.a1 - 0.15, tight)
    ];
    const up = st.treads.map((tr) => point(0.66, (tr.a0 + tr.a1) / 2, tight));
    const landing = [point(0.66, 0, tight), point(1.6, 0, tight)];
    const m = archives.mezzanine;
    return [
      { x: 0, z: -1.6, pass: true, archives: true },
      { x: 0, z: -5, pass: true },
      // l'allée entre les tables de l'ouest
      { x: 3.6, z: -5, pass: true },
      { x: 4, z: -7.5, pass: true },
      { x: 6, z: -7.5 },
      // face au catalogue
      { x: 2, z: -7.7, pass: true },
      { x: 0, z: -7.7, pass: true },
      ...below,
      ...up,
      ...landing,
      { x: m.x - 2, z: m.z, pass: true },
      { x: m.x + 4, z: m.z },
      // sur la mezzanine, devant les rangs hauts
      { x: at.x + 0.6, z: m.z, pass: true },
      ...landing.slice().reverse(),
      ...up.slice().reverse(),
      ...below.slice().reverse(),
      { x: 0, z: -7.7, pass: true },
      { x: 3.6, z: -7.7, pass: true },
      { x: 3.6, z: -3.2, pass: true },
      { x: 7.3, z: -3.3 },
      // au pied d'une échelle roulante
      { x: 3.6, z: -3.2, pass: true },
      { x: 3.6, z: -5, pass: true },
      ...atelierTour(),
      { x: 0, z: -5, pass: true },
      { x: 0, z: -1.6, pass: true }
    ];
  }
  function atelierTour() {
    const toDoor = [
      { x: 3.6, z: -7.6, pass: true },
      { x: 8.6, z: -7.6, pass: true },
      { x: 9, z: -5, pass: true },
      { x: 12.1, z: -5.2, pass: true },
      { x: 13.4, z: -6.9 }
      // devant la porte de l'Atelier, qui s'ouvre
    ];
    return [
      ...toDoor,
      { x: 16, z: -7, pass: true, wait: [14.2, -7], atelier: true },
      { x: 19.4, z: -7.6 },
      // face au four et à l'enclume
      { x: 20.2, z: -6.3, pass: true },
      { x: 22.6, z: -6.2 },
      // devant le portique : la caisse monte et descend
      { x: 25, z: -6.6, pass: true },
      // on le contourne par l'est
      { x: 25, z: -9.7, pass: true },
      { x: 23.6, z: -10.1 },
      // devant le tour
      ...galleryTour(),
      { x: 25, z: -9.7, pass: true },
      { x: 25, z: -6.4, pass: true },
      { x: 24.6, z: -5 },
      // devant la table à calques
      { x: 23.6, z: -3.5, pass: true },
      { x: 21.4, z: -3.5 },
      // devant l'établi
      { x: 19.6, z: -3.6, pass: true },
      { x: 19.3, z: -5.8, pass: true },
      { x: 16, z: -7, pass: true },
      { x: 13.4, z: -6.9, pass: true, wait: [15.8, -7] },
      ...toDoor.slice(0, -1).reverse(),
      { x: 3.6, z: -5, pass: true }
    ];
  }
  function galleryTour() {
    const steps = hallTour();
    for (const e of extensions.slice().reverse()) {
      const start = e.ray ? { x: ROTUNDA.x, z: ROTUNDA.z } : { x: 21, z: e.z };
      const i = steps.findIndex((p) => p.z <= start.z);
      const stop = { x: e.spawn.x, z: e.spawn.z };
      steps.splice(i, 0, start, stop, start);
    }
    return steps;
  }
  let neighbor = null, transition = null, halos = null;
  function mount(id) {
    const colliders = new BoxColliders(), walk = new WalkSurfaces({ stepUp: STEP_UP }), sources = [];
    const counts = { rooms: 1, slabs: 0, walls: 0, doors: 0, furniture: 0, lamps: 0 };
    let dust;
    const part = buildZone({
      layout: layout2,
      id,
      seed,
      state,
      story,
      counts,
      colliders,
      walk,
      sources,
      sequence,
      cutObject,
      refresh() {
        halos?.refresh();
        dust?.refresh();
      }
    });
    const root = new THREE74.Group();
    root.name = id;
    root.add(part.group, part.ceiling);
    group.add(root);
    part.ceiling.visible = thirdPerson;
    if (layout2) {
      layout2.illuminate(root);
      sources.length = 0;
    }
    if (!diorama && sources.length) {
      dust = createLampDust(sources, { perLamp: 10, lamps: 5 });
      root.add(dust.mesh);
    }
    return { id, root, part, counts, colliders, walk, dust, sources, ...prepareZone(root, id, edges2) };
  }
  function syncView() {
    current.root.visible = true;
    current.part.ceiling.visible = thirdPerson;
    if (neighbor) {
      neighbor.root.visible = thirdPerson;
      neighbor.part.ceiling.visible = thirdPerson;
      transition.reverse.object.visible = !thirdPerson;
    }
    halos?.dispose();
    halos = diorama || layout2 ? null : createHaloPool([...current.sources, ...thirdPerson && neighbor ? neighbor.sources : []]);
  }
  function release(zone) {
    if (!zone) return;
    group.remove(zone.root);
    zone.dust?.dispose();
    zone.part.dispose();
    if (zone.id === "oracle" || zone.id === "gate") story.detach();
  }
  function enter(id, player) {
    if (!id || current?.id === id) return;
    last.copy(player);
    if (neighbor?.id === id) {
      [current, neighbor] = [neighbor, current];
      current.coverage.value = 1;
      if (current.dust) current.dust.mesh.visible = true;
      if (!thirdPerson) syncView();
    } else {
      release(neighbor);
      release(current);
      neighbor = transition = null;
      current = mount(id);
      syncView();
    }
    if (id === "archives" && !planned) {
      route.push(...archivesTour(current.part), { x: 0, z: 2, pass: true }, { x: 0, z: 4.2, pass: true });
      planned = true;
    }
    story.visit(id);
  }
  function updatePassage(player, dt) {
    const distance = ({ point }) => Math.hypot(player.x - point.x, player.z - point.z);
    if (!transition) {
      let best = Infinity;
      for (const [id, gate] of current.doors) {
        if (current.id === "sas" && !unlocked() && (id === "archives" || player.z <= 4.6)) continue;
        const d = distance(gate);
        const limit = current.id === "gallery" && gate.door.opening.width < 2 ? 2.16 : 2.55;
        if (d < limit && d < best) {
          best = d;
          transition = { from: current.id, to: id, gate, progress: 0 };
        }
      }
    }
    if (!transition) return;
    const t = transition;
    const near = distance(t.gate) < 2.65;
    if (near && t.progress === 1 || dt <= 0) return;
    const duration = t.gate.door.duration ?? 1.6;
    t.progress = THREE74.MathUtils.clamp(t.progress + (near ? dt : -dt * 1.35) / duration, 0, 1);
    if (!neighbor && t.progress >= 0.08) {
      neighbor = mount(t.to);
      story.restore(t.to);
      if (t.to === "sas") neighbor.part.update(player, 0, time);
      t.reverse = neighbor.doors.get(t.from);
      syncView();
    }
    t.gate.door.setOpen(t.progress);
    if (neighbor) {
      t.reverse.door.setOpen(t.progress);
      neighbor.coverage.value = THREE74.MathUtils.smoothstep(t.progress, 0.08, 0.24);
      if (neighbor.dust) neighbor.dust.mesh.visible = t.progress > 0.22;
    }
    if (t.progress === 0) {
      if (neighbor) {
        if (current.id === t.to) t.reverse.object.visible = true;
        release(neighbor);
        neighbor = null;
        syncView();
      }
      transition = null;
    }
  }
  enter(layout2?.start ?? "sas", first);
  return {
    group,
    seed,
    state,
    bounds: bounds2,
    story,
    sequence,
    spawn: first,
    spawnHeading: Math.PI,
    interior: true,
    center: layout2?.center.clone() ?? new THREE74.Vector3(0, 0, 3),
    meters: layout2 ? layout2.rooms[layout2.start].x1 - layout2.rooms[layout2.start].x0 : 10,
    get room() {
      return current.id;
    },
    get counts() {
      return current.counts;
    },
    /** On ne recule pas jusqu'à voir le vide autour des pièces, ni ne se couche au ras du sol. */
    viewLimits: { minZoom: 0.8, minElevation: THREE74.MathUtils.degToRad(22) },
    /** Brume : un voile sombre tramé au fond de la pièce (isométrique : compté depuis le point regardé). */
    fog: layout2 ? { third: { near: 0, far: 0, max: 0 } } : { iso: { near: 2, far: 14, max: 0.5 }, third: { near: 3, far: 16, max: 0.55 } },
    heightAt(x, z, y = 0) {
      let h = 0;
      for (const s of current.part.surfaces ?? []) if (x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ) h = s.top;
      return current.walk.heightAt(x, z, y, h);
    },
    ceilingAt(x, z) {
      return current.part.clearance?.(x, z) ?? current.part.h;
    },
    setThirdPerson(value) {
      if (thirdPerson === value) return;
      thirdPerson = value;
      syncView();
    },
    collide(p, radius, y, probe2 = false) {
      if (probe2) {
        current.walk.forget(p);
        current.colliders.collide(p, radius, 0);
        current.walk.collide(p, radius, 0, (x, z, h) => this.heightAt(x, z, h));
        const probeZone = zoneAt(p.x, p.z);
        if (probeZone !== current.id && probeZone !== neighbor?.id) {
          p.x = last.x;
          p.z = last.z;
        }
        return;
      }
      if (y === void 0) {
        enter(zoneAt(p.x, p.z), p);
        current.walk.forget(p);
        y = 0;
      }
      current.colliders.collide(p, radius, y);
      current.walk.collide(p, radius, y, (x, z, h) => this.heightAt(x, z, h));
      const next = zoneAt(p.x, p.z);
      if (!next || next !== current.id && current.doors.get(next)?.door.blocking) {
        p.x = last.x;
        p.z = last.z;
      } else {
        last.copy(p);
        enter(next, p);
      }
    },
    strollTarget() {
      if (routeIndex >= route.length) routeIndex = 0;
      const step = route[routeIndex];
      if (step.gate && !step.gate()) return { x: step.wait[0], z: step.wait[1] };
      routeIndex++;
      return step;
    },
    setMood() {
    },
    update({ camera, target, player = target, dt = 0, viewRadius = 15, shadows }) {
      time += dt;
      enter(zoneAt(player.x, player.z), player);
      current.part.update(player, dt, time);
      updatePassage(player, dt);
      story.update();
      if (thirdPerson && camera) {
        camera.getWorldDirection(focus);
        focus.y = 0;
        focus.normalize().multiplyScalar(4).add(target);
      } else focus.copy(target);
      halos?.update(focus, time, camera);
      current.dust?.update(focus, camera);
      if (thirdPerson) neighbor?.dust?.update(focus, camera);
      if (shadows && daylight) daylight.update(target, Math.min(viewRadius + 6, 30));
    },
    stats() {
      return { ...current.part.stats(), fraction: 1 };
    },
    dispose() {
      halos?.dispose();
      release(neighbor);
      release(current);
      daylight?.dispose();
      group.clear();
    }
  };
}
function createStudySequence() {
  const openingDuration = 9.5;
  const keys = /* @__PURE__ */ new Set(), inserted = /* @__PURE__ */ new Set(), times = /* @__PURE__ */ new Map();
  const now = () => sharedUniforms.uTime.value;
  let wake = Infinity, alignment = Infinity;
  return {
    keys,
    inserted,
    locks: [],
    steles: [],
    detach() {
      this.locks = [];
      this.steles = [];
      this.gate = this.circle = this.tower = null;
    },
    get opened() {
      return now() >= alignment + openingDuration;
    },
    collect(n) {
      if ([1, 2, 3].includes(n)) keys.add(n);
    },
    insert(n, t = now()) {
      if (!keys.has(n) || inserted.has(n)) return false;
      inserted.add(n);
      times.set(n, t);
      if (inserted.size === 3) {
        wake = t + 1.1;
        alignment = t + 7.1;
      }
      return true;
    },
    align(t = now()) {
      alignment = t;
      this.steles.forEach((s, i) => s.align(t + 0.5 * i));
      this.circle?.align(t + 3.5);
      this.gate?.open(t, openingDuration);
    },
    update() {
      for (const slot of this.locks) slot.key.visible = now() >= slot.at;
    },
    visit(id) {
      this.collect(["key", "cassette", "prism"].indexOf(id) + 1);
      if (id === "oracle") {
        for (let n = 1; n <= 3; n++) this.insert(n, now() + (n - 1) * 1.4);
      }
      this.restore(id);
    },
    restore(id) {
      if (id === "oracle") {
        for (const [n, t] of times) {
          const slot = this.locks[n - 1];
          slot.lock.insert(n, t);
          slot.at = t;
        }
        if (Number.isFinite(wake)) this.tower.awaken(wake);
      }
      if (id === "gate" && Number.isFinite(alignment)) this.align(alignment);
      this.update();
    }
  };
}

// src/worlds/ancient-complex-v2.js
var rooms = {
  machines: { x0: 13, x1: 29, z0: -24, z1: -12, h: 6 },
  archives: { x0: -5, x1: 13, z0: -25, z1: -11, h: 6 },
  atelier: { x0: 29, x1: 43, z0: -24, z1: -12, h: 6 },
  gallery: { x0: 17, x1: 25, z0: -68, z1: -24, h: 6 }
};
var edges = [
  ["machines", "archives", { x: 13, z: -18 }],
  ["machines", "atelier", { x: 29, z: -18 }],
  ["machines", "gallery", { x: 21, z: -24 }],
  ["gallery", "rotunda", { x: 21, z: -68 }]
];
var labs = [
  ["key", -32, -1],
  ["cassette", -44, -1],
  ["prism", -56, -1],
  ["hammer", -38, 1],
  ["wake", -50, 1]
];
for (const [i, [id, z, sign]] of labs.entries()) {
  const x = sign < 0 ? rooms.gallery.x0 : rooms.gallery.x1;
  rooms[id] = { x0: sign < 0 ? x - 10 : x, x1: sign < 0 ? x : x + 12, z0: z - 5, z1: z + 5, h: 6 };
  edges.push(["gallery", id, { x, z, number: i + 1 }]);
}
var pi2 = Math.PI;
var cut = { rule: "wall", height: -1 };
function build({ id, seed, colliders, counts, cutObject: cutObject2 }) {
  const { x0, x1, z0, z1, h } = rooms[id];
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const kit = new InteriorKit();
  const group = new THREE75.Group();
  const surfaces = [];
  const objects = [];
  const exits = edges.filter(([a, b]) => a === id || b === id);
  const wallGlow = labs.some(([lab]) => lab === id) ? "cyan" : "amber";
  const guides = exits.map(([, , p]) => p);
  const tones = { amber: "#ffcb79", cyan: "#83e6eb" };
  for (const [key, color] of Object.entries({ basalt: null, ...tones })) {
    const slab = kit.model(key, glyph_floor_slab_exports, { seed, groove: color ? "amber" : "dark" }, { castShadow: false });
    if (color) slab.getObjectByName("groove").material.uniforms.uRamp.value.fill(rgb(color));
  }
  for (let x = x0 + 1; x < x1; x += 2) {
    for (let z = z0 + 1; z < z1; z += 2) {
      const along = id === "gallery" && Math.abs(x - cx) === 1;
      const branch = guides.some((p) => {
        if (p.x === x0 || p.x === x1)
          return Math.abs(z - p.z) <= 1 && (x - cx) * (p.x - cx) > 0;
        return Math.abs(x - p.x) === 1 && (z - cz) * (p.z - cz) > 0;
      });
      const key = along ? "amber" : branch ? id === "machines" ? "amber" : "cyan" : "basalt";
      kit.place(key, x, z, x < cx === z < cz ? 0 : pi2 / 2, -0.2);
      counts.slabs++;
    }
  }
  function wall(vertical, axis, from, to, angle) {
    const point = (t) => vertical ? [axis, t] : [t, axis];
    const block = (lo, hi, active = null) => {
      const half2 = (hi - lo) / 2;
      if (half2 > 0) colliders.add(...point((lo + hi) / 2), vertical ? 0.3 : half2, vertical ? half2 : 0.3, active);
    };
    function span(lo, hi) {
      block(lo, hi);
      for (let t = lo; t < hi; ) {
        const width = Math.min(2, hi - t);
        kit.model("wall" + width, glyph_wall_exports, { seed, width, height: h, glyphs: "lit", glow: wallGlow }, { cut });
        kit.place("wall" + width, ...point(t + width / 2), angle);
        counts.walls++;
        t += width;
      }
    }
    const row = exits.filter(([, , p]) => (vertical ? p.x : p.z) === axis);
    const at = ([, , p]) => vertical ? p.z : p.x;
    let cursor = from;
    for (const edge of row.sort((a, b) => at(a) - at(b))) {
      const [, dest, { x, z, number }] = edge;
      const iris = dest === "wake";
      const t = at(edge), half2 = iris ? 3 : 2;
      span(cursor, t - half2);
      cursor = t + half2;
      const door = iris ? create76({ seed, height: h, state: "closed", glow: "cyan" }) : create5({ seed, height: h, model: number ? "link" : "double", number: number ?? 1, state: "closed", glyphs: "lit" });
      door.position.set(x, 0, z);
      door.rotation.y = angle;
      cutObject2(door);
      objects.push(door);
      counts.doors++;
      const mechanism = door.userData.door;
      const gap = mechanism.opening.width / 2;
      block(t - half2, t - gap);
      block(t + gap, t + half2);
      block(t - gap, t + gap, () => mechanism.blocking);
      if (iris) surfaces.push({ minX: x - 0.34, maxX: x + 0.34, minZ: z - gap, maxZ: z + gap, top: mechanism.opening.sill });
    }
    span(cursor, to);
  }
  wall(false, z0, x0, x1, 0);
  wall(false, z1, x0, x1, pi2);
  wall(true, x0, z0, z1, pi2 / 2);
  wall(true, x1, z0, z1, -pi2 / 2);
  function put(asset, u, v, box3, params66 = {}, yaw = 0, y = 0, hide = false) {
    const x = cx + u, z = cz + v;
    const key = asset.meta.id + JSON.stringify(params66) + hide;
    const clipping = asset === filament_chandelier_exports ? { rule: "view", height: -1 } : cut;
    const prototype = kit.model(key, asset, { seed: seed + counts.furniture, ...params66 }, hide ? { cut: clipping } : {});
    kit.place(key, x, z, yaw, y);
    counts.furniture++;
    if (box3) {
      const [w, d, offset = 0] = box3;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      colliders.add(
        x + offset * s,
        z + offset * c,
        (Math.abs(c * w) + Math.abs(s * d)) / 2,
        (Math.abs(s * w) + Math.abs(c * d)) / 2
      );
    }
    return prototype;
  }
  const robot = (u, v, yaw, tools = "claw") => put(artisan_automaton_exports, u, v, [1.22, 0.85], { state: "standing", tools }, yaw);
  const ring2 = (radius, v = 0) => put(brass_floor_ring_exports, 0, v, null, { model: "boundary", radius });
  const lamp = (u, v) => {
    put(filament_chandelier_exports, u, v, null, { height: 4, chain: h - 4, state: "lit" }, 0, 0, true);
    counts.lamps++;
  };
  const signs = [-1, 1];
  const exhibit = new THREE75.Group();
  exhibit.position.set(cx, 0, cz);
  objects.push(exhibit);
  let animate2 = () => {
  };
  function sconce(u, v, yaw = 0) {
    put(filament_lamp_exports, u, v, null, { mount: "wall", height: 2.8, state: "lit" }, yaw, 0, true);
    counts.lamps++;
  }
  function bench(u, v, kind) {
    const table = put(workbench_exports, u, v, [2.7, 1], { kind, clutter: "used" }, pi2);
    put(
      articulated_lamp_exports,
      u - 1,
      v + 0.4,
      null,
      { kind: "workshop", mount: "clamp", state: "lit" },
      0,
      table.userData.surface?.y ?? 0.92
    );
  }
  if (id === "machines") {
    ring2(2.5);
    for (const s of signs) {
      put(cooling_tank_exports, s * 6.4, -4.55, [1.5, 1.5]);
      put(coil_furnace_exports, s * 4.1, -4.55, [1.6, 1.6], { state: "full" });
      for (const u of [3, 5, 7])
        put(copper_pipe_exports, s * u, -5.7, null, { piece: u === 5 ? "tee" : "straight", height: 3.2 }, 0, 0, true);
      put(wall_gauge_exports, s * 3.3, -5.58, null, {}, 0, 2.1, true);
      put(wheel_valve_exports, s * 3.3, -5.7, null, { height: 1.35 }, 0, 0, true);
      put(recording_console_exports, s * 4.15, -2.35, [1.6, 0.9]);
      robot(s * 2.35, -1.85, -s * 0.65);
      bench(s * 3.65, 4.2, s < 0 ? "central" : "watchmaker");
      put(tool_rack_exports, s * 3.65, 5.7, [2, 0.35, 0.17], { fill: "some" }, pi2, 0, true);
      robot(s * 3.6, 2.8, 0, "chisel");
      put(equipment_locker_exports, s * 7.7, 3.7, [1.8, 0.4, 0.2], { model: "locker" }, -s * pi2 / 2, 0, true);
      sconce(s * 7.7, -2.6, -s * pi2 / 2);
      lamp(s * 4.5, 0);
    }
    put(oil_drum_exports, -6.35, -2.4, [1.3, 1.3], { pose: "pallet" });
    put(cable_reel_exports, 6.4, -2.35, [0.8, 1.3], { fill: "half" }, 0.25);
    put(complex_cart_exports, -6.1, 3.6, [2, 0.95], { model: "heavy", load: "half" }, pi2 / 2);
    put(cooling_tank_exports, 6.1, 4.3, [1.5, 1.5], { state: "low" });
    put(travel_trunk_exports, 6.05, 2.6, [0.95, 0.6], { size: "large" }, -0.2);
    put(light_table_exports, 0, 4.8, [1.5, 1], { state: "on", tilt: 12 }, pi2);
    put(chalk_board_exports, 0, 5.6, null, { model: "diagram" }, pi2, 1.6, true);
  } else if (id === "archives") {
    for (const s of signs) {
      for (const u of [-7, -4.2, -1.4, 1.4, 4.2, 7])
        put(drawer_archive_exports, u, s * 6.7, [2.75, 0.8, 0.4], { width: 2.75, drawers: "few" }, s > 0 ? pi2 : 0, 0, true);
      put(rolling_ladder_exports, 0, s * 5.9, [0.8, 1, 0.5], { height: 5 }, s > 0 ? pi2 : 0, 0, true);
      for (const u of [-2, 3.6]) {
        const v = s * 2.75;
        put(stone_table_exports, u, v, [2.4, 1], { kind: "reading" }, s > 0 ? 0 : pi2);
        put(data_cassette_exports, u - 0.45, v, null, { pose: "stack", color: "green" }, s * 0.3, 0.85);
        put(articulated_lamp_exports, u + 0.85, v, null, { kind: "reading", mount: "desk", state: "lit" }, -0.6, 0.85);
        if (u < 0) put(arm_magnifier_exports, u - 0.95, v, null, {}, s * 0.5, 0.85);
        else put(crank_recorder_exports, u + 0.2, v, null, { kind: "viewer" }, s > 0 ? 0 : pi2, 0.85);
        for (const dx of [-0.65, 0.65]) put(bronze_stool_exports, u + dx, v + s, [0.45, 0.45]);
        lamp(u, v);
      }
      put(display_case_exports, -5.85, s * 3.65, [1.2, 0.8], { content: s > 0 ? "rolls" : "tablet" }, pi2 / 2);
      put(drawer_archive_exports, 8.7, s * 4, [3, 0.8, 0.4], { height: 2.4, width: 3, drawers: "many" }, -pi2 / 2, 0, true);
      put(complex_cart_exports, 6.35, s * 2.6, [1.1, 0.7], { model: "cassettes", load: "full" }, s * 1.25);
      sconce(8.7, s * 4, -pi2 / 2);
    }
    for (const z of [-4, -2, 0, 2, 4])
      put(drawer_archive_exports, -8.7, z, [2, 0.8, 0.4], { width: 2, drawers: "few" }, pi2 / 2, 0, true);
    put(card_catalogue_exports, -5, 0, [3.4, 3.4], { lamp: "lit", stem: h - 2.8 });
  } else if (id === "atelier") {
    for (const z of [-4, -1.5, 1.5, 4])
      put(parts_shelf_exports, 6.7, z, [2, 0.5, 0.25], { model: "parts" }, -pi2 / 2, 0, true);
    put(chalk_board_exports, -4, -5.6, null, { model: "diagram" }, 0, 1.8, true);
    for (const x of [-4, 0, 4]) put(cable_tray_exports, x, -5.7, null, { height: 3.8, length: 4 }, 0, 0, true);
    put(wall_gauge_exports, -1.5, -5.6, null, {}, 0, 2.3, true);
    put(tool_rack_exports, -6.7, 3.65, [2, 0.35, 0.17], {}, pi2 / 2, 0, true);
    put(hoist_gantry_exports, 2.65, -3.4, [3.6, 1.8], { state: "loop", load: "gear" });
    put(metal_lathe_exports, -4, -4.8, [1.8, 1], { state: "running" });
    put(coil_furnace_exports, -1.5, -4.6, [1.6, 1.6], { state: "full" });
    put(anvil_exports, -1.5, -2.3, [0.9, 0.7], { kind: "stump" }, 0.3);
    put(cable_reel_exports, -5.9, -3.6, [0.8, 1.3], { fill: "half" });
    put(complex_cart_exports, -4, -2.25, [2, 0.95], { model: "heavy", load: "half" });
    put(oil_drum_exports, -5.6, 3.7, [1.3, 1.3], { pose: "pallet" });
    put(light_table_exports, 0, 4.35, [1.5, 1], { state: "on" }, pi2);
    for (const s of signs) {
      bench(s * 2.85, 3.65, s > 0 ? "central" : "watchmaker");
      put(tool_rack_exports, s * 2.85, 5.7, [2, 0.35, 0.17], {}, pi2, 0, true);
      robot(s * 2.85, 2.2, 0);
      lamp(s * 3, 0);
      sconce(s * 3, -5.7);
    }
  } else if (id === "gallery") {
    for (const [lab, z, side] of labs) {
      const v = z - cz, yaw = side * pi2 / 2;
      if (lab === "wake") {
        put(recording_console_exports, -side * 3, v, [1.6, 0.9], { model: "telemetry" }, yaw);
        put(glyph_plaque_exports, -side * 3.7, v, null, { model: "inscription", height: 2 }, yaw, 0, true);
      } else {
        put(wall_panel_exports, -side * 3.6, v, null, { model: lab === "hammer" ? "wood" : "relief" }, yaw, 1.55, true);
        put(stone_bench_exports, -side * 3.05, v, [2.5, 0.9], { model: "gallery" }, yaw);
      }
      for (const s of signs) {
        const z2 = v + s * 2.15;
        sconce(side * 3.7, v + s * (lab === "wake" ? 3.5 : 2.5), -yaw);
        if (lab === "wake") put(insulator_column_exports, -side * 3, z2, [0.5, 0.5]);
        else if (lab === "hammer") put(travel_trunk_exports, -side * 3, z2, [0.95, 0.6], { state: s < 0 ? "ajar" : "closed" }, yaw);
        else if (lab === "cassette") put(complex_cart_exports, -side * 3, z2, [1.1, 0.7], { model: "cassettes", load: "full" }, yaw);
        else put(
          display_case_exports,
          -side * 3,
          z2,
          [1.2, 0.8],
          lab === "prism" ? { model: "specimen", count: 1 } : { content: s < 0 ? "tablet" : "rolls" },
          yaw
        );
      }
      lamp(0, v);
    }
    for (const s of signs) {
      put(cooling_tank_exports, s * 2.9, -19, [1.5, 1.5]);
      put(wall_panel_exports, s * 3.6, 18, null, { model: "wood" }, -s * pi2 / 2, 1.55, true);
      put(display_case_exports, s * 3, 18, [1.2, 0.8], { model: "specimen", count: 1 }, -s * pi2 / 2);
    }
    ring2(2.25, -16);
  } else {
    const west = guides[0].x === x1;
    const back = west ? x0 - cx + 0.3 : x1 - cx - 0.3;
    for (const s of signs) {
      put(wall_panel_exports, s * 3.1, -4.6, null, { model: id === "hammer" ? "wood" : "felt" }, 0, 1.55, true);
      put(chalk_board_exports, s * 2.6, 4.6, null, { model: s < 0 ? "formula" : "diagram" }, pi2, 1.7, true);
      sconce(-back, s * (id === "wake" ? 3.65 : 3), west ? -pi2 / 2 : pi2 / 2);
    }
    const yaw = west ? pi2 / 2 : -pi2 / 2;
    const storage = { key: "standards", cassette: "prints", prism: "standards", hammer: "parts", wake: "parts" };
    for (const z of [-2.7, 2.7])
      put(parts_shelf_exports, back, z, [2, 0.5, 0.25], { model: storage[id] }, yaw, 0, true);
    if (id === "cassette") {
      put(drawer_archive_exports, back, 0, [2, 0.8, 0.4], { width: 2, height: 2.4, drawers: "many" }, yaw, 0, true);
    } else if (id === "hammer" || id === "wake") {
      put(tool_rack_exports, back, 0, [2, 0.35, 0.17], {}, yaw, 0, true);
    } else {
      put(light_table_exports, back - 0.65 * Math.sign(back), 0, [1.5, 1], { state: "on" }, yaw);
      put(chalk_board_exports, back - 0.1 * Math.sign(back), 0, null, { model: "formula" }, yaw, 1.65, true);
    }
    if (id === "hammer") put(brass_floor_ring_exports, 0, 0, null, { model: "sound" });
    else ring2(2);
    lamp(0, 0);
    put(recording_console_exports, -2.55, 3.75, [1.6, 0.9], { model: id === "wake" ? "telemetry" : "record" }, pi2);
    put(operator_chair_exports, -2.55, 2.65, [0.75, 0.75]);
    if (id === "wake") bench(2.8, 3.75, "watchmaker");
    else if (id === "prism") put(light_table_exports, 2.6, 3.65, [1.5, 1], { state: "on", tilt: 12 }, pi2);
    else put(stone_bench_exports, 2.5, 3.8, [2.5, 0.9], { model: "gallery" }, pi2);
    if (id === "key") {
      put(stone_table_exports, 0, -3.85, [1.7, 0.9], { kind: "observation" });
      put(torsion_balance_exports, 0, -3.85, null, {}, 0, 0.91);
      const altar = put(test_altar_exports, 0, 0, [2, 2]);
      put(sensor_crown_exports, 0, 0);
      put(key_disc_exports, 0, 0, null, { model: "study" }, 0, altar.userData.altar.discCenter.y - 0.02);
      const bell = create66({ seed });
      bell.position.set(cx, 1, cz);
      objects.push(bell);
      animate2 = (t) => bell.userData.bell.setLift(0.5 - 0.5 * Math.cos(t * 0.75));
      for (const s of signs) put(sensor_tripod_exports, s * 3, -3, [0.7, 0.7], { pitch: -10 }, -s * 0.8);
    } else if (id === "cassette") {
      put(complex_cart_exports, 2.7, -2.75, [1.1, 0.7], { model: "cassettes", load: "full" }, 0.3);
      put(light_table_exports, -2.65, -3, [1.5, 1], { state: "on" });
      put(lever_desk_exports, 0, 0, [1.6, 1], { model: "reader", cassette: "loaded" });
      const tape = create50({ seed, model: "reader" });
      tape.position.set(cx, 1.005, cz + 0.057);
      tape.rotation.x = 25 * pi2 / 180;
      objects.push(tape);
      const screen = put(projection_screen_exports, 0, -4.45, [3.4, 0.5], {}, 0, 0.9, true);
      screen.userData.screen.setReading(true, 0);
      put(arc_projector_exports, 0, -1.45, [0.9, 0.9], { model: "lantern", pitch: 10 }, pi2);
    } else if (id === "prism") {
      for (const s of signs) put(display_case_exports, s * 2.95, -3.1, [1.2, 0.8], { model: "specimen", count: 1 });
      put(optical_bench_exports, 0, -0.8, [0.55, 5]);
      put(phase_prism_exports, 0, -0.8, null, {}, 0, 1.1);
      const projector = create({ seed, model: "arc", beam: "lens", pitch: -5 });
      projector.position.z = 2.07;
      projector.rotation.y = pi2;
      projector.scale.setScalar(0.85);
      exhibit.add(projector);
      colliders.add(cx, cz + 2.07, 0.41, 0.34);
      addPrismBeams(exhibit);
      put(projection_screen_exports, 0, -4, [3.5, 0.6], { model: "analysis" });
    } else if (id === "hammer") {
      put(glyph_plaque_exports, 0, -4.7, null, { model: "inscription", height: 2.2 }, 0, 0, true);
      put(anvil_exports, -3.6, -2.45, [0.9, 0.7], { kind: "stump" }, 0.3);
      put(strike_arm_exports, 0, -0.78, [2, 2.7]);
      const hammer = create54({ seed, state: "impact" });
      exhibit.add(hammer);
      animate2 = addImpact(exhibit, hammer);
      put(sand_table_exports, 3.55, -1.8, [2.2, 1.6]);
      for (const s of signs) put(sensor_tripod_exports, 2.1 * s, -3.45, [0.7, 0.7], { model: "mic" }, pi2);
    } else {
      put(stone_bench_exports, 0, 0, [2.5, 1], { model: "maintenance" });
      put(artisan_automaton_exports, 0, 0, null, { state: "wake" });
      put(recording_console_exports, 0, -4, [1.6, 0.9], { model: "control" });
      put(wall_gauge_exports, 0, -4.6, null, {}, 0, 1.85, true);
      put(cable_tray_exports, 0, -4.7, null, { length: 4, height: 3.2 }, 0, 0, true);
      put(wake_harness_exports, 0, 0, null, {}, 0, 0.84);
      for (const s of signs) {
        put(cooling_tank_exports, 3 * s, -3.65, [1.5, 1.5]);
        robot(2.7 * s, -1.75, -s * 0.9);
      }
    }
  }
  kit.build();
  group.add(kit.group, ...objects);
  return {
    group,
    h,
    surfaces,
    stats: () => kit.stats(),
    update(player, dt, time) {
      kit.update();
      animate2(time);
    },
    dispose() {
      kit.dispose();
      objects.forEach(disposeObject);
      group.clear();
    }
  };
}
var stops = [[21, -18], [4, -18], [21, -18], [36, -18], [21, -18]];
for (const [, z, sign] of [...labs].sort((a, b) => b[1] - a[1]))
  stops.push([21, z], [21 + sign * 6.5, z], [21, z]);
stops.push([21, -75]);
for (const wing of wings.map(wingPlan).filter((w) => w.ray)) {
  const { x, z } = wing.point(0, wing.d - 2);
  stops.push([x, z], [21, -75]);
}
stops.push([21, -18]);
function illuminate(root) {
  const seen = /* @__PURE__ */ new Set();
  root.traverse(({ material }) => {
    if (!material?.uniforms?.uSteps || "UNLIT" in material.defines || seen.has(material)) return;
    seen.add(material);
    const { uSteps, uShadowLit } = material.uniforms;
    uSteps.value = uSteps.value.map((step) => (step - 0.43) / 0.54);
    uShadowLit.value = 1;
  });
}
var layout = {
  rooms,
  rects: Object.entries(rooms),
  edges,
  build,
  illuminate,
  start: "machines",
  center: new THREE75.Vector3(21, 0, -18),
  spawn: new THREE75.Vector3(21, 0, -16.5),
  route: stops.map(([x, z]) => ({ x, z, reach: 0.18 }))
};
function createComplexV2(options = {}) {
  return createAncientComplex({ ...options, state: "awake", layout });
}

// src/assets/worlds/interiors/ancient-complex-v2.js
var meta101 = {
  id: "worlds/interiors/ancient-complex-v2",
  name: "Le Complexe V2 \xB7 Les Machines",
  nameEn: "The Ancient Complex V2 \xB7 Machine Hall",
  category: "worlds",
  subcategory: "interiors",
  description: "Parmi les automates, choisissez la biblioth\xE8que \xE0 l\u2019ouest, l\u2019atelier \xE0 l\u2019est ou la galerie au nord. Les chemins lumineux desservent cinq laboratoires ouverts sur de larges all\xE9es. L\u2019iris prot\xE8ge la salle de l\u2019\xC9veil. Au-del\xE0 de la rotonde, l\u2019Oracle attend ses trois clefs.",
  tags: ["monde", "complexe", "automates", "machines", "biblioth\xE8que", "iris", "glyphes", "world", "library", "robots", "interior"],
  biomes: ["interior"],
  version: 2,
  added: "2026-12-15",
  units: "1 unit\xE9 = 1 m\xE8tre. Salle des machines de 16 \xD7 12 m, hauteur de 6 m.",
  footprint: { radius: 10.5, height: 6.8 },
  animated: ["door", "glow", "rotation"],
  pedestal: false,
  composite: true,
  experience: "explorer",
  params: { seed: seedParam("Variations des pierres, inscriptions et machines.") },
  variants: []
};
function create101(given = {}) {
  const params66 = resolveParams(meta101.params, given);
  const world = createComplexV2({ ...params66, diorama: true });
  world.group.position.copy(world.center).negate();
  world.group.userData.asset = { id: meta101.id, params: params66, counts: world.counts };
  world.group.userData.world = world;
  return world.group;
}
function dispose(group) {
  group.userData.world?.dispose();
}
export {
  create101 as create,
  dispose,
  meta101 as meta,
  setWind,
  tick
};
