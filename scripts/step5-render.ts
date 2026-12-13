/**
 * Step 5 still renderer (DEV-ONLY). Local Chromium stills are not Docker
 * evidence; Step 7 records the Docker path separately.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { FIXTURE_SCENES } from "../packages/composition-templates/src/kit/fixture.js";

async function main(): Promise<void> {
  const root = process.cwd();
  const outDir = path.join(root, "out/stills");
  const entryPoint = path.join(root, "packages/composition-templates/remotion/entry.tsx");
  const localFrames = [5, 45, 90];
  const sceneFrames = 120;

  await mkdir(outDir, { recursive: true });
  console.log(`bundling ${entryPoint}`);
  const serveUrl = await bundle({
    entryPoint,
    webpackOverride: (config) => ({
      ...config,
      resolve: {
        ...config.resolve,
        extensionAlias: { ".js": [".ts", ".tsx", ".js"] },
      },
    }),
  });
  const composition = await selectComposition({ serveUrl, id: "KitFixture" });
  console.log(`composition ${composition.id} ${composition.width}x${composition.height}@${composition.fps} frames=${composition.durationInFrames}`);

  const manifest: Array<{ scene: string; kind: string; localFrame: number; globalFrame: number; file: string }> = [];
  for (const [index, scene] of FIXTURE_SCENES.entries()) {
    for (const localFrame of localFrames) {
      const globalFrame = index * sceneFrames + localFrame;
      const file = path.join(outDir, `${scene.id}-f${localFrame}.png`);
      await renderStill({ composition, serveUrl, output: file, frame: globalFrame, imageFormat: "png" });
      manifest.push({ scene: scene.id, kind: scene.kind, localFrame, globalFrame, file: path.relative(root, file) });
      console.log(`rendered ${path.relative(root, file)} (global frame ${globalFrame})`);
    }
  }

  const repeat = path.join(outDir, "determinism-repeat.png");
  await renderStill({ composition, serveUrl, output: repeat, frame: localFrames[0], imageFormat: "png" });
  manifest.push({ scene: FIXTURE_SCENES[0].id, kind: FIXTURE_SCENES[0].kind, localFrame: localFrames[0], globalFrame: localFrames[0], file: path.relative(root, repeat) });

  const debugComposition = await selectComposition({ serveUrl, id: "KitFixtureDebug" });
  const debug = path.join(outDir, "debug-label.png");
  await renderStill({
    composition: debugComposition,
    serveUrl,
    output: debug,
    frame: localFrames[0],
    imageFormat: "png",
  });
  manifest.push({ scene: `${FIXTURE_SCENES[0].id}-debug`, kind: FIXTURE_SCENES[0].kind, localFrame: localFrames[0], globalFrame: localFrames[0], file: path.relative(root, debug) });

  await writeFile(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
  console.log(`RESULT: rendered ${manifest.length} stills into out/stills`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
