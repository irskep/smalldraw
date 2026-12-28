Project workflows live in @mise.toml. Prefer `mise run ...` tasks over ad hoc package commands.

Local dev is orchestrated with Tilt. Assume `tilt up` may already be running; use `tilt logs` and inspect @Tiltfile before making assumptions about which services run or which ports they use.

Development runs on Acemagician in ~/projects/smalldraw. Use https://splatterboard.landey.club for the live checkout and keep production deployment separate. For uncommitted work run `mise run hooks:check` and `mise run test:all`.

Run 'mise tasks lint' to see all tasks. Tasks with :fix suffixes will write fixes.

packages/ contains logic
apps/ contains applications of the packages

This is a bun project. NEVER invoke node or npm.

Backward compatibility is NOT a concern. If you add any code for "backward compatibility," REMOVE IT IMMEDIATELY.

Read @design_principles.md

Use nanostore atoms to store application state over class properties where appropriate. Use re:dom component idioms rather than manual mount/unmount.

Commit frequently. The Acemagician post-commit hook pushes the current branch to the private Forgejo CI repository. Check https://forgejo.landey.club/steve/smalldraw/actions for results. GitHub remains origin.

For UI and styling work, read @packages/design-system/DESIGN_SYSTEM_GUIDELINES.md and use the shared design system.

## Production deployment

When asked to deploy to production, work in `~/projects/smalldraw` on Acemagician (`ssh landey.club`).

1. Start from a clean `main`. Run `git push origin main` for GitHub. If Forgejo is behind, run `mise run ci:push`.
2. Run `mise run deploy`. It checks that both remotes match HEAD and pushes a UTC tag like `deploy-20261228T171416Z` to both. Keep `main` at that commit until deployment finishes.
3. Follow the printed tag in [Forgejo Actions](https://forgejo.landey.club/steve/smalldraw/actions). Wait for both `check` and `deploy` to pass, then verify `curl -fsS https://splatterboard.app/healthz` returns `ok`. Report the tag and run URL.

See [infra/README.md](infra/README.md) for retries and rollback.
