/**
 * Step 5 still renderer (DEV-ONLY). Local Chromium stills are not Docker
 * evidence; Step 7 records the Docker path separately.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { loadEpisodeFixtures } from "../packages/composition-templates/src/kit/episodeLoad.js";

async function main(): Promise<void> {
  const root = process.cwd();
  const outDir = path.join(root, "out/stills");
  const entryPoint = path.join(root, "packages/composition-templates/remotion/entry.tsx");
  const { script, storyboard, timing } = loadEpisodeFixtures(root);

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
  const composition = await selectComposition({ serveUrl, id: "Episode" });
  console.log(`composition ${composition.id} ${composition.width}x${composition.height}@${composition.fps} frames=${composition.durationInFrames}`);

  // Reconstruct scene boundaries from the same timing data the composition uses.
  const specModule = await import("../packages/composition-templates/src/kit/episode.js");
  const paperOffice = JSON.parse(
    await (await import("node:fs/promises")).readFile(path.join(root, "config/themes/paper-office.json"), "utf8"),
  );
  const episode = specModule.buildEpisodeSpec(script, storyboard, timing, paperOffice);

  const manifest: Array<{ scene: string; layout: string; localFrame: number; globalFrame: number; file: string }> = [];
  for (const scene of episode.scenes) {
    const span = scene.endFrame - scene.startFrame;
    for (const fraction of [0.1, 0.5, 0.9]) {
      const localFrame = Math.min(span - 1, Math.round(span * fraction));
      const globalFrame = scene.startFrame + localFrame;
      const file = path.join(outDir, `${scene.id}-f${localFrame}.png`);
      await renderStill({ composition, serveUrl, output: file, frame: globalFrame, imageFormat: "png" });
      manifest.push({ scene: scene.id, layout: scene.layout, localFrame, globalFrame, file: path.relative(root, file) });
      console.log(`rendered ${path.relative(root, file)} (global frame ${globalFrame})`);
    }
  }

  const debugComposition = await selectComposition({ serveUrl, id: "EpisodeDebug" });
  const debug = path.join(outDir, "debug-label.png");
  await renderStill({ composition: debugComposition, serveUrl, output: debug, frame: 10, imageFormat: "png" });
  manifest.push({ scene: "s1-hook-debug", layout: "hook-number", localFrame: 10, globalFrame: 10, file: path.relative(root, debug) });

  const sheetComposition = await selectComposition({ serveUrl, id: "CharacterSheet" });
  const sheet = path.join(root, "out/character-sheet.png");
  await renderStill({ composition: sheetComposition, serveUrl, output: sheet, frame: 0, imageFormat: "png" });
  console.log(`rendered ${path.relative(root, sheet)}`);

  await writeFile(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
  console.log(`RESULT: rendered ${manifest.length} stills into out/stills plus out/character-sheet.png`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
