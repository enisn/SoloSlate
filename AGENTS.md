# SoloSlate

For requests about the workspace, use the matching project skill in `.agents/skills/`.

- [soloslate](.agents/skills/soloslate/SKILL.md) for setup and inbox review
- [soloslate-docs](.agents/skills/soloslate-docs/SKILL.md) for discovery and roadmaps
- [soloslate-kanban](.agents/skills/soloslate-kanban/SKILL.md) for boards and copied card references
- [soloslate-canvas](.agents/skills/soloslate-canvas/SKILL.md) for JSON Canvas diagrams

These files also ship with the CLI. Keep the examples consistent with the readers and writers. The workspace is always the invoking directory or explicit `--root`. Keep original documents authoritative. All workspace data belongs in `.soloslate/` including Boards, Canvases, Inbox and Plans. The optional guides stay in `.agents/skills/` for discovery.

For code changes, use `npm ci` on a fresh checkout, `npm test` for the server and CLI, and `npm run build` followed by `npm run test:ui` with CHROMIUM_PATH set for browser coverage. Use temporary workspaces for write tests.

## Publishing SoloSlate to npm

When the user requests a release, follow the [release guide](docs/releasing.md). The [Publish SoloSlate workflow](.github/workflows/publish.yml) uses npm Trusted Publishing (OIDC). Do not run `npm publish` locally or request an npm token or OTP.

1. Replace `X.Y.Z` with the stable release version. Run `npm version X.Y.Z --no-git-tag-version` and update the versioned screenshot links in `README.md`.
2. Commit and push the release changes to `main`. On that exact commit, run `git tag vX.Y.Z` and `git push origin vX.Y.Z`. Pushing the matching tag triggers tests and publication. Manual workflow runs are dry runs only.
3. Check the [workflow run](https://github.com/enisn/SoloSlate/actions/workflows/publish.yml) and confirm `npm view soloslate version` returns the expected version. Allow time for registry propagation. Before retrying a failed run, check whether npm already accepted the version with `npm view soloslate@X.Y.Z version`.
