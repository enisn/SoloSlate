---
name: soloslate-docs
description: Make existing Markdown, text or HTML documents visible in SoloSlate, troubleshoot missing files and organize roadmaps, plans, specs and changelogs without duplicating sources.
---

# SoloSlate documents

Run commands from the workspace root. Start with `soloslate scan Roadmaps`, `soloslate scan Plans` or `soloslate scan Specs`. To search all paths, filter `soloslate scan` locally by the exact filename. Read only relevant sections. Existing files in .ai, .agents, .planning and docs/superpowers are eligible directly.

| Desired collection | Discovery convention |
| --- | --- |
| Roadmaps | ROADMAP.md, roadmap in a filename, roadmaps/ |
| History | CHANGELOG.md, CHANGES.md or RELEASE-NOTES.md |
| Plans | plans/, .planning/, phases/ or a -plan.md suffix |
| Specs | specs/, designs/, GDD/ or a -design.md suffix |
| Skills | SKILL.md or skills/ |
| Agents | AGENTS.md, CLAUDE.md, .agents/, .ai/ |
| Tasks | TODO.md, TASKS.md or BACKLOG.md |

Keep the authoritative file in place. Use a board or canvas reference for visibility across views. Create new SoloSlate plans in `.soloslate/Plans/` and a new workspace roadmap in `.soloslate/Roadmap.md` only if no existing source covers them. Give Markdown a descriptive first H1. Checklist syntax supplies progress. Use relative links or simple Obsidian wiki links. Avoid inline scripts, embeds and queries in previews.

If a source is missing, verify root, extension (.md, .mdx, .markdown, .txt, .html, .htm), case, nested ignore rules, size (2 MiB maximum), symlinks and generated or excluded directories. Check `soloslate check`. Boards and .canvas files have dedicated views. A board belongs in .soloslate/Boards. Respect intentional excludes. Explain the specific obstacle before changing project ignore policy or paths.

Confirm visibility with a fresh scan. A running UI receives filesystem updates directly. Do not create a mirror or derived index in the repository.
