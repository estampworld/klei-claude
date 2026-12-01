// Builds klei.mcpb, the Claude Desktop extension: the bridge from plugin/, with manifest.json from the repo root.
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("..", import.meta.url));
const plugin = join(repo, "plugin");
const stage = mkdtempSync(join(tmpdir(), "klei-mcpb-"));
cpSync(join(repo, "manifest.json"), join(stage, "manifest.json"));
cpSync(join(repo, "LICENSE"), join(stage, "LICENSE"));
for (const entry of ["server", "assets", "README.md"]) {
  cpSync(join(plugin, entry), join(stage, entry), { recursive: true });
}
const out = join(repo, "klei.mcpb");
rmSync(out, { force: true });
execFileSync("npx", ["-y", "@anthropic-ai/mcpb@2.1.2", "pack", stage, out], { stdio: "inherit" });
rmSync(stage, { recursive: true, force: true });
