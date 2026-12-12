import { loadAppConfig } from "@content-workflow/local-storage";
import { startLocalServer } from "./http/server.js";

const cfg = await loadAppConfig();
const server = await startLocalServer(cfg.port);
console.log(`content-workflow API on http://127.0.0.1:${server.port} (loopback only)`);
