// `npm run artifact` : assemble la galerie en une seule page HTML autonome (dist-artifact/atelier-vie-3d.html),
// publiable comme Artifact. Tout est en ligne (styles, code, catalogue) ; seul three.js vient de
// cdn.jsdelivr.net, à version exacte. Le fichier n'a ni <html> ni <body> : l'Artifact les ajoute.
// Les modèles importés (personnages, animations) de public/models/ y sont aussi, en base64.

import { build } from "esbuild";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildCatalog, ROOT, THREE_VERSION, toScriptJson } from "./catalog-lib.mjs";

// --offline ajoute une visite directe du Complexe et embarque aussi Three.js.
const offline = process.argv.includes("--offline");
const THREE_URL = `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.js`;

const bundle = await build({
  entryPoints: [path.join(ROOT, "src/gallery/main.js")],
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: true,
  write: false,
  legalComments: "none",
  plugins: offline ? [] : [
    {
      // `three` est chargé depuis le CDN ; les addons (OrbitControls) sont inclus et pointent vers le même three.
      name: "three-cdn",
      setup(context) {
        context.onResolve({ filter: /^three$/ }, () => ({ path: THREE_URL, external: true }));
      },
    },
  ],
});
const script = bundle.outputFiles[0].text.replaceAll("</script", "<\\/script");

const index = await readFile(path.join(ROOT, "index.html"), "utf8");
const title = index.match(/<title>(.*?)<\/title>/)[1];
const fonts = index.match(/<link\s+rel="stylesheet"\s+href="(https:\/\/fonts\.googleapis\.com[^"]+)"/s)[1];
const markup = index.slice(index.indexOf("<!--app:start-->") + "<!--app:start-->".length, index.indexOf("<!--app:end-->")).trim();
const style =
  (await readFile(path.join(ROOT, "src/gallery/style.css"), "utf8")) + "\n" + (await readFile(path.join(ROOT, "src/explorer/style.css"), "utf8"));
const catalog = await buildCatalog({ withSources: true });

// Modèles importés (personnages, animations) : embarqués en base64, un bloc <script> par fichier, lus par
// src/assets/kit/model.js. Aucun fichier à servir à côté de la page.
const modelFiles = (await readdir(path.join(ROOT, "public/models"), { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => path.relative(path.join(ROOT, "public/models"), path.join(entry.parentPath, entry.name)).replaceAll(path.sep, "/"))
  .sort();
let modelBytes = 0;
const models = (
  await Promise.all(
    modelFiles.map(async (file) => {
      const data = await readFile(path.join(ROOT, "public/models", file));
      modelBytes += data.length;
      return `<script type="text/plain" data-pv3d-model="${file}">${data.toString("base64")}</script>`;
    }),
  )
).join("\n");

const head = offline ? '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' : "";
const html = `${head}<title>${title}</title>
<meta name="claude:viewport-fit-sides" content="cover">
${offline ? "" : `<link rel="stylesheet" href="${fonts}">` }
<style>
${style}
</style>
${markup}
<script type="application/json" id="pv3d-catalog">${toScriptJson(catalog)}</script>
${models}
<script type="module">
${script}
</script>
`;

const outDir = path.join(ROOT, "dist-artifact");
await mkdir(outDir, { recursive: true });
const outFile = path.join(outDir, offline ? "atelier-hors-ligne.html" : "atelier-vie-3d.html");
await writeFile(outFile, html);
console.log(`artifact : ${path.relative(ROOT, outFile)} — ${(Buffer.byteLength(html) / 1024).toFixed(0)} Ko, ${catalog.assets.length} asset(s), ${modelFiles.length} modèles embarqués (${(modelBytes / 1024).toFixed(0)} Ko), three@${THREE_VERSION} ${offline ? "embarqué" : "depuis jsDelivr"}`);


if (offline) {
  const visit = await build({
    stdin: {
      resolveDir: ROOT,
      contents: `
        import { Explorer } from "./src/explorer/explorer.js";
        const explorer = new Explorer(document.querySelector("#explorer"), {
          world: "worlds/interiors/ancient-complex",
          settings: { size: "gate", state: "awake" },
          remember: false
        });
        explorer.setImmersive(true);
        explorer.setView({ x: 21, z: -103, azimuth: 18, elevation: 31, zoom: 0.85 });
        window.explorer = explorer;
      `,
    },
    bundle: true, format: "esm", target: "es2022", minify: true, write: false,
  });
  const code = visit.outputFiles[0].text.replaceAll("</script", "<\\/script");
  const visitFile = path.join(outDir, "visite-complexe.html");
  await writeFile(visitFile, `${head}<title>Le Complexe</title>
<style>${style}body{margin:0}#explorer{position:fixed;inset:0}</style>
<div id="explorer"></div>${models}<script type="module">${code}</script>`);
  console.log(`Visite hors ligne dans ${path.relative(ROOT, visitFile)}`);
}
