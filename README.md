# Splatterboard / Smalldraw

This repository contains [Splatterboard](https://splatterboard.app/), a drawing app, and the Smalldraw packages it is built from. The repository is public, but is not licensed as open source.

The app stores drawing documents in Automerge, renders committed content into raster tiles, and uses an isolated canvas composition for in-progress strokes. The web editor uses re:dom; the account portal uses React.

## Start here

- [Internal documentation](docs/index.md): architecture, rendering, tools, multiplayer, and validation.
- [Design principles](design_principles.md): package boundaries, state ownership, rendering, and component conventions.
- [Development guide](docs/guides/development.md): local services and checks.
- [Rendering pipeline](docs/explanation/rendering-pipeline.md): what each canvas/cache does and why it exists.

## Workspace

| Location | Responsibility |
| --- | --- |
| `packages/core` | Drawing model, actions, undo, tool runtime, store, Automerge adapter |
| `packages/geometry` | Geometry and vector/bounds helpers |
| `packages/renderer-canvas` | Shape dispatch, ordered painting, isolated layer composition |
| `packages/renderer-raster` | Tiles, layer backends, snapshot preparation, hot canvas composition |
| `packages/splat` | Drawing app assembly, concrete tools/shapes, input and document lifecycle |
| `packages/design-system` | Shared re:dom UI components and browser harness |
| `packages/shared` | Shared routes, account/parental-control contracts and helpers |
| `packages/testing` | Test infrastructure |
| `packages/server-cli` | Server administration client |
| `apps/splat-web`, `apps/splat-desktop` | Web and desktop drawing hosts |
| `apps/app` | React home/account portal; proxies the drawing app in development |
| `apps/server` | HTTP API, authentication, metadata, thumbnails, Automerge sync/storage |
| `apps/docs-site` | Zensical tasks and TypeDoc generation for `docs/` |

## Development

Edit `~/projects/smalldraw` on Acemagician over SSH to `landey.club`.
[The live preview](https://splatterboard.landey.club/) follows this checkout.
GitHub remains the canonical remote. [Forgejo Actions](https://forgejo.landey.club/steve/smalldraw/actions)
checks the private CI copy. See the [development guide](docs/guides/development.md).

### Standalone local development

Use Bun and the tasks in `mise.toml`. Tilt orchestrates the local services; check whether it is already running before starting another instance.

```sh
mise install
bun install
# Configure .env from .env.example for a fresh checkout.
mise run tilt:up
```

The normal browser entry is `http://localhost:3000`; the drawing app is at `/draw/`. See the development guide before operating the database or running services individually.

Root lab notebooks, `thinking/`, and old design proposals record historical experiments. They are evidence, not descriptions of the current architecture or an authoritative backlog. Current explanations live under `docs/explanation/`.


### Bun version

`.bun-version` is the single version pin for mise, GitHub Actions, and the
production Docker build. Update that file, then run `mise install bun`.
Use `mise run ...` or `mise exec -- bun ...`; do not run `bun upgrade` against
a mise-managed installation. Dependency installation, production builds, CI,
and Docker builds verify the actual executable version.

On Acemagician, push main to GitHub and run `mise run deploy`. Forgejo tests the [timestamped release](infra/README.md) and deploys it to Fly.
For a manual Docker build, supply `--build-arg BUN_VERSION="$(cat .bun-version)"`;
the build rejects a version that differs from the pin.

`mise run test:docker` builds the production assets and image, then checks
database startup and restart, page and WASM serving, and runtime dependencies
using a disposable container. Docker must be running. The image installs only
production server/shared dependencies from the frozen lockfile; Drizzle Kit
and its database driver are included because startup applies the schema.

### Checks and tests

Run `mise install`, `bun install --frozen-lockfile`, then `mise run hooks:install`
once per checkout. hk runs Oxlint, Oxfmt, and every workspace's typecheck before
each commit. These checks run concurrently and reject errors without changing
or staging files. Use `mise run hooks:check` to check everything manually.
On Acemagician, `mise run ci:install` also installs the Forgejo post-commit hook.

All `tsc` commands use the pinned TypeScript 7.1 beta native compiler.
Incremental checking reuses each project's ignored `.tsbuildinfo` cache on repeat
runs. Every project still runs, including dependents of changed packages; deleting
the cache simply forces a fresh check.
Internal packages export their TypeScript source directly; Vite/Bun bundle the
applications. There is no separate library bundling or declaration-generation step.

Pacwich schedules workspace tests. Use `mise run test` for affected tests,
or `mise run test:all` for all tests, including managed design-system browser
tests. No linting, formatting, typechecking, or builds run in that path.
At most four workspaces run at once, with the longest suite started first.
Successful runs print a short summary. Full output is saved under `.cache/tests/`
and failures print the captured diagnostics.
Use `mise run test -- --verbose` for live debugging output, or
`bun run test:all --verbose` for a verbose full run.

On main, affected tests compare with `HEAD^`; on feature branches they compare
with `main` (or `origin/main` when only the remote ref is available). Local edits
are included. Detached commits on main's history use their parent. Missing
comparison history causes a full run, never an empty success.

Pacwich follows workspace dependencies. Shared root configuration, build scripts,
CI configuration, and dependency patches invalidate every workspace. Selection
regression tests run every time.

Inspect selection with `mise exec -- bunx pacwich affected list --base=HEAD^ --explain`.
Run one workspace with `mise exec -- bunx pacwich run test server`.
