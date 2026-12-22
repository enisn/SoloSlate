---
name: soloslate-canvas
description: Read, draw or update SoloSlate and Obsidian JSON Canvas diagrams. Use to position text and document nodes, edit connections, map dependencies and repair .canvas files.
---

# SoloSlate Canvas

Run `soloslate canvases --json` to find the intended diagram. Open that .canvas file as JSON. For a large file, filter nodes by id, text or file before reading their neighboring edges. Update the existing file in place. New diagrams normally go in `.soloslate/Canvases/<name>.canvas`.

```json
{
  "nodes": [
    {"id":"plan","type":"file","file":"docs/plan.md","x":0,"y":0,"width":260,"height":150},
    {"id":"review","type":"text","text":"Review dependencies","x":360,"y":0,"width":240,"height":140}
  ],
  "edges": [
    {"id":"plan-review","fromNode":"plan","toNode":"review","fromSide":"right","toSide":"left"}
  ]
}
```

- Use a project-relative file path with its extension for existing documents. Verify the exact path with `soloslate scan`. Avoid copying document text into a node. Text nodes hold original thoughts.
- Keep unique string ids stable. Positions are integer pixels from the top-left, with x increasing right and y down. Negative coordinates are valid. Use positive integer dimensions. Leave room for the node header. For new rows allow 80 to 120 pixels between rectangles.
- Preserve existing layout, node order (stacking), labels, groups, links, colors and unknown fields. Move only requested nodes. Connections use node ids. Remove incident edges when removing a node. Avoid dangling endpoints and repeated connections.
- For node and edge `color`, use a preset string `"1"` through `"6"` (red, orange, yellow, green, cyan, purple) or a six-digit hex string such as `"#2a99aa"`. Omit the key for no color.
- Read the latest revision before patching, especially if the board is open. Write complete valid JSON. Run `soloslate check` and verify the requested nodes and edges in the saved file. Use Fit in SoloSlate for distant nodes. Advanced styling may render differently in Obsidian.

See [JSON Canvas 1.0](https://jsoncanvas.org/spec/1.0/) for optional fields.
