# fork-ops

A reusable GitHub Actions workflow that merges the newest upstream release or branch commits into your fork, raises the version, and publishes a release.

## What it does

You keep a fork of someone else's project. Upstream publishes a new release. You want your fork to have it, with a version number that says "fork" and an update that your users receive automatically.

This workflow does that on a daily schedule or on demand. Each fork copies two small files and gets the whole behaviour.

- It merges the upstream release tag and writes a fork version such as `2.1.3-fork.1` into your version files.
- It runs your build, test and pack commands. A failure stops the run before any branch or pull request exists.
- It pushes the sync commit to branch `upstream-sync/<upstream-label>` and opens a pull request.
- It stops with a notice when a sync pull request is open for the same upstream label.
- It creates the tag and publishes the release with assets after the pull request merges.
- It writes the reason on the run summary page when it cannot merge.

## Install

In the repository you want to sync, do five steps:

1. Copy `templates/upstream-sync.yml` to `.github/workflows/upstream-sync.yml`.
2. Copy `templates/fork-release.json` to `.github/fork-release.json`. Set `upstream` and the other fields for your project.
3. Delete any local sync workflow.
4. Delete any `release.yml` that runs on a push. This workflow publishes the release.
5. Commit and push to the default branch. Check the file against `schema/fork-release.schema.json`.

The template gives the sync job the `contents: write` and `pull-requests: write` permissions. It gives the publish job the `contents: write` permission.

Merge a sync pull request to create the tag and publish the release. On a protected branch, the pull request needs one approval.

The caller passes no secret. The workflow uses only the repository token and never writes to another repository.

### Configuration

`.github/fork-release.json` holds these fields:

| Field | Meaning |
| --- | --- |
| `upstream` | The upstream repository, as `owner/name`. |
| `upstreamBranch` | The upstream branch to track. An empty value tracks upstream releases instead. |
| `tagFormat` | How the tag is built from the version. `{version}` or `v{version}`. |
| `versionFields` | The files and keys that hold the version. |
| `lockfile` | The lock file to refresh, or none. |
| `install`, `test`, `build`, `pack` | The commands to run, in that order. |
| `assets` | The files to attach to the release. |
| `nodeVersion` | The Node.js version for the run. |

## Use

The workflow runs in one of two modes:

- Release mode: `upstreamBranch` is empty. The workflow merges an upstream release tag.
- Branch mode: `upstreamBranch` names an upstream branch. The workflow merges new commits from that branch. The `tag` and `force` inputs do not apply.

In release mode, do these steps:

1. Open your fork on GitHub and select the **Actions** tab.
2. Select **Sync from upstream** and then **Run workflow**.
3. Enter a `tag` to merge one upstream release. Leave it blank to take the newest upstream release.
4. Set `force` only to publish over an existing release for the same base.
5. Select **Run workflow**.

In branch mode, do these steps:

1. Open your fork on GitHub and select the **Actions** tab.
2. Select **Sync from upstream** and then **Run workflow**.
3. Leave the inputs empty and select **Run workflow**.

The scheduled run uses the cron `17 7 * * *` and takes no input.

A sync run pushes branch `upstream-sync/<upstream-label>` and opens a pull request. A merged sync pull request starts the publish job, which creates the tag and publishes the release. A sync run stops with a notice when a sync pull request is already open.

## Version rule

A fork release uses `<upstream-patch+1>-fork.<N>`. Upstream `2.1.2` gives `2.1.3-fork.1`. Upstream `v0.26.3` gives `0.26.4-fork.1`.

- `<base>` is the upstream version with its patch number raised by one.
- `<N>` starts at 1 for each base and rises by one per release.
- A fork-only run also rises `N`, so `0.1.3-fork.3` gives `0.1.3-fork.4`.
- The version file never carries the tag prefix. `tagFormat` adds it to the tag only.
- The release name is the tag, character for character.

### Why the base gets a patch bump

Semver ranks a prerelease below its plain release. A plain upstream `2.1.2` therefore outranks `2.1.2-fork.1`, and a plugin updater such as BRAT would replace the fork build with the upstream build.

The patch bump ends that. `<base>` is always one patch above the upstream version that the run merges. A plain upstream release then ranks below every fork release for that base. `-fork.<N>` orders on its own, because semver reads the number numerically, so `-fork.10` beats `-fork.9`.

### The `v.06` rule

Tag comparison strips a leading `v` or `V`, then puts one `0` before a leading dot. Then it calls `semver.coerce` with `{ includePrerelease: true, loose: true }` and compares.

- `coerce('.06')`, `coerce('v.06')` and `coerce('06')` return `6.0.0`, which is wrong.
- `coerce('0.06')` returns `0.6.0`, which is right.
- So upstream `v.06` gives base `0.6.1` and the first fork tag `v0.6.1-fork.1`.

An old `v.06-fork.1` tag reads as `6.0.0-fork.1`. It outranks every `0.6.x-fork.N` tag and must be replaced by hand once.

## Uninstall

1. Delete `.github/workflows/upstream-sync.yml` and `.github/fork-release.json`.
2. Restore the release workflow that you removed in step 4 of the install.

## Troubleshooting

A skipped run writes a notice in the run log. The notice names the open sync pull request when one exists.

A failed run writes the reason to its summary page. A merge conflict writes the heading below and the list of conflicted paths:

```
## Upstream sync problem: <upstream-tag>
```

A merge that fails for another reason writes the exit code and the last lines of the git output. Every failed run also writes its own URL.

## Repository layout

- `.github/workflows/sync-release.yml` holds the reusable workflow.
- `scripts/config.mjs` reads and validates `.github/fork-release.json`.
- `scripts/normalize-tag.mjs` holds the tag comparison rule.
- `scripts/fork-version.mjs` computes `<base>-fork.<N>`.
- `scripts/release-plan.mjs` decides skip, publish or sync.
- `scripts/write-version.mjs` writes the version into each version field.
- `scripts/resolve-version-conflicts.mjs` resolves version-only conflicts.
- `templates/` holds the two files to copy into a fork.
- `schema/fork-release.schema.json` holds the config schema.
- `tests/` holds the test suite.

## Development

The scripts are plain ES modules for Node.js 22 or newer.

```sh
npm install
npm test
```

## License

No license is set for this repository. The scripts are published for reuse through the `v3` tag.
