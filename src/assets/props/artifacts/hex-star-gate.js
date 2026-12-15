import { studyMeta, workshop } from "../../kit/study-workshop.js";
export { disposeObject as dispose, setWind, tick } from "../../../engine/toon-material.js";
export const meta = studyMeta(
  "props/artifacts/hex-star-gate",
  "Porte des Étoiles hexagonale",
  "Hex star gate",
  3.31,
  5.57,
  "Six voussoirs d’albâtre, quarante-huit étoiles et membrane ondulante.",
  { open: "Ouverte", sleep: "Dormante", charge: "Chargement", close: "Fermeture" },
  "state",
  ["glow"],
);
export function create(given = {}) {
  const { p, group, rng, complete, radial, rod, lathe, hoop, gem, brass } = workshop(meta, given);
  const y = (3.2 * Math.sqrt(3)) / 2;
  hoop("ivory", 3.2, 1.04, 1.2, y, 0.19, 255, 6, Math.PI / 2);
  for (const r of [2.23, 3.14]) hoop(brass, r, 0.066, 1.23, y, 0.35, 255, 6, Math.PI / 2);
  radial(6, (a, x, c, i) => {
    rod(brass, [2.16 * c, y + 2.16 * x, 0.608], [3.2 * c, y + 3.2 * x, 0.608], 0.06, 0.25);
    let last;
    for (let j = 0; j < 8; j++) {
      const b = a + Math.PI / 6,
        u = (j - 3.5) * 0.303,
        r = rng.range(2.12, 2.49);
      const point = [r * Math.cos(b) - u * Math.sin(b), y + r * Math.sin(b) + u * Math.cos(b), 0.632];
      if (last) rod(brass, last, point, 0.035, 0.35);
      gem("amber", ...point, 0.09, 0, i);
      last = point;
    }
  });
  lathe(
    "cyan",
    [
      [0, 0],
      [2.16, 0],
      [2.16, 0.025],
      [0, 0.025],
    ],
    [0, y, 0],
    0,
    255,
    6,
    Math.PI / 2,
  );
  let start = p.state === "sleep" ? Infinity : p.state === "open" ? -4 : 0,
    closing = p.state === "close";
  group.userData.open = (t) => {
    start = t;
    closing = false;
  };
  group.userData.close = (t) => {
    start = t;
    closing = true;
  };
  let surface;
  complete(6, (ms, t) => {
    const u = t - start,
      level = closing ? 1 - u / 2 : u / 3;
    surface.visible = level > 0;
    surface.material.uniforms.uLevel.value = Math.max(0, Math.min(1, level));
    surface.material.uniforms.uClosing.value = Number(closing);
    for (let i = 0; i < 6; i++) ms[i].makeTranslation(0, 0, level > i / 6 ? 0 : -0.26);
  });
  surface = group.getObjectByName("cyan");
  const mat = surface.material;
  mat.uniforms.uLevel = { value: 0 };
  mat.uniforms.uClosing = { value: 0 };
  mat.fragmentShader =
    `uniform float uTime, uLevel, uClosing;
` +
    mat.fragmentShader.replace(
      "gl_FragColor = vec4(color,",
      `
vec2 xy=vObjPos.xy-vec2(0.,2.77128);
float radius=length(xy);
if(uClosing>0.5 && radius<2.17*(1.-uLevel)) discard;
if(uClosing<0.5 && xy.y>3.75*uLevel-1.875) discard;
float wave=floor(4.*(.5+.5*cos(16.*radius-4.*uTime)))*.25;
color=mix(vec3(.033,.054,.15),vec3(.09,.43,.51),wave);
if(uLevel<1. && uClosing<.5) color+=vec3(.44);
if(max(abs(xy.y),abs(xy.x)*.866+abs(xy.y)*.5)>1.77) color=vec3(.39,.91,1.);
gl_FragColor = vec4(color,`,
    );
  return group;
}
