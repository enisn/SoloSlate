---
name: soloslate-kanban
description: Create or update SoloSlate Markdown Kanban boards, resolve copied card references, move cards and link real project files without duplicating content.
---

# SoloSlate Kanban

List `soloslate boards --json` and open only the requested file under `SoloSlate/Boards/`. Use a lowercase ASCII slug with hyphens or underscores for a new filename. Reuse the user's column names and order.

A copied reference starts with a project-relative board path and a one-based line number, then board, column and card title, then an optional exact document path. Lines change as cards move. Verify the title, path and column before editing. If a reference went stale, locate the card in the same board and clarify duplicates. A request to discuss a card only needs a read.

```markdown
---
kanban-plugin: board
title: Release
---

## Next

- [ ] [[docs/plan.md]]
- [ ] Confirm scope
    Ask which release owns this work.

## Done

- [x] Review exclusions
```

- Each level-two heading starts a column. Move a whole checkbox item including any four-space-indented detail lines. Column and item order encode positions. Move and check separately according to the requested status.
- For documents, use exact project-relative paths including the extension. A file can occur once per board and on many boards. For paths with wiki delimiters use a link like `[file](<../../docs/Step%231.md>)`. Link the source instead of pasting its contents.
- Preserve unrelated cards and frontmatter. Avoid nested task lists and free-floating text in board files. Re-read the current file before a focused edit. Keep the source intact when unlinking.
- Validate with `soloslate check` and review the targeted diff. Resolve missing references with evidence from `soloslate scan`. Report ambiguity rather than guessing which file replaced a missing source.
