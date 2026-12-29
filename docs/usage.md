# Using SoloSlate

Start in a folder with Node.js 22.13+ and npm. Run `npx soloslate`, follow the local URL if needed and press Ctrl+C to stop it. SoloSlate watches the files on disk. If a native watch fails, the Polling indicator means the server checks for changes every 2.5 seconds.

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

## Upgrade an existing workspace

SoloSlate 0.6.0 stores workspace data under `.soloslate/`. Stop older servers, pause agent edits and back up your work, including untracked files. Review the plan from the project root.

```sh
npx soloslate@latest migrate --dry-run
npx soloslate@latest migrate
npx soloslate@latest check
```

The first command that encounters legacy files also offers the migration. Answer **y** to proceed. Enter, **n** or Ctrl+C exits without writing. To keep the old layout, use `npx soloslate@0.5.2` before migrating. Noninteractive calls stop until you explicitly run `soloslate migrate --yes`. Running it again after a successful move does nothing.

- The old `SoloSlate/` workspace moves as a unit, including plans and roadmaps. Marked notes from `Inbox/`, `inbox/`, `Docs/Inbox/` and `docs/inbox/` move into `.soloslate/Inbox/`. Other inbox files stay put. To import an additional plain Markdown file as a pending note, add `--include-note "Inbox/My idea.md"` to both migration commands. Repeat for other individual files.
- The preview lists file moves, affected documents and installed guides. The migration updates references to moved files in board cards, note plans, Markdown links, simple wiki links and canvas nodes. It also updates recognized, unmodified copies of the four skills. Review custom guides, ignored files, bookmarks and plugin-specific links separately. Check for stale links with `soloslate check`.
- Duplicate names, existing destinations and unsafe paths stop the migration. Resolve the reported conflict and retry. Originals stay in `.soloslate/.migration/` during the move. If interrupted, keep that directory, stop writers and compare the numbered files against the corresponding zero-based entries in `manifest.json` before restoring originals from it or your backup. The CLI refuses a second migration while this directory exists.
- Review Git status before committing. An old ignore rule for `/SoloSlate/` or `/Inbox/` will not cover `/.soloslate/`. SoloSlate leaves Git and Obsidian settings alone. Other people working in a shared checkout should upgrade before editing again.

## Export a read-only snapshot

On a board, document or canvas, choose **Export snapshot** and select a format. The web app downloads a file. The CLI works without a running server and prints the output path.

```sh
soloslate export board project
soloslate export board .soloslate/Boards/project.md --format pdf
soloslate export doc docs/Plans/Offline.md -o offline.html
soloslate export canvas .soloslate/Canvases/Routes.canvas -o routes.pdf
```

Use the exact project-relative paths from `boards`, `scan` or `canvases`. Boards also accept the filename stem and canvases accept a unique stem. The default is HTML. With `-o` or `--output`, the extension determines the format and must agree with an explicit `--format`. The CLI refuses to overwrite files. The CLI defaults to `.soloslate/Exports/` under the selected project. This directory is excluded from discovery. Explicit relative output paths use the invoking directory even with `--root`.

All formats show the capture time in the exporting machine's time zone with its UTC offset. Default filenames include the local date, time and offset, such as `project_2026-12-19_14-32-08+0300.html`. HTML also carries the UTC instant in its metadata. The snapshot has no editing or synchronization controls. Anyone with a copy can still modify the file using other software.

### Review the contents

By default the export includes every saved card and its details. To share a subset, filter the board by label before opening **Export snapshot**, then enable **Only cards with** that label. Clear **Include card details** to remove all card bodies. A change of filter clears the document selection.

Each linked document on a board or canvas requires a separate opt-in. Review the paths, preview and counts before downloading. Missing or excluded files are unavailable. Selected documents appear in full as rendered appendices, with a total limit of 32 MiB of rendered document HTML. The exporter only follows direct references. HTML includes navigation between the overview and the selected documents. Each PDF appendix starts on a new page.

The web preview shows content. Final layout and capture time depend on the download. If the selected content changes on disk, use **Refresh preview** and review it again.

```sh
soloslate export board project --label priority/high --preview --json
soloslate export board project --label priority/high --no-details -o priorities.png
soloslate export board project --include-doc README.md --include-doc ROADMAP.md -o review.pdf
soloslate export canvas Workspace --include-doc README.md --preview
```

The CLI prints a static HTML preview to stdout with `--preview`. Add `--json` for the count, options and available references. Each command reads the current files. Use `--include-doc` only for paths listed in that selection. If a label matches no cards, the export stops.

### Format limits

- PNG captures the full content in one image, including any selected documents. It wraps wide boards into rows. The limit is 16,384 pixels per dimension and 32 megapixels total. For larger snapshots choose PDF or HTML.
- Standalone HTML supports offline board search, filters and details, plus canvas zoom, pan and a numbered list of nodes and connections.
- Markdown, plain text and sanitized HTML documents include local PNG, JPEG, GIF and WebP images up to 2 MiB each and 16 MiB total. Remote, ignored or inaccessible images use fallback text. Only in-document anchors remain active.
- PDF and PNG use a local headless browser on the machine running SoloSlate. If Chrome, Edge or Chromium cannot be found, set `CHROMIUM_PATH` before starting SoloSlate or running the export command. You can also open the HTML file in a browser and print to PDF. Board printouts list every column and expand all included details.

