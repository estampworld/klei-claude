// Saves Klei's current tool list to plugin/server/tools.json, which the bridge offers while Klei is closed.
// Run with Klei open and Klei > Settings > AI Clients > Allow AI clients to connect on, before `npm run pack`.
import { writeFileSync } from "node:fs";

const url = process.env.KLEI_MCP_URL || "http://127.0.0.1:7330/mcp";
const response = await fetch(url, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
}).catch((error) => {
  console.error(`Klei isn't reachable at ${url}: open it and turn on Allow AI clients to connect.`, error.cause?.code ?? "");
  process.exit(1);
});
const { result } = await response.json();
if (!Array.isArray(result?.tools) || result.tools.length === 0) {
  console.error("Klei answered without tools.");
  process.exit(1);
}
writeFileSync(new URL("../plugin/server/tools.json", import.meta.url), JSON.stringify(result.tools, null, 2) + "\n");
console.log(`Saved ${result.tools.length} tools to plugin/server/tools.json.`);
