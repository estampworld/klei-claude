#!/usr/bin/env node
// Klei's desktop extension: a bridge between Claude Desktop, which talks MCP over stdio, and the MCP server the Klei
// app runs on this Mac at http://127.0.0.1:7330/mcp. It reads one JSON-RPC message per line from stdin, POSTs it to
// Klei, and writes Klei's answer to stdout. It keeps no data.
//
// Claude Desktop starts the extension when it opens, often before Klei. So that the extension never fails to start,
// the bridge answers for Klei while it is closed: `initialize` with Klei's capabilities, `tools/list` with the copy of
// Klei's tools in tools.json (`npm run snapshot`), and each tool call with a result that says to open Klei.

import { createInterface } from "node:readline";
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const KLEI_URL = process.env.KLEI_MCP_URL || "http://127.0.0.1:7330/mcp";
const TIMEOUT_MS = 60_000;

/** Protocol versions Klei speaks (MCPDispatcher.protocolVersions), newest first. */
export const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];

/** What to do when Klei is closed, for the person reading Claude's reply. */
export const UNREACHABLE_MESSAGE =
  "Klei isn't reachable. Open Klei and turn on Klei > Settings > AI Clients > Allow AI clients to connect, " +
  "then try again.";

/** Klei's tools as the last snapshot saw them, offered while Klei is closed. */
export function loadSnapshot(path = new URL("./tools.json", import.meta.url)) {
  try {
    const tools = JSON.parse(readFileSync(path, "utf8"));
    return Array.isArray(tools) ? tools : [];
  } catch {
    return [];
  }
}

/** The bridge's own answer to a request Klei couldn't be asked, or a JSON-RPC error when it has none. */
export function answerWithoutKlei(message, { tools = loadSnapshot() } = {}) {
  const { id, method, params } = message;
  const result = (value) => ({ jsonrpc: "2.0", id, result: value });
  switch (method) {
    case "initialize": {
      const asked = params?.protocolVersion;
      return result({
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "klei", title: "Klei", version: "0" },
        instructions:
          "Klei is a 3D modeler. Its tools work on the documents open in the app. " +
          "Klei isn't open yet: a tool call answers with how to open it.",
      });
    }
    case "ping":
      return result({});
    case "tools/list":
      return result({ tools });
    case "tools/call":
      return result({ content: [{ type: "text", text: UNREACHABLE_MESSAGE }], isError: true });
    default:
      return { jsonrpc: "2.0", id, error: { code: -32000, message: UNREACHABLE_MESSAGE } };
  }
}

/** Sends one JSON-RPC message (as its text) to Klei, and returns Klei's answer as text, or null when there is none. */
export async function forward(line, { url = KLEI_URL, fetchImpl = fetch, tools } = {}) {
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    return JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
  }
  const id = message && typeof message === "object" && "id" in message ? message.id : undefined;

  let response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: line,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    // A notification has no answer, even when Klei is closed.
    return id === undefined ? null : JSON.stringify(answerWithoutKlei(message, tools ? { tools } : undefined));
  }

  const text = await response.text();
  if (response.status === 202 || text.trim() === "") return null;
  if (!response.ok) {
    if (id === undefined) return null;
    return JSON.stringify({
      jsonrpc: "2.0",
      id,
      error: { code: -32000, message: `Klei answered ${response.status}: ${text.trim()}` },
    });
  }
  return text.trim();
}

/** Reads stdin line by line and answers each message in order, so replies never overtake one another. */
export function run({ input = process.stdin, output = process.stdout } = {}) {
  const lines = createInterface({ input, crlfDelay: Infinity });
  let queue = Promise.resolve();
  lines.on("line", (line) => {
    if (line.trim() === "") return;
    queue = queue.then(async () => {
      const answer = await forward(line);
      if (answer !== null) output.write(answer + "\n");
    });
  });
  return new Promise((resolve) => lines.on("close", () => queue.then(resolve)));
}

/** Whether this file was started as a program rather than imported by the tests. The install folder has spaces
 * ("Application Support") and may be reached through a symlink, so both sides are resolved and built the same way. */
function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}

if (isMain()) {
  // No process.exit(): it would cut off an answer still being written to a pipe. Node exits once stdin is closed and
  // stdout is flushed.
  run();
}