## Listen to a document

In a document preview, choose **Read aloud** beside the file path. Select the document language and a local voice, choose a speed and press **Play**. SoloSlate reads the visible text in short passages. **Pause** and **Resume** continue from the last word reported by the device or repeat the current passage if the voice does not report word positions. **Stop** returns to the beginning.

The reader highlights the current passage. Browsers and voices that report word positions can also highlight the current word. Clear **Auto-scroll** to browse freely while listening.

- Drag the position slider or use its arrow keys to move by passage. **Home** and **End** jump to the first and last passages. The numbers show passages, not elapsed time.
- Choose **Previous passage** or **Next passage** to skip one step. To start within a passage, select text in the preview and choose **Read from here**. Playback continues from the selection’s start through the rest of the document.
- Adjust the speed from 0.5× to 3× during playback. Changing speed or voice may repeat part of the current passage.

Closing the player, switching to source or editing, leaving the document or reloading a changed file stops playback. SoloSlate uses only voices the browser identifies as local. No API key is needed. If your language is missing, install a speech voice in your device settings and reopen the reader. Voice availability varies by browser and operating system.

On Linux, if Chromium lists no voices even with Speech Dispatcher installed, try launching Chromium with `--enable-speech-dispatcher`.

## Edit Markdown in place

Open a Markdown file and choose **Edit document**. The editor includes the original frontmatter. **Preview** shows the rendered body and **Write** returns to the draft. **Save changes** writes to the original path. HTML and plain text previews stay read-only.

Choose **Edit idea** in the reader or Inbox to edit the note body, title, status and linked plan. Choose **Edit card** on the board to edit its details, labels and position. Details on a linked card belong to the board. Follow the card title to edit the linked document itself.

Use **Ctrl+B** or **Ctrl+I** to format selected text. **Ctrl+Enter** or **Ctrl+S** saves the inline editor. **Escape** cancels. On macOS use **Command** in place of **Ctrl**.

## Navigate and undo on a canvas

Choose **Fullscreen** beside **Editing** or **Read-only** to hide the sidebar and top bar. Choose it again to return. Your zoom, selection and open Markdown draft stay in place. If the browser blocks fullscreen, the canvas fills the current window.

Scroll to zoom around the pointer. Over a long card or the Markdown editor, the wheel scrolls the content, even at either end. Hold **Alt**, **Ctrl**, **Command** or **Space** while scrolling to zoom there as well.

Drag the background to pan. Across nodes and connections, drag with the middle mouse button or hold **Space** and drag. The closed hand cursor indicates panning. Use **Fit canvas** or **Shift+1** to show all nodes and **Shift+2** to fit the selection.

Choose **Editing** to enter **Read-only** mode. You can still select, pan and zoom. The lock applies only to this open view and resets when you leave or reload it. Other editors can still change the file.

Click a node or focus it and press **Enter** to select it. Hold **Shift** to toggle individual nodes or drag a rectangle around several. **Ctrl+A** selects all. Drag a selected node to move the set. **Alt**-drag or **Ctrl+D** duplicates the set and its internal connections. **Delete** or **Backspace** removes selected items and their incident lines. **Esc** clears the selection.

Use **Arrange** to align two or more nodes or equalize gaps between three or more. Choose **Snap to grid** or **Snap to cards** for moves and corner resizing. Hold **Space** after starting a drag to bypass snapping.

Choose **Group** to enclose the selection or create an empty frame. Enter a name and press **Enter**. Click the name to change it. Drag the header to move the frame and everything fully inside it. Removing just the frame leaves its contents in place.

Double-click empty space to start a text node at that point. Write Markdown and press **Ctrl+Enter** to add it. **Escape** discards the draft without creating a node.

Double-click an existing text node or choose **Edit text** to write and preview Markdown in place. The node returns to its original size when you save or cancel.

Drag any corner of a node to resize it. The opposite corner stays fixed and the dimensions appear as you drag. Release to save or press **Escape** during the drag to cancel. Choose **Edit node** to enter exact dimensions, change color or position, or remove the node.

Drag from a node’s side to another node to draw an arrow. The round handles show which sides will connect. Drop on a specific side to choose it, or near the center to use the side facing the source. Release over empty space to draft a connected text node. The card and connection are saved together. Press **Escape** to cancel. For keyboard access, activate **Connect node** on the source and then on the destination.

Click a connection line or choose **Connection options** beside its label to set its color and arrow direction. Drag either round endpoint to a different node or side. Releasing an existing endpoint over empty space keeps the connection unchanged.

