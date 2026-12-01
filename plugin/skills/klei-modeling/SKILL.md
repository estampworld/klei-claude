---
name: klei-modeling
description: Work on a 3D model open in the Klei app on this Mac. Use when the user mentions Klei, or asks to inspect, build, select, rename, move, hide, join or delete parts of a 3D model, change its materials or textures, or see what the Viewport shows.
---

Klei's tools act on the documents open in the Klei app. Klei must be open with **Klei > Settings > AI Clients > Allow AI clients to connect** turned on; if a tool answers that Klei isn't reachable, tell the user exactly that and stop.

## Start by looking

1. Call `list_documents` when more than one window might be open. Pass its `document` ID to later calls; without one, tools use the window used last.
2. Call `get_scene` before changing anything. It gives every node's ID, name, parent, transform and materials, the mode, and the selection.
3. Call `get_viewport_image` to see the model when its shape matters, and again after a change to check it.

## Naming things

- Name a `node` or `material` by its ID or its name. A name two of them share is refused with their IDs; use an ID then.
- `nodes` takes a list, and defaults to the selected nodes.
- The default material is named `"default"`.
- Vertices, edges and faces use the numbers `get_mesh` gives. Get them from `get_mesh` before selecting them; don't guess.

## Changing the model

- Tools that act on nodes select them first, as a click would.
- Each change is one Undo step in Klei. The result names it in `undo`, so tell the user that Edit > Undo reverts it.
- A result with `changed: false` did nothing; say so instead of claiming a change.
- Mesh-level selection (`select_elements`, `select_loop`, `select_ring`, `grow_selection` and others) needs Mesh mode: call `set_mode` first.
- Colors are sRGB from 0 to 1. `set_texture` takes a base64 PNG or JPEG of at most 8192 pixels on a side.
- `delete_nodes`, `delete_material` and `delete_texture` remove things. Confirm with the user before deleting anything they didn't name.

## Reporting back

Say what changed in the user's words (the node and material names), not the raw JSON, and offer a Viewport picture when the change is visual.
