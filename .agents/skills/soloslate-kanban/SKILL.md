---
name: soloslate-kanban
description: Create or update SoloSlate Markdown Kanban boards, resolve copied card references, move cards and link real project files without duplicating content.
---

# SoloSlate Kanban

List `soloslate boards --json` and open only the requested file under `.soloslate/Boards/`. Use a lowercase ASCII slug with hyphens or underscores for a new filename. Reuse the user's column names and order.

A copied reference starts with a project-relative board path and a one-based line number, then board, column and card title, then an optional exact document path. Lines change as cards move. Verify the title, path and column before editing. If a reference went stale, locate the card in the same board and clarify duplicates. A request to discuss a card only needs a read.

```markdown
---
kanban-plugin: board
title: Release
---

## Next

- [ ] [[docs/plan.md]] #priority/high #size/m
- [ ] Confirm scope #review
    Ask which release owns this work.

## Done

- [x] Review exclusions
```

- Labels are optional space-separated hashtags at the end of the checkbox line, after the title or closing link. Keep them on the board card. Never edit a linked document to set a card label. Preserve labels on moves, including unrelated labels when changing one.
- Prefer existing spellings. Use letters, digits, underscores, hyphens and slash-separated groups. Labels are case-insensitive. Numeric issue references such as `#123` are ordinary text. Write `\#literal` with a single backslash before a final hash to keep it in a title.
- For priority or size, reuse the project's conventions. In a new board try `#priority/high`, `#priority/medium`, `#priority/low` and `#size/s`, `#size/m`, `#size/l`. Replace the previous value in the same group when asked to change it. Leave unknown priorities and estimates unset.
- Each level-two heading starts a column. Move a whole checkbox item including any four-space-indented detail lines. Column and item order encode positions. Move and check separately according to the requested status.
- For documents, use exact project-relative paths including the extension. A file can occur once per board and on many boards. For paths with wiki delimiters use a link like `[file](<../../docs/Step%231.md>)`. Link the source instead of pasting its contents.
- Preserve unrelated cards and frontmatter. Avoid nested task lists and free-floating text in board files. Re-read the current file before a focused edit. Keep the source intact when unlinking.
- Validate with `soloslate check` and review the targeted diff. Resolve missing references with evidence from `soloslate scan`. Report ambiguity rather than guessing which file replaced a missing source.
