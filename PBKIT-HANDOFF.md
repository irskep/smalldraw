# Try pbkit bindings in the drawing editor

Start by reading AGENTS.md, design_principles.md and packages/design-system/DESIGN_SYSTEM_GUIDELINES.md. The first task is a small, tested integration of pbkit's reactive helpers in the RE:DOM editor under packages/splat. Leave the Preact website in apps/app and the visual design alone.

## Get oriented

- [pbkit on Forgejo](https://forgejo.landey.club/opencode/pbkit) lives in ~/projects/pbkit on acemagician. Read packages/pbkit/AGENTS.md, README.md in that same folder, src/bindings.ts and harness/reactivity.ts. The bindings entry landed in 0.2.0.
- Try the [live examples](https://catalogquest.landey.club/design-system#reactivity) or run the pbkit gallery locally with Bun. The isolated URLs end in ?test-story=lifetime and ?test-story=playlist.
- Compare packages/splat/src/view/atomBindings.ts with AccountSyncNotice.ts, NewDocumentDialogView.ts and DocumentBrowserDialogView.ts. The local bindAtom calls get and then subscribe, which can deliver the first value twice. pbkit uses listen and one initial read.

## Suggested first patch

1. Inspect the workspace catalog, package discovery and distribution constraints. Keep builds reproducible without credentials. pbkit is private. Its sync command copies a versioned workspace package into a consumer checkout. Run it from a local pbkit checkout with an explicit destination, then review the diff and Bun lockfile. If vendoring the whole visual package is too heavy, propose extracting a bindings-only workspace before broad adoption. Keep one copy of Nano Stores and RE:DOM in the runtime.
2. Start with a small component such as AccountSyncNotice. Keep the existing public API and behavior. Import only from `pbkit/bindings`. The editor already has its own controls and theme. Use an existing store directly.
3. The APIs differ. pbkit's bindAtom returns a start function. Pass it to reactive(freshRoot, ...bindings), or call it in onmount and dispose the result in onunmount. Mount the component through RE:DOM so its hooks fire. Preserve existing view hooks. Avoid replacing a view's root with another wrapper around the same DOM element.
4. Check the parent mounting path before migrating dialogs. Existing code may expect an initial update while detached. Use when for a branch that should unsubscribe while absent. It creates a div slot and reuses branch instances. Keep hidden for a mounted view that needs to stay current. bindList takes the same key field name as list. Structural bindings start in a microtask. Use bindAtom for live input properties.

## Verify

Exercise initial state, updates, removal, updates while detached and remount. Assert one initial update per mount and no leaked subscriptions. For the notice, verify error appearance, clearing and retry behavior where applicable. Use the existing harness and targeted tests, then follow this repo's mise and localci workflow. Record what changed, remaining migration candidates and any blockers. Keep unrelated changes out of the patch.
