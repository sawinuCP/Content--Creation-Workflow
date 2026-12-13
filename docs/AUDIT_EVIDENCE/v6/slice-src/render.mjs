import { readFile } from "node:fs/promises";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const job = JSON.parse(await readFile(process.argv[2], "utf8"));
console.log(JSON.stringify({ event: "bundle-start", entry: job.entry }));
const serveUrl = await bundle({ entryPoint: job.entry });
const composition = await selectComposition({ serveUrl, id: job.id, inputProps: job.props });
console.log(
  JSON.stringify({
    event: "composition",
    id: composition.id,
    durationInFrames: composition.durationInFrames,
    fps: composition.fps,
    width: composition.width,
    height: composition.height,
  }),
);
await renderMedia({
  composition,
  serveUrl,
  codec: "h264",
  pixelFormat: "yuv420p",
  outputLocation: job.output,
  inputProps: job.props,
  onProgress: ({ renderedFrames, progress }) => {
    if (renderedFrames % 60 === 0) console.log(JSON.stringify({ event: "progress", renderedFrames, progress }));
  },
});
console.log(JSON.stringify({ event: "done", output: job.output, durationInFrames: composition.durationInFrames }));
