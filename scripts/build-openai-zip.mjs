// Builds klei-3d-openai.zip, the package OpenAI's plugin portal takes: the committed plugin files, with the icon
// added to plugin.json here. The icon isn't named in the committed plugin.json because Claude's directory refuses
// a manifest that names an image file.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("..", import.meta.url));
const root = join(repo, "plugin");
const stage = mkdtempSync(join(tmpdir(), "klei-openai-"));
for (const entry of ["mcp.json", "skills", "server", "assets", "README.md", "LICENSE"]) {
  cpSync(join(root, entry), join(stage, entry), { recursive: true });
}
const manifest = JSON.parse(readFileSync(join(root, "plugin.json"), "utf8"));
Object.assign(manifest.extensions["com.openai"].interface, {
  composerIcon: "./assets/icon.png",
  logo: "./assets/icon.png",
});
writeFileSync(join(stage, "plugin.json"), JSON.stringify(manifest, null, 2) + "\n");

const zip = join(repo, "klei-3d-openai.zip");
rmSync(zip, { force: true });
execFileSync("zip", ["-qrX", zip, ".", "-x", ".DS_Store", "*/.DS_Store"], { cwd: stage });
rmSync(stage, { recursive: true, force: true });
console.log(`Wrote ${zip}`);
