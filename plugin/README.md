# Klei 3D for Claude

![Klei](assets/icon.png)

Let Claude read and change the 3D models you have open in [Klei](https://klei.estamp.world), the 3D modeling app for macOS. Ask Claude what's in your scene, add and arrange shapes, select vertices, edges and faces, or edit materials and textures. Each change Claude makes is one Undo step in Klei, so Edit > Undo reverts it.

## Install

First, in Klei, choose **Klei > Settings…** and turn on **Allow AI clients to connect** in the **AI Clients** section. Klei must be open with that switch on whenever Claude uses it.

- **Claude Code and Cowork:** add the **Klei 3D** plugin from the plugin directory. It brings Klei's tools and a skill that tells Claude how to use them.
- **ChatGPT desktop app and Codex:** add this repository as a plugin marketplace, then install **Klei 3D** from the **Estamp** marketplace in the Plugins Directory. In Codex, run `codex plugin marketplace add estampworld/klei-claude`. Needs Node.js 18 or later on your Mac.
- **Claude Desktop chats:** download `klei.mcpb` from the [latest release](https://github.com/estampworld/klei-claude/releases/latest) and double-click it, or drag it into the Claude Desktop window, then select **Install**.

If Claude says Klei isn't reachable, open Klei, check the switch, and try again.

## What Claude can do

Klei's own tools: list the open documents; read their nodes, meshes, materials and textures; draw the Viewport from any angle; add shapes; rename, move, hide, duplicate, delete and join nodes; set transforms; select vertices, edges and faces; and add, change, assign and delete materials and textures.

## How it works

`server/index.mjs` is a small bridge with no dependencies. Claude, ChatGPT or Codex starts it with Node.js and sends it MCP messages over stdio; the bridge posts each one to Klei's server on your Mac at `http://127.0.0.1:7330/mcp` and passes back Klei's answer. The tools come from Klei, so a newer Klei brings new tools without a new plugin.

Claude often starts before Klei. While Klei is closed, the bridge answers for it so the connection still starts: it lists Klei's tools from `server/tools.json`, a copy of Klei's tool list, and answers each tool call with a message that says to open Klei. Once Klei is open, every message goes to Klei.

The plugin runs nothing else: no hooks, no package downloads, no other network connections.

## Develop

```bash
npm test
```

```bash
npm run pack
```

`npm run pack` saves Klei's current tools to `server/tools.json` (it needs Klei open with the switch on) and writes `klei.mcpb` for Claude Desktop. `npm run zip:openai` writes `klei-3d-openai.zip`, the package OpenAI's plugin portal takes. `KLEI_MCP_URL` points the bridge at another address, for testing.

## Privacy Policy

- **Data collection:** the plugin collects nothing. It passes messages between Claude (or ChatGPT or Codex) and Klei, on your Mac.
- **Usage and storage:** it keeps nothing: no files, logs, settings or analytics. What Klei sends back (your model's data and pictures) goes to the AI app that asked for it, under that app's privacy policy (Anthropic's for Claude, OpenAI's for ChatGPT and Codex).
- **Third-party sharing:** the plugin connects only to `127.0.0.1`, Klei on your own Mac, and to no other server.
- **Data retention:** none. The plugin holds a message only while passing it on.
- **Contact:** open an issue at https://github.com/estampworld/klei-claude/issues.

## License

MIT. See [LICENSE](LICENSE).
