# SoloSlate

Turn the Markdown files in your project into a local Kanban board. Capture ideas in an inbox and connect plans on a canvas. The original files stay where they are.

[Illustrated tutorial](https://enisn.github.io/SoloSlate/#tutorial) · [Türkçe rehber](https://enisn.github.io/SoloSlate/tr/#tutorial) · [Download sample project](https://enisn.github.io/SoloSlate/trailbook.zip)

## Get started

With **Node.js 22.13+** and npm, run this in your project folder or the unzipped `Trailbook/` sample.

```sh
npx soloslate
```

SoloSlate opens in your browser. If it stays closed, follow the local URL in the terminal. Press **Ctrl+C** there to stop the server.

![Trailbook board with the Offline trail maps card in progress, two labels and a checklist](https://cdn.jsdelivr.net/npm/soloslate@0.5.2/docs/screenshots/board.png)

## Try it with Trailbook

1. Choose **Build from docs**. If **Offline trail maps** is missing, open it in **Documents** and choose **Add to board**. Drag its card to **In progress**. Check off a task in `docs/Plans/Offline.md` in your editor and save. The card updates automatically.
2. Choose **Edit card** and enter `#priority/high #size/m` in **Labels**. Separate labels with spaces or commas. The # is optional. Save and click a label to filter the board.
3. Press **N**, type “Warn before a map expires” and save with **Ctrl+Enter** or **⌘+Enter**. Choose **Plan idea** in the inbox to link it to `docs/Plans/Offline.md`.
4. Choose **Create canvas**. Use **Add file** for **Saved routes** and **Offline trail maps**, then click the link icon on each node to connect them.

![The Trailbook canvas connects routes, offline maps, a field journal and export](https://cdn.jsdelivr.net/npm/soloslate@0.5.2/docs/screenshots/canvas.png)

## Share a snapshot

Open a board, document or canvas, choose **Export snapshot**, review the content preview and download **HTML**, **PDF** or **PNG**. The recipient can open it offline without SoloSlate. The header shows the capture time, UTC offset and time zone.

```sh
npx soloslate export board project
npx soloslate export doc README.md --format pdf
npx soloslate export board project --label priority/high --no-details -o priorities.png
npx soloslate export canvas SoloSlate/Canvases/Trailbook.canvas -o map.html
```

HTML keeps board search, label filters, card details and canvas navigation. PDF and PNG creation uses a local Chrome, Edge or Chromium browser. Set `CHROMIUM_PATH` to its executable if needed. The default includes **all saved cards and details**. You can limit a board to the active label or omit card details. Linked documents appear by title or filename unless you explicitly select them for inclusion. Use `--preview --json` to review the selection and `--include-doc path/to/file.md` for each linked document you want to share.

## Work with an agent

Use **Copy reference** in the inbox, the Notes list or an open note to paste just the project-relative file path into your chat. On a card, it copies the board location, column, title and linked file. **Agent prompt** gives you a longer prompt to copy.

Choose **⋯** on a board card, Inbox item or Notes row to open the reference in Codex, Claude or Antigravity. In an open note, use the arrow beside **Copy reference**. The arrow beside **Copy prompt** opens the full prompt, including your current board or canvas settings. Codex also receives the local project folder path. Review the draft before sending it. If the app is unavailable or your browser blocks the link, use **Copy reference** instead.

Run `npx soloslate skill` to install four optional project skills, or `npx soloslate init --skill` to also create a starter board. In a compatible agent session, try this.

> Use $soloslate to review pending ideas with me. Ask what needs clarifying before editing any plan.

## Files and sharing

Boards live in `SoloSlate/Boards/` as Markdown, diagrams in `SoloSlate/Canvases/` as JSON Canvas, and ideas in `Inbox/` or an existing supported inbox. Commit the files you want to share. For Obsidian, use the project root as your vault. Run `npx soloslate check` to find broken references.

[CLI and file formats](https://github.com/enisn/SoloSlate/blob/main/docs/usage.md) · [More examples and FAQ](https://enisn.github.io/SoloSlate/#faq) · [MIT license](https://opensource.org/license/mit)
