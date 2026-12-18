# SoloSlate

For requests about the workspace, use the matching project skill in `.agents/skills/`.

- [soloslate](.agents/skills/soloslate/SKILL.md) for setup and inbox review
- [soloslate-docs](.agents/skills/soloslate-docs/SKILL.md) for discovery and roadmaps
- [soloslate-kanban](.agents/skills/soloslate-kanban/SKILL.md) for boards and copied card references
- [soloslate-canvas](.agents/skills/soloslate-canvas/SKILL.md) for JSON Canvas diagrams

These files also ship with the CLI. Keep the examples consistent with the readers and writers. The workspace is always the invoking directory or explicit `--root`. Keep original documents authoritative.

For code changes, use `npm ci` on a fresh checkout, `npm test` for the server and CLI, and `npm run build` followed by `npm run test:ui` with CHROMIUM_PATH set for browser coverage. Use temporary workspaces for write tests.
