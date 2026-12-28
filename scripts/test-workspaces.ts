import "./check-bun-version";
import { $ } from "bun";
import {
  createFileSystemProject,
  type DetermineAffectedWorkspacesOptions,
} from "pacwich";

import { runTestStep } from "./test-output";

// localci checks out detached commits. A commit on main's history still uses
// its parent; detached feature commits compare with main, like named branches.
export async function comparisonBase(
  cwd = process.cwd(),
): Promise<string | null> {
  const git = (...args: string[]) => $`git -C ${cwd} ${args}`.quiet().nothrow();
  const branch = (await git("symbolic-ref", "--short", "HEAD")).text().trim();
  const main =
    (await git("rev-parse", "--verify", "main")).exitCode === 0
      ? "main"
      : "origin/main";
  const onMain =
    branch === "main" ||
    (!branch &&
      (await git("merge-base", "--is-ancestor", "HEAD", main)).exitCode === 0);
  const base = onMain ? "HEAD^" : main;
  return (await git("rev-parse", "--verify", base)).exitCode === 0
    ? base
    : null;
}

export async function affectedScriptTargets(
  script: string,
  changes: DetermineAffectedWorkspacesOptions<false>,
): Promise<string[]> {
  const { workspaceResults } =
    await createFileSystemProject().determineAffectedWorkspaces({
      ...changes,
      script,
    });
  return workspaceResults
    .filter(
      ({ isAffected, workspace }) =>
        isAffected && workspace.scripts.includes(script),
    )
    .map(({ workspace }) => workspace.name);
}

if (import.meta.main) {
  const started = performance.now();
  const verbose = process.argv.includes("--verbose");
  const base = process.argv.includes("--all") ? null : await comparisonBase();
  console.log(
    base
      ? `Testing workspaces affected since ${base} (including local edits)`
      : "Testing every workspace",
  );
  async function run(name: string, command: string[]) {
    const code = await runTestStep(name, command, { verbose });
    if (code !== 0) process.exit(code);
  }

  await run("runner", [
    "bun",
    "test",
    "--timeout=15000",
    "scripts/test-workspaces.test.ts",
    "scripts/test-output.test.ts",
    "scripts/coloring-asset-verification.test.ts",
  ]);
  for (const [name, script] of [
    ["workspaces", "test"],
    ["browser", "test:ui:managed"],
  ] as const) {
    const targets = base
      ? await affectedScriptTargets(script, {
          diffSource: "git",
          diffOptions: { baseRef: base },
        })
      : [];
    if (base && targets.length === 0) {
      console.log(`${name}: skipped (no affected workspaces with ${script})`);
      continue;
    }
    await run(name, [
      "bunx",
      "pacwich",
      "run",
      script,
      ...targets,
      "--parallel=4",
      "--output-style=prefixed",
    ]);
  }
  console.log(
    `Tests completed in ${((performance.now() - started) / 1000).toFixed(1)}s`,
  );
}
