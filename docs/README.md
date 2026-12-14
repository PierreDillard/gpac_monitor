# GPAC Monitor developer documentation

Documentation for developers who want to understand or modify GPAC Monitor. For installation and
usage, see the [project README](../README.md).

## Architecture

- [Architecture overview](architecture/overview.md) — the whole system in one picture, its layers,
  who owns which data, and what a change can break. Start here.
- [Live monitoring](architecture/live-monitoring.md) — each Live data flow from the GPAC session
  to the widget: connection, graph, statistics, logs and filter arguments, and what a change to
  them can break.
- [History recording and replay](architecture/history-replay.md) — how the server records a
  session on disk, the on-disk format, and how the History tab loads, plays and seeks it.
- [Server architecture](architecture/server.md) — the GPAC-side server: what runs it, who owns
  which state, how a request reaches its handler, when the server does work, which GPAC versions
  it works with, and what a change can break.

## How-to

- [Run and add tests](how-to/testing.md) — unit tests with Vitest and backend integration tests
  against a real GPAC: how to run them and where to add a new one.
- [Add a chart](how-to/add-chart.md) — add a chart to the view of a filter from data already in
  the store, and add a new metric that Live and History both fill.
- [Add a widget](how-to/add-widget.md) — add a tile to the dashboard: declare its type, write the
  component, register it, and choose whether it works in History.
- [Generate and update the API reference](how-to/api-reference.md) — build and browse the front-end
  API reference, and keep its comments true when the code changes.

## Reference

- [WebSocket protocol](reference/websocket-protocol.md) — every message between the GPAC-side
  server and the browser: requests, responses and binary preview frames, with the
  file that sends and the file that receives each one.
- [Shared hooks](reference/hooks.md) — the React hooks any part of the front end can use, grouped by
  need.
- [CI and branches](reference/ci.md) — what each GitHub Actions workflow runs, the branch rules of
  the public repository, and the path a commit takes to a release.