Double-click a connection line or activate its center label or pencil to edit the label in place. Press **Enter** or click the canvas to save. **Escape** cancels. Clear the text and save to remove just the label. The separate **×** beside the label removes the connection. Labels use the optional [JSON Canvas edge label](https://jsoncanvas.org/spec/1.0/#edges) and appear in exported snapshots.

Use **Ctrl+Z** to undo and **Ctrl+Shift+Z** or **Ctrl+Y** to redo. The toolbar also has **Undo** and **Redo** buttons. Node and connection changes, including moves, are saved to the canvas file on each step. Pan and zoom stay independent. The last 50 changes are available until you leave the canvas, reload the page or another writer changes the file.

## What gets written

- `.soloslate/Boards/<slug>.md` holds one board. A YAML header declares `kanban-plugin: board` and `title`. Each level-two heading starts a column. Each task is a text card or a wiki link with the exact project-relative path and extension. Four spaces indent details. File order is the layout. For example, `- [ ] [[docs/plan.md]]` pins a file to a column.
- `.soloslate/Canvases/<name>.canvas` holds positions and edges in [JSON Canvas 1.0](https://jsoncanvas.org/spec/1.0/). Existing canvases elsewhere in the selected directory open in place.
- New notes use the local date and eight random hex characters, e.g. `.soloslate/Inbox/2026-12-19-a3f8c21e.md`. Existing filenames stay unchanged. SoloSlate manages only notes with `soloslate: true`, a title, and a status of pending, clarifying, planned or archived. A plan path is optional. Unmarked notes remain ordinary documents.
- Files matching `.agents/skills/soloslate*/SKILL.md` contain the optional agent guides. SoloSlate preserves existing customized copies.

**Quick note** uses the first line as a temporary title and adds `titleSource: auto`. On first review, the SoloSlate skill asks your agent to refine that title and remove the marker. Editing the title in SoloSlate also removes the marker. If you edit a title directly in Markdown, remove the marker yourself. Titles supplied to `soloslate note` and older titles without the marker are preserved.

Reuse existing plans and roadmaps in place. Keep workspace-specific plans in `.soloslate/Plans/` and a workspace roadmap in `.soloslate/Roadmap.md`.

Commit the files to share a layout. For personal use, add `/.soloslate/` to `.git/info/exclude` or your project’s ignore rules. SoloSlate still reads its own workspace files and marked ideas even when ignored. Review content before sharing. No Git command runs automatically.

## Interoperability and limits

Use the project root as the vault root for matching links. The **Obsidian** button uses [Obsidian URI](https://obsidian.md/help/uri) and requires a registered local vault. Standard Markdown, simple wiki links, board headings and tasks are portable. Obsidian may hide dot-folders such as `.soloslate/` and `.planning/`. SoloSlate indexes eligible files there directly. It leaves vault settings and hidden source paths intact.

The diagram editor focuses on text and file nodes. Custom Obsidian plugins, query blocks, transclusion, advanced canvas styles and per-plugin board settings are outside the supported subset. HTML previews are sanitized, and Markdown previews omit remote assets and embedded HTML. The reader handles common project-relative links and unambiguous wiki names. It does not implement heading jumps, full-text indexing or automatic rename tracking.

After an external edit, a stale save is rejected. Copy your draft before closing it, reopen the item and reconcile. The writer checks revisions and uses a same-directory temporary file. There is no cross-process lock or automatic merge. Malformed sources are reported as warnings. Fix the named file in your editor. Keep backups or use Git.

SoloSlate follows your system theme by default. Light and dark overrides are stored in the browser for the current origin. Discovery respects project `.gitignore` rules for ordinary content and skips symlinks, build caches, dependencies, Obsidian settings and files above 2 MiB.



## Labels

A label is an optional hashtag at the end of a card’s first line. These two cards are part of a single board, with no labels added to the source file.

```markdown
## In progress

- [ ] [[docs/Plans/Offline.md]] #priority/high #size/m
- [ ] Test airplane mode #bug #field-test
    Try the saved map with all radios disabled.
```

In **Edit card**, enter labels with or without the hash and separate them with spaces or commas. Select a suggestion to reuse an existing board label. Select a label on the card to filter the board. Select it again or choose **All labels** to clear the filter. New cards created in a filtered column start with that label.

Use letters, digits, underscores and hyphens. A slash separates groups. Labels ignore case and repeated labels appear once. Numeric references such as `#123` stay in the title. For a literal trailing hashtag, enter the full title in the title field or escape the hash in Markdown with `\#literal`. Tags in the details remain text. Plain trailing hashtags on older boards are recognized as labels. Use 0.2.0 or later to edit boards with labels.

Priority and size are optional naming conventions. Use the terms your team already knows. SoloSlate preserves manual card order.

## Working with coding agents

Use **Copy reference** to paste the path to an Inbox note into a conversation. A card reference includes the board path and line number, column, title and any linked file. Line numbers can change. Confirm the title and source before modifying a moved card.

Choose **⋯** on a board card, Inbox item or Notes row to open the reference in Codex, Claude or Antigravity. In an open note, use the arrow beside **Copy reference**. The arrow beside **Copy prompt** opens the full prompt, including your current board or canvas settings. Codex also receives the local project folder path. Review the draft before sending it. If the app is unavailable or your browser blocks the link, use **Copy reference** instead.

Use **Agent prompt** to copy a longer request including the relevant context. Run `npx soloslate skill` again to update an unmodified guide after upgrading the CLI. Review any customized guides separately.
