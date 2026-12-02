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

## Reference

- [WebSocket protocol](reference/websocket-protocol.md) — every message between the GPAC-side
  server and the browser: requests, responses and binary preview frames, with the
  file that sends and the file that receives each one.
