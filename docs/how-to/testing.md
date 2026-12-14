# Run and add tests

This page shows how to run the tests of GPAC Monitor and where to add a new one. It covers the
unit tests, which run without GPAC, and the backend integration tests, which run the server inside
a real GPAC session. For what each layer does, see the [architecture overview](../architecture/overview.md);
for when CI runs these tests, see [CI and branches](../reference/ci.md).

## Which tests exist

A unit test file is named `*.test.*` (`.ts`, `.tsx` or `.js`): Vitest runs every file with this
name, under `src/` and `server/` alike.

| Kind                      | Where                                  | Runs with | Needs GPAC                   | CI workflow           |
| ------------------------- | -------------------------------------- | --------- | ---------------------------- | --------------------- |
| Front-end unit tests      | `src/`, mostly in `__tests__/` folders | Vitest    | No                           | `unit tests`          |
| Server unit tests         | `server/`, next to the file they test  | Vitest    | No, GPAC modules are stubbed | `unit tests`          |
| Backend integration tests | `server/tests/integration/*.mjs`       | Node      | Yes, in Docker               | `backend integration` |

### Server unit test or integration test?

Both test the server, at two levels that prove different things.

- A **server unit test** runs the server's JavaScript in Vitest, with the GPAC modules replaced by
  stubs. It proves the logic of the code: how a payload is built, how the History writer rotates
  its files, what happens when a GPAC binding is missing. It is fast, and it can reproduce cases
  that are hard to get from a real GPAC, such as a truncated file or an older GPAC binary.
- A **backend integration test** loads the bundled server into a real GPAC session and talks to it
  over a real WebSocket, as the browser does. It proves what a stub cannot: that GPAC calls the
  server, returns the data the server expects, and that the messages reach the client.

Choose by what the behavior depends on. Logic that only depends on its inputs gets a unit test.
Behavior that depends on GPAC itself (a filter, a PID property, a log, the session lifecycle) needs
an integration test: a stub only returns what the test author believed GPAC returns.

## Prerequisites

- Project dependencies installed with `pnpm install`, as in the [Quick Start](../../README.md#quick-start).
- Node 22 or 24, as in the [Quick Start](../../README.md#quick-start). On Node 26,
  `window.localStorage` is `undefined` in the test environment and the tests that use it fail.
- For the integration tests only: [Docker](https://docs.docker.com/get-docker/) and
  [act](https://github.com/nektos/act), which runs a GitHub Actions job on your machine.

## Unit tests

### Run them

```bash
pnpm test:run                                 # every unit test, once
pnpm test:run src/shared/store/slices/logs    # only the tests under one folder or file
pnpm test                                     # watch mode: reruns on each change
```

Run `pnpm typecheck` as well before you push: Vitest does not check types, and a type error in a
file without tests goes unnoticed by the tests.

### How the test environment is set up

[`vitest.config.ts`](../../vitest.config.ts) sets the environment for every test file:

- **jsdom**: tests run in a simulated browser, so React components and hooks can render.
- **[`src/test/setup.ts`](../../src/test/setup.ts)** runs before each file. It replaces a few
  modules for all tests (the widget registry, the widget icons and `gpacService`) and gives jsdom
  the browser APIs it lacks (`WebSocket`, `ResizeObserver`, `matchMedia`). A test that needs the
  real version of one of these modules must undo the mock itself.
- **Aliases**: `@/` points to `src/`. The GPAC modules the server imports (`gpaccore`, `std`, `os`)
  point to small stubs in [`src/test/stubs/`](../../src/test/stubs/). This is why server code runs
  in Vitest without GPAC. A stub returns empty values; a test that needs a value sets it on the
  stub object and removes it afterwards (see `buildMonitorConfigPayload.test.js`).

### Add a unit test

1. Name the file `*.test.*` and put it next to the code it tests: in the nearest `__tests__/`
   folder under `src/`, beside the file under `server/`. Vitest finds it; nothing to register.
2. Test an observable behavior: a reducer's resulting state, a selector's output, a function's
   return value. A test that only checks that a function was called breaks on every refactor and
   proves little.
3. Build inputs from real data: a message recorded from GPAC, trimmed to what the test needs,
   rather than invented values.
4. For a WebSocket message shared by the server and the front end, use the golden fixture in
   [`src/services/ws/__tests__/fixtures/`](../../src/services/ws/__tests__/fixtures/). The same
   file is read by the server test that builds the message and by the front-end test that parses
   it, so a change of shape on one side fails a test on the other.

Expected result: `pnpm test:run` lists your test as passed. Check that it fails when you break the
behavior it protects; a test that cannot fail protects nothing.

## Backend integration tests

### What a scenario does

Each scenario is a standalone Node script. It opens a WebSocket to the server running in a GPAC
session, sends one or more requests, checks the replies, then exits with code `0` on success or `1`
with a message on failure. Live scenarios wait for `monitor_config` (the first message every client
receives) before their first request; `historyRecording` sends `list_sessions` as soon as the
socket is open.
[`logs.mjs`](../../server/tests/integration/logs.mjs) is a short example: it subscribes to filter
debug logs and waits for a `log_batch` that contains one.

CI starts three GPAC sessions, each on its own port, from the bundled server:

| Port   | GPAC session                              | Scenarios                                                                                     |
| ------ | ----------------------------------------- | --------------------------------------------------------------------------------------------- |
| `6390` | test source (`avgen`), real-time          | `monitorConfig`, `getAllFilters`, `sessionCpuStats`, `filterStats`, `logs`, `clientIsolation` |
| `6391` | same, with history recording (`-rmt-log`) | `historyRecording`                                                                            |
| `6392` | test source encoded in H.264              | `preview`                                                                                     |

The GPAC image is `gpac/ubuntu:latest`, built from the GPAC development branch. A change in GPAC
can therefore make a scenario fail without any change in this repository: read the
`GPAC diagnostics` step of the job, which prints `gpac -version` and the GPAC logs.

### Run them locally

```bash
act push -j backend-gpac -b
```

act runs the `backend-gpac` job of
[`.github/workflows/backend-integration.yml`](../../.github/workflows/backend-integration.yml): it
bundles the server with esbuild, starts the GPAC containers and runs every scenario, in the same
order as CI. `-b` mounts your working copy into the job instead of copying it, so the GPAC
containers, started by your Docker, find the bundled server. The first run downloads the images.

Expected result: every step ends with a success mark and the job succeeds.

### Add a scenario

1. Copy a short scenario such as `logs.mjs` to `server/tests/integration/<name>.mjs`.
2. Keep the rules every scenario follows:
   - Node 22 or later, no npm dependency: Node's built-in `WebSocket` only.
   - Do not name it `*.test.*`, or Vitest would try to run it without GPAC.
   - In a Live scenario, send nothing before `monitor_config` has arrived.
   - Bound every wait with a timeout (`5000` ms per reply in most scenarios).
   - Retry only to absorb a startup delay, always under a deadline: GPAC accepts connections before
     the server is loaded, so the first scenarios on a fresh session retry the connection, and
     `historyRecording` asks `list_sessions` again until a recorded session appears. Never retry
     a request whose reply is wrong.
   - Use only messages the protocol already has: see the
     [WebSocket protocol](../reference/websocket-protocol.md). Never add a message just for a test.
3. Add one step to `backend-integration.yml` that runs the script with `timeout` and `node`, after
   the step that starts the GPAC session it needs. If it needs another GPAC command line, add a
   container on a new port, and remove it in the `GPAC diagnostics` step.
4. Check that the scenario fails when the behavior is broken, then passes.

Expected result: `act push -j backend-gpac -b` shows the new step, and it passes.
