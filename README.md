# SoloSlate

Turn the Markdown files in your project into a local Kanban board. Capture ideas in an inbox and connect plans on a canvas. The original files stay where they are.

[Illustrated tutorial](https://enisn.github.io/SoloSlate/#tutorial) · [Türkçe rehber](https://enisn.github.io/SoloSlate/tr/#tutorial) · [Download sample project](https://enisn.github.io/SoloSlate/trailbook.zip)

## Get started

With **Node.js 22.13+** and npm, run this in your project folder or the unzipped `Trailbook/` sample.

```sh
npx soloslate
```

SoloSlate opens in your browser. If it stays closed, follow the local URL in the terminal. Press **Ctrl+C** there to stop the server.

![Trailbook board with the Offline trail maps card in progress, two labels and a checklist](https://cdn.jsdelivr.net/npm/soloslate@0.10.0/docs/screenshots/board.png)

## Try it with Trailbook

1. Choose **Build from docs**. If **Offline trail maps** is missing, open it in **Documents** and choose **Add to board**. Drag its card to **In progress**. Check off a task in `docs/Plans/Offline.md` in your editor and save. The card updates automatically.
2. Choose **Edit card** and enter `#priority/high #size/m` in **Labels**. Separate labels with spaces or commas. The # is optional. Save and click a label to filter the board.
3. Press **N**, type “Warn before a map expires” and save with **Ctrl+Enter** or **⌘+Enter**. Choose **Plan idea** in the inbox to link it to `docs/Plans/Offline.md`.
4. Choose **Create canvas**. Use **Add file** for **Saved routes** and **Offline trail maps**, then drag from the side of one node to the other to connect them.

Double-click a connection to label it. Click the line to change its color or direction, or drag an endpoint to another node. Drop a new connection on empty space to write a linked Markdown card.

Shift-click nodes or Shift-drag around them to select a set. Move, duplicate, align or group them together. Scroll to zoom around the pointer or read a long card. Drag with the middle mouse button or hold **Space** and drag to pan. Use **Shift+2** to fit the selection and **Ctrl+Z** to undo. Choose **Editing** to lock the canvas while exploring.

![The Trailbook canvas connects routes, offline maps, a field journal and export](https://cdn.jsdelivr.net/npm/soloslate@0.10.0/docs/screenshots/canvas.png)

## Listen to a document

Open a document and choose **Read aloud**. Pick a local voice and speed, then press **Play** to follow the highlighted text. Drag the slider to skip passages or select text and choose **Read from here**. SoloSlate uses voices your browser identifies as local and requires no API key.

## Share a snapshot

Open a board, document or canvas, choose **Export snapshot**, review the content preview and download **HTML**, **PDF** or **PNG**. The recipient can open it offline without SoloSlate. The header shows the capture time, UTC offset and time zone.

```sh
npx soloslate export board project
npx soloslate export doc README.md --format pdf
npx soloslate export board project --label priority/high --no-details -o priorities.png
npx soloslate export canvas .soloslate/Canvases/Trailbook.canvas -o map.html
```

HTML keeps board search, label filters, card details and canvas navigation. PDF and PNG creation uses a local Chrome, Edge or Chromium browser. Set `CHROMIUM_PATH` to its executable if needed. The default includes **all saved cards and details**. You can limit a board to the active label or omit card details. Linked documents appear by title or filename unless you explicitly select them for inclusion. Use `--preview --json` to review the selection and `--include-doc path/to/file.md` for each linked document you want to share.

## Work with an agent

Use **Copy reference** in the inbox, the Notes list or an open note to paste just the project-relative file path into your chat. On a card, it copies the board location, column, title and linked file. **Agent prompt** gives you a longer prompt to copy.

Choose **⋯** on a board card, Inbox item or Notes row to open the reference in Codex, Claude or Antigravity. In an open note, use the arrow beside **Copy reference**. The arrow beside **Copy prompt** opens the full prompt, including your current board or canvas settings. Codex also receives the local project folder path. Review the draft before sending it. If the app is unavailable or your browser blocks the link, use **Copy reference** instead.

Run `npx soloslate skill` to install four optional project skills, or `npx soloslate init --skill` to also create a starter board. In a compatible agent session, try this.

> Use $soloslate to review pending ideas with me. Ask what needs clarifying before editing any plan.

## Files and sharing

SoloSlate keeps its workspace in **`.soloslate/`**. Boards use Markdown, diagrams use JSON Canvas, and each idea is a Markdown file in `.soloslate/Inbox/`. The CLI puts exports in `.soloslate/Exports/` unless you choose a path. Optional skills stay in `.agents/skills/` so agents can find them. Commit what you want to share or ignore `/.soloslate/` locally. Obsidian may hide dot-folders.

**Upgrading from 0.5.x or earlier?** Stop older servers and pause edits. Run `npx soloslate@latest migrate --dry-run` to review moves and link updates. On first launch, answer **y** to migrate, or **n** to exit with the files unchanged and keep using `npx soloslate@0.5.2`. Check your Git ignore rules and run `npx soloslate check` after migrating.

[CLI and file formats](https://github.com/enisn/SoloSlate/blob/main/docs/usage.md) · [More examples and FAQ](https://enisn.github.io/SoloSlate/#faq) · [MIT license](https://opensource.org/license/mit)
