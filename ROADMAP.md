# Project roadmap

## Product boundary

Turn the current working directory into a visual workspace for a solo developer who already uses a coding agent. The browser, CLI and editor share portable files. Users can keep the workspace private, commit it, or copy it with the project. No hosted account, cross-project registry, model keys, agent runner or dependency on a specific IDE.

A successful first session starts from a directory containing ordinary Markdown. The developer can find a plan, open it, put it on two boards, jot down an idea, and return after a restart. An agent can discover pending ideas, ask questions in its usual chat, turn an agreed idea into a plan, and update the open board while the browser stays on the same view.

## Interaction decisions

- Prioritize the current project and its documents. Use a searchable, categorized list for large collections. Keep file paths visible to distinguish similar titles. An empty project still offers capture and board creation.
- Give each board independent columns and ordered cards, with a readable source for every reference. A move changes one board. A missing reference stays visible until repaired or removed.
- Offer a focused capture dialog from every view. One thought is enough. Show what was saved, keep drafts on conflicts, support Escape, restore keyboard focus, and provide explicit move controls alongside dragging. At narrow widths prioritize the current content, keep navigation reachable and contain wide tables and lanes.
- Keep long-form reading separate from quick capture. Preserve the user's position across live refreshes and give a retry path on disconnect. Distinguish a filter with no matches from a workspace with no content.
- Evidence behind these choices includes developer feedback on [Kanban Lite](https://github.com/borgius/kanban-lite), existing file discovery in [Readingroom](https://github.com/saif71/readingroom), [dialog behavior](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) and [alternatives to dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements/).

## Milestone 1 • Local workspace (MVP)

### 1. Launch and discovery
- [ ] Serve a bundled browser app from one command. Bind to loopback and report the actual URL. Resolve all project paths from the invoking directory.
- [ ] Scan Markdown and text, recognize common planning, specification, roadmap, agent, skill and project conventions. Skip ignored paths, heavy build output, symlinks and oversized files. Surface incomplete scans.
- [ ] Provide a searchable document library, safe Markdown rendering and navigation to project-relative references. Keep source paths and contents intact when browsing.
- [ ] Collect roadmaps separately and show progress where the source actually contains checklists. Keep planning context separate from inferred task status.

Exit check — inspect an existing large project without migrating any document. Starting the reader must leave the working tree unchanged.

### 2. Boards and persistence
- [ ] Initialize a workspace on demand. Store one human-readable, versioned file per board. Store the order and lane membership in that file. Keep references relative to the project.
- [ ] Create and customize multiple boards, add cards or link documents, move and reorder by pointer or keyboard. Support removing a reference without deleting its source.
- [ ] Reopen the workspace in another checkout. Detect malformed boards, stale writes and missing files. Prevent accidental overwrites.

Exit check — link one document from two boards, reorder one, restart and confirm the other board and original document are unchanged.

### 3. Capture and agent handoff
- [ ] Save ideas as individual Markdown notes. Show pending items first. Support editing, clarification, conversion to a linked plan and later retrieval of the original idea.
- [ ] Provide concise CLI discovery and pending views. Include a project-installable skill for initialization, curation, clarification and promotion.
- [ ] Watch the filesystem for changes from a terminal, editor or agent. Refresh open views without dropping unsaved text.

Exit check — capture an idea, find it with the CLI, clarify it in chat, create a plan and observe the new reference in the live browser. Repeat initialization without overwriting a curated board.

### 4. Delivery
- [ ] Exercise isolated temporary projects, scoped file access, conflict handling, Markdown safety and live updates. Run browser smoke tests covering creation, persistence, keyboard controls and narrow layouts.
- [ ] Document installation from a private checkout, file contracts, local-only and shared Git policies, limitations, and recovery. Publish privately and verify the remote commit.

## Milestone 2 • Better triage

After real projects expose gaps in the defaults, add project-specific discovery rules, filters saved as views, archived notes, and review of potential duplicate plans. Allow agents to propose a board diff for review. Support file rename suggestions using fingerprints with explicit confirmation. A moved file should never silently link to a different document.

Exit check — a large project can customize categorization and repair renamed sources with a reviewable diff. Re-running discovery preserves the developer's manual choices.

## Milestone 3 • Planning across documents

Add section links, dependencies, phase ordering and an optional timeline for explicit dates. Support reusable board templates and an editable project overview. Explore a freeform canvas only if users need spatial relationships beyond columns. Keep positions in a separate versioned file per view.

Exit check — connect a spec, a decision and two implementation phases without duplicating their contents. Export or copy a workspace without machine-specific paths.

## Milestone 4 • Hardening and distribution

Benchmark cold scans and watcher load on large monorepos. Consider a disposable index if measurements justify it. Add automated accessibility checks, cross-platform CI, schema migrations with backups, localized labels, conflict comparison and undo. Audit dependencies, package contents and user-facing docs before any public release. The repository owner controls publication.

Exit check — validate a clean install on Linux, macOS and Windows, upgrade an older fixture without losing layout, and document measured startup and refresh latency.
