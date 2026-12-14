# CI and branches

What each GitHub Actions workflow runs, and the path a commit takes from `staging` to a pull request
on `gpac/gpac`. For how to run the same tests on your machine, see
[Run and add tests](../how-to/testing.md); for the overall picture, see the
[architecture overview](../architecture/overview.md).

```mermaid
flowchart TD
  L[Local master] -->|1. push| S[staging]
  S -->|push runs| U[unit tests]
  S -->|push runs| B[backend integration]
  U --> G{Both green on this SHA?}
  B --> G
  G -->|no| X[Push to master or release refused]
  G -->|yes| M[master]
  M -->|3. push, fast-forward| R[release]
  S -.->|2. push the tested SHA| M
  R -->|push runs| P[build and copy to gpac]
  P --> PR[Pull request on gpac/gpac]
```

## Workflows

All workflows live in [`.github/workflows/`](../../.github/workflows/).

| Workflow                 | File                                                                         | Trigger                                    | Job                | What it runs                                                                                 | Node |
| ------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------ | ------------------ | -------------------------------------------------------------------------------------------- | ---- |
| `unit tests`             | [`unit-tests.yml`](../../.github/workflows/unit-tests.yml)                   | push on any branch, pull request, manual   | `unit-tests`       | `pnpm typecheck`, then `pnpm test:run`                                                       | 24   |
| `backend integration`    | [`backend-integration.yml`](../../.github/workflows/backend-integration.yml) | push on any branch, pull request, manual   | `backend-gpac`     | bundles the server, starts GPAC in Docker, runs each scenario of `server/tests/integration/` | 22   |
| `promote staging`        | [`promote-staging.yml`](../../.github/workflows/promote-staging.yml)         | both test workflows completed on `staging` | `promote`          | fast-forwards `master` to the `staging` SHA when both are green                              | —    |
| `build and copy to gpac` | [`build_and_gpac_pr.yml`](../../.github/workflows/build_and_gpac_pr.yml)     | push on `release`, manual                  | `build-and-deploy` | `pnpm build`, then opens a pull request on `gpac/gpac`                                       | 24   |

### unit tests

Installs dependencies with `--frozen-lockfile`, so a `pnpm-lock.yaml` out of sync with
`package.json` fails the job. A new push on the same branch cancels the run in progress.

### backend integration

Bundles `server/server.js` with esbuild into `ci/server.js`, leaving the GPAC modules (`gpaccore`,
`std`, `os`) external. It then starts GPAC from the `gpac/ubuntu:latest` image, which follows GPAC
nightly builds, so a GPAC change can turn this job red without any change in this repository.

| Port | GPAC instance            | Used by                                                                                   |
| ---- | ------------------------ | ----------------------------------------------------------------------------------------- |
| 6390 | `avgen` test source      | monitor config, filter graph, session and CPU stats, filter stats, logs, client isolation |
| 6391 | same, with `-rmt-log`    | history recording                                                                         |
| 6392 | `avgen` encoded to H.264 | preview                                                                                   |

Each scenario is one workflow step with its own `timeout`. The last step, `GPAC diagnostics`,
always runs: it prints `gpac -version` and the logs of each container, then removes them.

### promote staging

Disabled in the GitHub interface; the file is kept. The workflow pushes with the token GitHub
Actions provides, and that token cannot be added to the exceptions of the branch rules below, so
its push to `master` would be refused. Promotion is done by hand instead (see below).

### build and copy to gpac

Runs no tests: `release` accepts only a SHA whose `unit-tests` and `backend-gpac` checks are already
green. For a promoted commit they ran on `staging`; for a merged pull request, on `master` after the
merge. It copies the build output (`release/index.html`, `release/server.js`) to `share/scripts/rmt/` of
`gpac/gpac` on a new branch `gpac-monitor-<short sha>`, then opens a pull request against `master`
of `gpac/gpac`. If the build output did not change, it opens nothing.

## Branches

The public repository `gpac/gpac_monitor` holds three branches only: `staging`, `master` and
`release`. Work branches stay in your own clone or fork.

| Rule                                             | `staging`                               | `master`                  | `release`                 |
| ------------------------------------------------ | --------------------------------------- | ------------------------- | ------------------------- |
| Update                                           | repository and organization admins only | admins only               | admins only               |
| Force push, deletion                             | admins only                             | nobody, admins included   | nobody, admins included   |
| `unit-tests` and `backend-gpac` green on the SHA | —                                       | required, admins included | required, admins included |
| Pull request required                            | no                                      | no                        | no                        |

A check result belongs to a SHA, not to a branch. A push to `master` or `release` is accepted only
if that exact SHA already has green checks. A SHA that is red, or was never tested, is refused with
`GH013`. There are two ways to reach `master`: an admin promotes a SHA tested on `staging`, or an
admin merges a pull request whose checks are green.

Pushing to `master` or `release` also runs both test workflows again on the same SHA. These new
runs do not hold back `build and copy to gpac`: the check that matters happened before the push.

## Merge a pull request

Contributors cannot push to `staging`: they open a pull request against `master` from their fork.

1. `unit tests` and `backend integration` run on the pull request. They test the pull request merged
   into the current `master`, not the branch alone.
2. When both are green, an admin merges with the GitHub button. Only admins can update `master`.
3. The merge creates a new SHA on `master`, and the push runs both workflows on it. Wait for them
   to be green before pushing that SHA to `release`, or the push is refused.

## Promote a commit

The commands below call the remote that points to `github.com/gpac/gpac_monitor` `github`.

1. Push your `master` to `staging`: `git push github master:staging`.
2. Wait for `unit tests` and `backend integration` to be green on that SHA (Actions tab).
3. Push the tested SHA, not your local `master`:
   `git fetch github`, then `git push github github/staging:refs/heads/master`.
4. Check that both branches point to the same SHA:
   `git ls-remote github refs/heads/staging refs/heads/master`.
5. To release, `git push github master:release` (fast-forward, never `--force`). This starts
   `build and copy to gpac`.

A push refused as non fast-forward means the remote branch moved: fetch and look before anything
else.

## What can I break?

- **Lockfile.** Changing a dependency in `package.json` without updating `pnpm-lock.yaml` fails
  `unit tests` and `backend integration` at install (`--frozen-lockfile`), so the SHA can reach
  neither `master` nor `release`.
- **Server imports.** A new GPAC module imported by `server/` must be added to the esbuild
  `--external` list of `backend-integration.yml`, or the bundle step fails.
- **Scenario names.** A file named `*.test.*` under `server/tests/integration/` is picked up by
  Vitest in `unit tests`, where GPAC does not exist.
- **Node version.** `unit tests` and `build and copy to gpac` run Node 24, `backend integration`
  Node 22. Keep the first two on the same version: the build does not run on ordinary pushes, so the
  unit tests can reveal earlier a dependency that no longer supports that version.
- **Build output.** `build and copy to gpac` ships whatever `pnpm build` writes to `release/`; a
  change in the output file names leaves the pull request on `gpac/gpac` incomplete.
