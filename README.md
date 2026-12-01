# Klei 3D for Claude, ChatGPT and Codex

Connects AI apps to [Klei](https://klei.estamp.world), the 3D modeling app for macOS, so they can read and change the models you have open. See [plugin/README.md](plugin/README.md) for what it does, how to install it, and its privacy policy.

## Repository layout

- `plugin/` is the plugin itself, the folder that installs: one folder for Claude (`.claude-plugin/plugin.json`, `.mcp.json`) and for ChatGPT and Codex (`plugin.json`, `mcp.json`), with the bridge in `server/`, Klei's skill in `skills/` and the icon in `assets/`.
- `.agents/plugins/marketplace.json` lists the plugin for ChatGPT and Codex.
- `manifest.json` is the Claude Desktop extension's manifest; `npm run pack:mcpb` builds `klei.mcpb` from it and the bridge in `plugin/`.
- `scripts/` and `test/` are the build and the tests.

## Develop

```bash
npm test
```

```bash
npm run pack
```

```bash
npm run zip:openai
```

`npm run pack` saves Klei's current tools to `plugin/server/tools.json` (it needs Klei open with Klei > Settings > AI Clients > Allow AI clients to connect on) and writes `klei.mcpb`. `npm run zip:openai` writes `klei-3d-openai.zip`, the package OpenAI's plugin portal takes.

## License

MIT. See [LICENSE](LICENSE).
