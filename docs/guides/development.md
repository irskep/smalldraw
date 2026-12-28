# Development and validation

The executable workflow is `mise.toml`. This is a Bun project; use `mise run` tasks rather than substituting npm commands. Read the repository's `AGENTS.md` and `design_principles.md` before making changes.

## Live development on Acemagician

Connect with `ssh landey.club` and edit `~/projects/smalldraw`. Open
[Splatterboard](https://splatterboard.landey.club/) or [the editor](https://splatterboard.landey.club/draw/)
on the tailnet and sign in through Authelia. Saving source files updates the preview.
The user service sets `SPLATTERBOARD_DEV_HOST` and starts Tilt at login and boot.
Caddy forwards authenticated requests over a Unix socket to Vite on loopback port
13000. Vite proxies the editor, Bun HMR, API, artwork and sync WebSocket.

```sh
cd ~/projects/smalldraw
mise exec -- tilt logs --tail 40
curl -f http://127.0.0.1:13000/healthz
systemctl --user status splatterboard-dev.service splatterboard.socket
```

Restart Tilt with `systemctl --user restart splatterboard-dev.service`.
The three user units live in `~/homelab/acemagician/caddy/`. To reinstall,
link them with `systemctl --user link ~/homelab/acemagician/caddy/splatterboard*`
and run `systemctl --user enable --now splatterboard-dev.service splatterboard.socket`.
The development database lives under `apps/server/sqlite/`. Keep the checkout's
`.env` private. To release, push main to GitHub and run `mise run deploy` from the clean
Acemagician checkout. The task publishes a UTC tag to GitHub and Forgejo.
Follow the release through the production health check in Forgejo Actions.
Only the release job needs publishing credentials.

## Standalone local services

Tilt may already be running. `Tiltfile` declares these services:

| Tilt resource | Address | Role |
| --- | --- | --- |
| `app-frontend` | `http://localhost:3000` | React home/account portal and `/draw/` proxy |
| `splat-web` | `http://localhost:3001` | Standalone drawing editor |
| `app-server` | `http://localhost:3030` | API and WebSocket sync |
| `design-system` | `http://localhost:3002` | Component harness |

Use port 3000 for normal login/share navigation. Opening the standalone editor is useful for rendering work, but its configured account links still point at the portal.

```sh
mise run tilt:up
tilt logs splat-web --tail 30
```

For a fresh environment, install tools/dependencies and configure `.env` from `.env.example`. Database tasks are separate: `db:generate`, `db:push`, and `db:studio` are defined in `mise.toml`. Schema pushes mutate the configured database; choose the intended environment explicitly. Starting another dev server is not a substitute for diagnosing a failing Tilt resource.

## Focused checks

Typechecks use the TypeScript 7 native compiler, installed as `@typescript/native`
and exposed as `tsc`. TypeDoc and declaration bundling still use the TypeScript 6
JavaScript API through the `typescript` alias. The `@typescript/old` archive
override prevents Bun from resolving that alias back to its own wrapper.

The portal uses Vite 8 and Oxlint. Its Oxlint config retains Hooks and refresh
checks, with route-file refresh handled by TanStack Router. React Compiler rules
are not enabled for this React 18 app. Other workspaces use Biome.

```sh
mise tasks lint
mise run //packages/splat:test
mise run //packages/splat:ts:check
mise run //packages/splat:lint
mise run //packages/renderer-raster:test
mise run //packages/renderer-canvas:test
```

Tasks ending in `:fix` write changes. Keep formatting scoped when another contributor is working in the same checkout.

Install the pre-commit checks with `mise run hooks:install`. For uncommitted
work run `mise run hooks:check` and `mise run test:all`. To install the browser
on a fresh Linux checkout, run `mise run design-system:test:ui:install`.

GitHub is `origin` and uses the repository-scoped SSH deploy key on Acemagician. The private remote `forgejo` is
`https://forgejo.landey.club/steve/smalldraw.git`. After configuring Git
authentication, run `mise run ci:install` once to enable post-commit pushes
to Forgejo. The hook skips detached commits and uses normal fast-forward
pushes. Use `mise run ci:push` to retry. Check
[Forgejo Actions](https://forgejo.landey.club/steve/smalldraw/actions)
for lint, formatting, type checks, workspace tests and Chromium tests.
Push to GitHub separately with `git push origin HEAD`.

## Documentation

```sh
mise run //apps/docs-site:build
```

Both this task and `mise run docs:build` build the Zensical site into `site/`. `mise run docs:dev` serves it at `http://localhost:8000` with live reload. Zensical is installed/pinned by mise; the docs workspace uses Bun to prepare a pinned local Mermaid bundle.

`zensical.toml` configures navigation and Markdown/Mermaid support. Update its navigation when adding pages. The copied Mermaid bundle (`docs/assets/mermaid.min.js`), site output, and caches are ignored by Git. Label retained design proposals as historical.

Performance probes need a quieter environment than ordinary linting. A timeout while several builds and browsers are active is not enough evidence to change a rendering algorithm. Inspect the first failure, distinguish cascading failures, and rerun the relevant suite after competing work settles.
