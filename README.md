# SoloSlate

Open a project folder as a local workspace for documents, Kanban boards, quick notes and diagrams. Pin an existing plan to a board, edit it in your editor and watch the card update. The plan stays in its original file.

## Quick start

Run this in the root of a project with **Node.js 22.13+** and npm.

```sh
npx soloslate
```

SoloSlate opens a browser at the printed loopback URL, normally `http://127.0.0.1:4317`. Press **Ctrl+C** in the terminal to stop it. Browsing leaves your project untouched. There is no account, database, telemetry or model API to configure.

![SoloSlate's development board with a roadmap, linked files and tasks in four columns](https://cdn.jsdelivr.net/npm/soloslate@0.1.0/docs/screenshots/board.png)

## Work with the files you have

- **Find a plan.** Press **Ctrl+K** to search titles and paths. SoloSlate discovers Markdown, text, HTML and Canvas files, including plans in `.planning/`, `.ai/`, `.agents/` and `docs/`.
- **Organize a board.** Select **Build from docs** or create an empty board. Pin a file to several boards and drag cards between columns. Removing a card leaves the source intact.
- **Capture an idea.** Press **N**, type a note and press **Ctrl+Enter** or **Cmd+Enter**. The first nonempty line supplies the title. Use **Plan idea** in the inbox to expand the same note or link an existing plan.
- **Map the work.** Create a canvas, add files and text, drag nodes by their headers and connect two nodes with the link button. Pan by dragging the background. Use your vault root as the project directory to open the same diagram in Obsidian.

![A JSON Canvas linking the README, roadmap and agent skill to an inbox review](https://cdn.jsdelivr.net/npm/soloslate@0.1.0/docs/screenshots/canvas.png)

## Work alongside a coding agent

Run the following command in the project to create a starter board and install four project-local skills. To install just the skills, run `npx soloslate skill` or choose **Agent handoff → Install project skills** in the browser.

```sh
npx soloslate init --skill
```

In a new session with a compatible agent, try this prompt.

> Use $soloslate to organize the current roadmap and active plans on a board. Review pending ideas with me and ask about missing constraints. Reuse existing plans where possible. Stop before implementing anything.

Use **Agent prompt** to copy instructions with the current file path. **Copy reference** on a card copies the board path, line number, column, title and optional source path. If a card moves, use the other fields to find it. SoloSlate copies text to your clipboard. You choose where to paste it.

The four skills cover setup and inbox review, document discovery, Kanban and JSON Canvas. They use ordinary project files and can work while the app is closed. When SoloSlate is open, it watches for edits from your editor or agent. The **Polling** indicator means it checks every 2.5 seconds after a native watch error.

## CLI

Use `npx` before any command below or install once with `npm install -g soloslate`. Add `--root /path/to/project` to work in a different directory.

| Command | Effect |
| --- | --- |
| `soloslate --no-open --port 0` | Pick an available local port and print the URL |
| `soloslate scan Plans` | List plan titles and paths without reading bodies into a chat |
| `soloslate init` | Seed a small board from existing documents, preserving an existing project board |
| `soloslate init --skill` | Also install the agent skills inside this project |
| `soloslate skill` | Install the four skills and preserve customized copies |
| `soloslate boards` | Show the location and columns of each board |
| `soloslate note "Investigate offline mode" "Ask which data must be available."` | Add one pending Markdown idea |
| `soloslate canvases --json` | List diagram paths with node and edge counts |
| `soloslate pending --json` | List pending and clarifying notes |
| `soloslate check` | Report scan warnings, invalid files and broken project references |

## What gets written

- `SoloSlate/Boards/<slug>.md` holds one board. A YAML header declares `kanban-plugin: board` and `title`. Each level-two heading starts a column. Each task is a text card or a wiki link with the exact project-relative path and extension. Four spaces indent details. File order is the layout. For example, `- [ ] [[docs/plan.md]]` pins a file to a column.
- `SoloSlate/Canvases/<name>.canvas` holds positions and edges in [JSON Canvas 1.0](https://jsoncanvas.org/spec/1.0/). Existing canvases elsewhere in the selected directory open in place.
- `Inbox/<title>.md` holds a note. SoloSlate also detects existing `inbox/`, `Docs/Inbox/` or `docs/inbox/`. It manages only notes with `soloslate: true`, a title, and a status of pending, clarifying, planned or archived. A plan path is optional. Unmarked notes remain ordinary documents.
- Files matching `.agents/skills/soloslate*/SKILL.md` contain the optional agent guides. SoloSlate preserves existing customized copies.

Commit the files to share a layout. For personal use, add `/SoloSlate/` and selected new inbox files to `.git/info/exclude` or your project's ignore rules. Avoid ignoring an existing shared inbox. SoloSlate still reads its own workspace files and marked ideas even when ignored. Review content before sharing. No Git command runs automatically.

## Interoperability and limits

Use the project root as the vault root for matching links. The **Obsidian** button uses [Obsidian URI](https://obsidian.md/help/uri) and requires a registered local vault. Standard Markdown, simple wiki links, board headings and tasks are portable. Obsidian may hide dot-folders such as `.planning`. SoloSlate indexes eligible files there directly. It leaves vault settings and hidden source paths intact.

This first release focuses on text and file nodes. Custom Obsidian plugins, query blocks, transclusion, advanced canvas styles and per-plugin board settings are outside the supported subset. Edit ordinary documents in your editor. HTML previews are sanitized, and Markdown previews omit remote assets and embedded HTML. The reader handles common project-relative links and unambiguous wiki names. It does not implement heading jumps, full-text indexing or automatic rename tracking.

After an external edit, a stale save is rejected. Copy your draft before closing it, reopen the item and reconcile. The writer checks revisions and uses a same-directory temporary file. There is no cross-process lock or automatic merge. Malformed sources are reported as warnings. Fix the named file in your editor. Keep backups or use Git.

SoloSlate follows your system theme by default. Light and dark overrides are stored in the browser for the current origin. Discovery respects project `.gitignore` rules for ordinary content and skips symlinks, build caches, dependencies, Obsidian settings and files above 2 MiB.

## License

SoloSlate is available under the [MIT license](https://opensource.org/license/mit). The npm package includes `LICENSE` and the notices for bundled code, icons and fonts in `dist/THIRD-PARTY-NOTICES.md`.
