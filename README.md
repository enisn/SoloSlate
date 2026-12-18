# SoloSlate

Explore a repository's plans, arrange files on Markdown boards, sketch connections on an Obsidian canvas and leave ideas for your next coding session. Everything lives in the selected project. The local app has no account, analytics, database or model integration.

## Start from a checkout

Use Node.js 22.13+ and npm. Run these once from the private checkout. The prepare script builds the UI.

```sh
gh repo clone enisn/SoloSlate
cd SoloSlate
npm ci
node bin/cli.js
```

To expose the executable on Linux or macOS without installing an npm package globally, create a link in a directory on your PATH.

```sh
mkdir -p "$HOME/.local/bin"
ln -s "$PWD/bin/cli.js" "$HOME/.local/bin/soloslate"
```

In any other project, run `soloslate`. Or call `node /path/to/SoloSlate/bin/cli.js --root /path/to/project`. The server opens a browser at the printed loopback URL, normally `http://127.0.0.1:4317`. Use Ctrl+C to stop. There are no writes on startup.

| Command | Effect |
| --- | --- |
| `soloslate --no-open --port 0` | Pick an available local port and print the URL |
| `soloslate scan Plans` | List plan titles and paths without reading bodies into a chat |
| `soloslate init` | Seed a small board from existing documents, preserving an existing project board |
| `soloslate init --skill` | Also install the [agent skills](.agents/skills/soloslate/SKILL.md) inside this project |
| `soloslate skill` | Install the four skills and preserve customized copies |
| `soloslate boards` | Show the location and columns of each board |
| `soloslate note "Investigate offline mode" "Ask which data must be available."` | Add one pending Markdown idea |
| `soloslate canvases --json` | List diagram paths with node and edge counts |
| `soloslate pending --json` | List pending and clarifying notes |
| `soloslate check` | Report scan warnings, invalid files and broken project references |

## First session

1. Start in **Documents**. Use Ctrl+K or / to filter titles and paths. **Roadmaps** and **History** collect matching files. SoloSlate recognizes conventional sources including `.ai/`, `.agents/`, `.planning/`, `docs/superpowers/`, plans, specs, skills and README files. It respects Git ignore rules for ordinary content and skips symlinks, build caches, dependencies, Obsidian settings and files above 2 MiB.
2. Select **Build from docs** to seed a board, or use the plus beside **Boards** for a blank board. Rename or reorder columns in **Board settings**. Use a document's plus button or **Link document** to pin the original. Drag cards or edit their column and position. You can open a file on any number of boards. Removing a card leaves the source untouched.
3. Press **N**, write a thought and press **Ctrl+Enter** or **Cmd+Enter**. Enter inserts a newline. The first nonempty line supplies a short title that you can edit later. In **Inbox**, choose **Plan idea** to turn that same file into a plan. Choose a document from the selector instead to reference an existing plan. The pending queue remains available to agents even while the app is closed.
4. Create a **Canvas**. Add text or a file, drag its header to reposition it, then use the link icon on two nodes to connect them. Drag the background to pan. Use the controls to zoom or fit. Edit coordinates and sizes numerically with the pencil. The × on an edge removes the connection.
5. Open **Agent handoff** to install the four project skills. In a new session with a compatible agent, try the prompt below. The app watches file edits from the session. You run the agent separately.

> Use $soloslate to organize the current roadmap and active plans on a board. Review pending ideas with me and ask about missing constraints. Reuse existing plans where possible. Stop before implementing anything.

## Agent prompts and live changes

**Agent handoff** offers prompts for setup, inbox review, document discovery, creating a board or diagram and opening a side preview. The same option is available when creating boards and canvases. Enter a name or replace `[topic]` after pasting. Use **Agent prompt** on an existing board, canvas, document or idea for a prompt with its exact project-relative path. **Copy reference** on cards copies a current board line, column and title, plus the optional source path. If a card moves, use the other fields to locate it. Only text is copied. No agent is invoked.

The project ships [setup and inbox](.agents/skills/soloslate/SKILL.md), [documents](.agents/skills/soloslate-docs/SKILL.md), [Kanban](.agents/skills/soloslate-kanban/SKILL.md) and [Canvas](.agents/skills/soloslate-canvas/SKILL.md) skills. In a new agent session you can request a side-by-side preview. Availability depends on the agent's browser tools.

Disk changes trigger a scoped rescan and a server-sent event. If native watching reports an error, **Polling** means the server is checking every 2.5 seconds. The theme defaults to **System**, follows OS changes and remembers an explicit **Light** or **Dark** selection in browser storage for this origin.

## What gets written

- `SoloSlate/Boards/<slug>.md` holds one board. A YAML header declares `kanban-plugin: board` and `title`. Each level-two heading starts a column. Each task is a text card or a wiki link with the exact project-relative path and extension. Four spaces indent details. File order is the layout. See [the project board](SoloSlate/Boards/project.md).
- `SoloSlate/Canvases/<name>.canvas` holds positions and edges in [JSON Canvas 1.0](https://jsoncanvas.org/spec/1.0/). Existing canvases elsewhere in the selected directory open in place.
- `Inbox/<title>.md` holds a note. SoloSlate also detects existing `inbox/`, `Docs/Inbox/` or `docs/inbox/`. It manages only notes with `soloslate: true`, a title, and a status of pending, clarifying, planned or archived. A plan path is optional. Unmarked notes remain ordinary documents.
- `.agents/skills/soloslate*/SKILL.md` files ship in this repo. Other projects receive them only on explicit installation.

Commit the files to share a layout. For personal use, add `/SoloSlate/` and selected new inbox files to `.git/info/exclude` or your project's ignore rules. Avoid ignoring an existing shared inbox. SoloSlate still reads its own workspace files and marked ideas even when ignored. Review content before sharing. No Git command runs automatically.

## Interoperability and limits

Use the project root as the vault root for matching links. The **Obsidian** button uses [Obsidian URI](https://obsidian.md/help/uri) and requires a registered local vault. Standard Markdown, simple wiki links, board headings and tasks are portable. Obsidian may hide dot-folders such as `.planning`. SoloSlate indexes eligible files there directly. It leaves vault settings and hidden source paths intact.

This first release focuses on text and file nodes. Custom Obsidian plugins, query blocks, transclusion, advanced canvas styles and per-plugin board settings are outside the supported subset. Edit ordinary documents in your editor. HTML previews are sanitized, and Markdown previews omit remote assets and embedded HTML. The reader handles common project-relative links and unambiguous wiki names. It does not implement heading jumps, full-text indexing or automatic rename tracking.

After an external edit, a stale save is rejected. Copy your draft before closing it, reopen the item and reconcile. The writer checks revisions and uses a same-directory temporary file. There is no cross-process lock or automatic merge. Malformed sources are reported as warnings. Fix the named file in your editor. Keep backups or use Git.

## Development

Run `npm test` for isolated filesystem and HTTP tests. Run `npm run build` after UI changes. Point `CHROMIUM_PATH` to a Chromium executable and run `npm run test:ui` for a disposable end-to-end workspace. Set `SCREENSHOTS` to a scratch directory for review images.

See the [roadmap](ROADMAP.md) for later work.
