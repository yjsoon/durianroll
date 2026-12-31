# Expedition preflight

From a team checkout, use Node and Git with the exact base SHA you recorded when starting. Set `BASE` to that SHA. Substitute your [team slug](../../docs/twenty-teams.md) for `river-run`.

```sh
node tools/expeditions/preflight.mjs river-run "$BASE"
node tools/expeditions/preflight.test.mjs
```

Run `node tools/expeditions/preflight.mjs --help` to list supported slugs. If your checkout predates your team name, use the current checker by absolute path from a second checkout. Keep the original base in the comparison.

For incoming work, run a trusted copy of the script by absolute path from the checkout under review. Detached HEAD works. The second command runs disposable offline fixtures, including good glue, a stale hunk, cross-team edits, a symlink, dirty files and a staged change.

The check compares the base and HEAD trees, requires the three-folder boundary and reads the committed `integrate.patch` directly from Git. It checks both ends of copies and renames and runs `git apply --cached --check` against a temporary index of HEAD. It leaves the checkout and its index alone. It runs no team code or hooks.

A zero exit prints both commits, the paths the patch touches, the changed files’ raw bytes and the net change under `public/swarm/<slug>/`. These byte counts exclude the effects of applying the patch and do not measure network transfers. Review the base provenance, commit history, code, dependencies, licences and evidence separately. This check cannot find every secret or prove the feature works. Apply the reviewed patch in a clean checkout and run the build and playtests in the team brief.
