/** Local review server with byte ranges, so browser video seeking works. */
import { createReadStream, realpathSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const root = realpathSync(path.resolve(process.argv[2] ?? "out"));
const port = Number(process.argv[3] ?? 8765);
const mime: Record<string, string> = { ".html": "text/html; charset=utf-8", ".mp4": "video/mp4", ".png": "image/png", ".json": "application/json; charset=utf-8" };
createServer((request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") { response.writeHead(405).end(); return; }
  let requested: string;
  try { requested = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname); } catch { response.writeHead(400).end(); return; }
  const candidate = path.resolve(root, `.${requested}`);
  let file: string;
  try { file = realpathSync(candidate); } catch { response.writeHead(404).end(); return; }
  if (!file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
  let stat;
  try { stat = statSync(file); } catch { response.writeHead(404).end(); return; }
  if (!stat.isFile()) { response.writeHead(404).end(); return; }
  const type = mime[path.extname(file).toLowerCase()] ?? "application/octet-stream";
  const range = request.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  if (request.headers.range && !range) { response.writeHead(416, { "Content-Range": `bytes */${stat.size}` }).end(); return; }
  const start = range ? Number(range[1]) : 0;
  const end = range && range[2] ? Math.min(stat.size - 1, Number(range[2])) : stat.size - 1;
  if (start >= stat.size || end < start) { response.writeHead(416, { "Content-Range": `bytes */${stat.size}` }).end(); return; }
  response.writeHead(range ? 206 : 200, { "Content-Type": type, "Content-Length": end - start + 1, "Accept-Ranges": "bytes", ...(range ? { "Content-Range": `bytes ${start}-${end}/${stat.size}` } : {}) });
  if (request.method === "HEAD") { response.end(); return; }
  createReadStream(file, { start, end }).pipe(response);
}).listen(port, "127.0.0.1", () => console.log(`Review server: http://127.0.0.1:${port}/`));
