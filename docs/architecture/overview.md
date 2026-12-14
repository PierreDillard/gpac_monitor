# Architecture overview

This page explains how GPAC Monitor is put together: where each piece of logic lives, how data
travels from a running GPAC session to the screen, and what a change can break. Read it before
any other page.

## The whole system in one picture

```mermaid
flowchart LR
  subgraph GPAC["GPAC process"]
    FS["Filter session"] --> SRV["server/server.js<br/>QuickJS script (-rmt-path)"]
    SRV -->|"-rmt-log"| REC["HistoryCollector"]
    REC --> DISK[("Session directory<br/>snapshot, chunks, checkpoints")]
    DISK --> SRV
  end

  SRV <-->|"WebSocket<br/>live messages"| LIVE["gpacService<br/>(Live tab)"]
  SRV -->|"WebSocket<br/>list_sessions, read_file"| HIST["historyService<br/>(History tab)"]
  LOCAL[("Session folder<br/>picked in the browser")] --> HIST

  LIVE --> STORE[("Redux store")]
  LIVE -.->|"subscriptions"| HOOKS["Widget hooks"]
  HIST --> STORE
  STORE --> HOOKS --> UI["Widgets"]
```

- **Collect.** GPAC loads [`server/server.js`](../../server/server.js) into its embedded QuickJS
  runtime. The script reads the filter graph, statistics and logs from the GPAC session.
- **Transport.** The script sends them to the browser over a WebSocket, as JSON messages plus a
  few binary ones (video previews).
- **Store.** With `-rmt-log=<dir>`, the same script also records the session on disk. The browser
  never writes these files.
- **Display.** The Live tab shows the running session. The History tab replays a recorded one,
  either read from the GPAC host over WebSocket or from a folder picked in the browser.

## Layers

| Layer            | Folder                                                               | Role                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GPAC-side server | [`server/`](../../server/)                                           | Runs inside GPAC, not Node.js. One client object per WebSocket connection; collects graph, stats, logs; records sessions; serves recorded files.                                                                                                                                                                                                                                                                               |
| Transport        | [`src/services/ws/`](../../src/services/ws/)                         | WebSocket connection, message parsing (in a worker when available), message types, protocol version check.                                                                                                                                                                                                                                                                                                                     |
| Live service     | [`src/services/gpacService/`](../../src/services/gpacService/)       | One handler per message type, connection state, subscriptions; talks to the server through [`GpacTransport`](../../src/services/gpacService/GpacTransport.ts). [`liveAdapter/storeIntegration.ts`](../../src/services/gpacService/liveAdapter/storeIntegration.ts) is the only file of the service that writes into the store (see [How the Live service is organized](live-monitoring.md#how-the-live-service-is-organized)). |
| History service  | [`src/services/historyService/`](../../src/services/historyService/) | Loads a recorded session, plays its events on a timeline, seeks. [`HistoryAdapter`](../../src/services/historyService/integration/historyAdapter.ts) is the only place that writes into the store.                                                                                                                                                                                                                             |
| Mode             | [`src/services/dataSource/`](../../src/services/dataSource/)         | Decides once, at page load, whether the tab is Live or History. Read through [`useDataMode`](../../src/shared/hooks/data/useDataMode.ts).                                                                                                                                                                                                                                                                                      |
| Store            | [`src/shared/store/`](../../src/shared/store/)                       | Redux slices, actions and selectors shared by both modes.                                                                                                                                                                                                                                                                                                                                                                      |
| UI               | [`src/components/`](../../src/components/)                           | Layout, widget registry, one folder per widget under `views/`. No business logic.                                                                                                                                                                                                                                                                                                                                              |
| Workers          | [`src/workers/`](../../src/workers/)                                 | Heavy work off the main thread: preview decoding.                                                                                                                                                                                                                                                                                                                                                                              |
| Utilities        | [`src/utils/`](../../src/utils/)                                     | Pure functions: formatting, charts, graph building, status parsing.                                                                                                                                                                                                                                                                                                                                                            |

## Live and History share one store

Both modes write into the same Redux store with the same actions. A widget reads the store through
selectors and does not know where the data came from. Rendering, charts and selectors are
therefore written once.

Live and History never run in the same tab. The **History** button in the header opens the current
URL with `?mode=history` in a new tab. That tab has its own store and its own WebSocket connection,
with no synchronisation between tabs: a replay cannot alter the Live view.

## Who owns what

| Information                                                                             | Owner                                                                                                                                                     |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Graph, filter and session stats, CPU and memory stats, statuses, logs, filter arguments | Redux store, written by `storeIntegration.ts` (Live) or `HistoryAdapter` (History)                                                                        |
| Current mode                                                                            | [`DataSourceContext`](../../src/services/dataSource/DataSourceContext.tsx), from the page URL                                                             |
| A recorded session                                                                      | Its files on disk, written by the GPAC-side server only                                                                                                   |
| Protocol version                                                                        | [`src/services/ws/protocolVersion.ts`](../../src/services/ws/protocolVersion.ts) and [`server/config/live.config.js`](../../server/config/live.config.js) |

Read from the owner. A copy (a local cache, a field mirroring the store) stays correct only until
the original is reset.

## One screen, five widgets

The application has a single screen and no router. The dashboard is a grid of widgets declared in
[`src/components/widget/registry.ts`](../../src/components/widget/registry.ts). Each one lives in
its own folder under [`src/components/views/`](../../src/components/views/). The folder name is not
always the widget title:

| Widget          | Folder                                                              | Entry component          |
| --------------- | ------------------------------------------------------------------- | ------------------------ |
| Session Filters | [`views/stats-session/`](../../src/components/views/stats-session/) | `session-overview/entry` |
| Pipeline Graph  | [`views/graph/`](../../src/components/views/graph/)                 | `GraphMonitor`           |
| System Metrics  | [`views/cpu/`](../../src/components/views/cpu/)                     | `MetricsMonitor`         |
| System Logs     | [`views/logs/`](../../src/components/views/logs/)                   | `LogsMonitor`            |
| Previews        | [`views/previews/`](../../src/components/views/previews/)           | `PreviewsMonitor`        |

Hooks used by a single widget sit in its folder, under `hooks/`. Hooks shared by several widgets sit
in [`src/shared/hooks/`](../../src/shared/hooks/).

The header, the session picker, the sidebar and the History timeline sit outside the grid. They are
mounted directly in
[`DashboardLayout.tsx`](../../src/components/layout/header/DashboardLayout.tsx). The sidebar
content (filter arguments, PID properties) lives in
[`src/components/filters-args/`](../../src/components/filters-args/) and
[`src/components/ipid-properties/`](../../src/components/ipid-properties/); the session picker and
the timeline live in [`src/components/history/`](../../src/components/history/).

## What can I break?

- **The WebSocket contract.** A message is produced in `server/` and consumed in `src/`. Change both
  sides in the same change, and bump the protocol version on both sides together. Every message is
  listed in the [WebSocket protocol reference](../reference/websocket-protocol.md).
- **A shared Redux action.** An action dispatched by both `storeIntegration.ts` and `HistoryAdapter`
  changes Live and History at once. Check both callers.
- **The recording format.** Sessions recorded before your change are still replayed by the
  History tab. A new field must be optional on the reading side. See
  [History recording and replay](history-replay.md#what-can-i-break).
- **The server runtime.** `server/` runs in GPAC's QuickJS, not Node.js: no npm packages, no `fs`,
  no `process`. GPAC provides the I/O modules.
- **Reconnection.** There is no automatic reconnection. After a lost connection, the user clicks
  `Retry`.
