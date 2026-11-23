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

| Layer            | Folder                                                               | Role                                                                                                                                                                                               |
| ---------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GPAC-side server | [`server/`](../../server/)                                           | Runs inside GPAC, not Node.js. One client object per WebSocket connection; collects graph, stats, logs; records sessions; serves recorded files.                                                   |
| Transport        | [`src/services/ws/`](../../src/services/ws/)                         | WebSocket connection, message parsing (in a worker when available), message types, protocol version check.                                                                                         |
| Live service     | [`src/services/gpacService/`](../../src/services/gpacService/)       | One handler per message type, connection state, subscriptions. [`liveAdapter/storeIntegration.ts`](../../src/services/gpacService/liveAdapter/storeIntegration.ts) writes into the store.          |
| History service  | [`src/services/historyService/`](../../src/services/historyService/) | Loads a recorded session, plays its events on a timeline, seeks. [`HistoryAdapter`](../../src/services/historyService/integration/historyAdapter.ts) is the only place that writes into the store. |
| Mode             | [`src/services/dataSource/`](../../src/services/dataSource/)         | Decides once, at page load, whether the tab is Live or History. Read through [`useDataMode`](../../src/shared/hooks/data/useDataMode.ts).                                                          |
| Store            | [`src/shared/store/`](../../src/shared/store/)                       | Redux slices, actions and selectors shared by both modes.                                                                                                                                          |
| UI               | [`src/components/`](../../src/components/)                           | Layout, widget registry, one folder per widget under `views/`. No business logic.                                                                                                                  |
| Workers          | [`src/workers/`](../../src/workers/)                                 | Heavy work off the main thread: log and filter-stats parsing, preview decoding.                                                                                                                    |
| Utilities        | [`src/utils/`](../../src/utils/)                                     | Pure functions: formatting, charts, graph building, status parsing.                                                                                                                                |

## Live and History share one store

Both modes write into the same Redux store with the same actions. A widget reads the store through
selectors and does not know where the data came from. Rendering, charts and selectors are
therefore written once.

Two Live flows do not go through the store today:

| Data                   | Live                                                                                                                                                 | History                                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| CPU and memory chart   | WebSocket subscription → current values → points built by the chart itself in [`useChartData`](../../src/components/views/cpu/hooks/useChartData.ts) | Redux store, read by [`CpuMemoryChartUplot`](../../src/components/views/cpu/components/CpuMemoryChartUplot.tsx) |
| Filter argument values | WebSocket subscription → local state of [`useFilterArgsSubscription`](../../src/components/filters-args/hooks/useFilterArgsSubscription.ts)          | Redux store                                                                                                     |

For these, the component or hook picks the Live or History source according to the mode.

Live and History never run in the same tab. The **History** button in the header opens the current
URL with `?mode=history` in a new tab. That tab has its own store and its own WebSocket connection,
with no synchronisation between tabs: a replay cannot alter the Live view.

## Who owns what

| Information                                          | Owner                                                                                                                                                     |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Graph, filter and session stats, statuses, logs      | Redux store, written by `storeIntegration.ts` (Live) or `HistoryAdapter` (History)                                                                        |
| CPU chart points, filter argument values (Live only) | The CPU chart component; the subscribing arguments hook                                                                                                   |
| Current mode                                         | [`DataSourceContext`](../../src/services/dataSource/DataSourceContext.tsx), from the page URL                                                             |
| A recorded session                                   | Its files on disk, written by the GPAC-side server only                                                                                                   |
| Protocol version                                     | [`src/services/ws/protocolVersion.ts`](../../src/services/ws/protocolVersion.ts) and [`server/config/live.config.js`](../../server/config/live.config.js) |

Read from the owner. A copy (a local cache, a field mirroring the store) stays correct only until
the original is reset.

## One screen, five widgets

The application has a single screen and no router. The dashboard is a grid of widgets declared in
[`src/components/widget/registry.ts`](../../src/components/widget/registry.ts): `Session Filters`,
`Pipeline Graph`, `System Metrics`, `System Logs` and `Previews`. Each one maps to a folder under
[`src/components/views/`](../../src/components/views/).

The header, the session picker, the sidebar and the History timeline sit outside the grid. They are
mounted directly in
[`DashboardLayout.tsx`](../../src/components/layout/header/DashboardLayout.tsx).

## What can I break?

- **The WebSocket contract.** A message is produced in `server/` and consumed in `src/`. Change both
  sides in the same change, and bump the protocol version on both sides together.
- **A shared Redux action.** An action dispatched by both `storeIntegration.ts` and `HistoryAdapter`
  changes Live and History at once. Check both callers.
- **The recording format.** Sessions recorded before your change are still replayed by the
  History tab. A new field must be optional on the reading side.
- **The server runtime.** `server/` runs in GPAC's QuickJS, not Node.js: no npm packages, no `fs`,
  no `process`. GPAC provides the I/O modules.
- **Reconnection.** There is no automatic reconnection. After a lost connection, the user clicks
  `Retry`.
