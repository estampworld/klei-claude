import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { forward, loadSnapshot } from "../plugin/server/index.mjs";

/** Closes a test server and the connections fetch keeps open to it. */
function stop(server) {
  server.closeAllConnections();
  server.close();
}

/** A stand-in for Klei's server: answers requests with their id, and notifications with 202. */
function fakeKlei() {
  const seen = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      seen.push({ headers: req.headers, body });
      const message = JSON.parse(body);
      if (!("id" in message)) {
        res.writeHead(202).end();
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: message.id, result: { method: message.method } }));
    });
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve({ server, seen, url: `http://127.0.0.1:${server.address().port}/mcp` }))
  );
}

test("a request gets Klei's answer, sent as JSON to this Mac", async (t) => {
  const klei = await fakeKlei();
  t.after(() => stop(klei.server));
  const answer = await forward('{"jsonrpc":"2.0","id":1,"method":"tools/list"}', { url: klei.url });
  assert.deepEqual(JSON.parse(answer), { jsonrpc: "2.0", id: 1, result: { method: "tools/list" } });
  assert.equal(klei.seen[0].headers["content-type"], "application/json");
  assert.match(klei.seen[0].headers.host, /^127\.0\.0\.1:/);
  assert.equal(klei.seen[0].headers.origin, undefined);
});

test("a notification has no answer", async (t) => {
  const klei = await fakeKlei();
  t.after(() => stop(klei.server));
  const answer = await forward('{"jsonrpc":"2.0","method":"notifications/initialized"}', { url: klei.url });
  assert.equal(answer, null);
});

const CLOSED = "http://127.0.0.1:9/mcp";
const SNAPSHOT = [{ name: "list_documents", inputSchema: { type: "object" } }];

test("when Klei is closed, initialize still succeeds, so the extension starts", async () => {
  const answer = JSON.parse(
    await forward('{"jsonrpc":"2.0","id":0,"method":"initialize","params":{"protocolVersion":"2025-06-18"}}', { url: CLOSED })
  );
  assert.equal(answer.id, 0);
  assert.equal(answer.error, undefined);
  assert.equal(answer.result.protocolVersion, "2025-06-18");
  assert.equal(answer.result.serverInfo.name, "klei");
  assert.ok(answer.result.capabilities.tools);
});

test("when Klei is closed, a protocol version it doesn't speak gets its newest", async () => {
  const answer = JSON.parse(
    await forward('{"jsonrpc":"2.0","id":0,"method":"initialize","params":{"protocolVersion":"1999-01-01"}}', { url: CLOSED })
  );
  assert.equal(answer.result.protocolVersion, "2025-11-25");
});

test("when Klei is closed, tools/list offers the snapshot of its tools", async () => {
  const answer = JSON.parse(await forward('{"jsonrpc":"2.0","id":1,"method":"tools/list"}', { url: CLOSED, tools: SNAPSHOT }));
  assert.deepEqual(answer.result.tools, SNAPSHOT);
});

test("when Klei is closed, a tool call is a result that says how to turn it on", async () => {
  const answer = JSON.parse(
    await forward('{"jsonrpc":"2.0","id":"a","method":"tools/call","params":{"name":"list_documents"}}', { url: CLOSED })
  );
  assert.equal(answer.id, "a");
  assert.equal(answer.result.isError, true);
  assert.match(answer.result.content[0].text, /Allow AI clients to connect/);
});

test("when Klei is closed, ping still answers", async () => {
  assert.deepEqual(JSON.parse(await forward('{"jsonrpc":"2.0","id":3,"method":"ping"}', { url: CLOSED })).result, {});
});

test("the bundled snapshot is a list of named tools", () => {
  const tools = loadSnapshot();
  assert.ok(Array.isArray(tools));
  for (const tool of tools) assert.equal(typeof tool.name, "string");
});

test("when Klei is closed, a notification is dropped quietly", async () => {
  assert.equal(await forward('{"jsonrpc":"2.0","method":"notifications/initialized"}', { url: CLOSED }), null);
});

test("a line that isn't JSON is a parse error", async () => {
  assert.equal(JSON.parse(await forward("not json")).error.code, -32700);
});

test("Klei refusing a request is an error with its reason", async (t) => {
  const server = createServer((req, res) => res.writeHead(403).end("Only clients on this Mac may connect."));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => stop(server));
  const answer = JSON.parse(
    await forward('{"jsonrpc":"2.0","id":2,"method":"ping"}', { url: `http://127.0.0.1:${server.address().port}/mcp` })
  );
  assert.match(answer.error.message, /403: Only clients on this Mac/);
});

test("run as a program from a folder with spaces, it answers each line in order", async (t) => {
  const klei = await fakeKlei();
  t.after(() => stop(klei.server));
  const folder = join(mkdtempSync(join(tmpdir(), "klei-")), "Application Support");
  mkdirSync(folder);
  const script = join(folder, "index.mjs");
  writeFileSync(join(folder, "package.json"), '{"type":"module"}');
  copyFileSync(fileURLToPath(new URL("../plugin/server/index.mjs", import.meta.url)), script);
  const child = spawn(process.execPath, [script], { env: { ...process.env, KLEI_MCP_URL: klei.url } });
  let out = "";
  let err = "";
  child.stdout.on("data", (chunk) => (out += chunk));
  child.stderr.on("data", (chunk) => (err += chunk));
  child.stdin.write('{"jsonrpc":"2.0","id":1,"method":"initialize"}\n');
  child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  child.stdin.end('{"jsonrpc":"2.0","id":2,"method":"tools/list"}\n');
  await new Promise((resolve) => child.on("close", resolve));
  assert.notEqual(out.trim(), "", `the bridge wrote nothing; stderr: ${err}`);
  const ids = out.trim().split("\n").map((line) => JSON.parse(line).id);
  assert.deepEqual(ids, [1, 2]);
});

test("run as a program with Klei closed, a large tools/list arrives whole", async () => {
  const script = fileURLToPath(new URL("../plugin/server/index.mjs", import.meta.url));
  const child = spawn(process.execPath, [script], { env: { ...process.env, KLEI_MCP_URL: CLOSED } });
  let out = "";
  child.stdout.on("data", (chunk) => (out += chunk));
  child.stdin.end('{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n');
  await new Promise((resolve) => child.on("close", resolve));
  assert.deepEqual(JSON.parse(out).result.tools, loadSnapshot());
});
