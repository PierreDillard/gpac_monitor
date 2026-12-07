# Live monitoring

This page follows each Live data flow from the GPAC session to the widget that shows it: the
connection, the graph, statistics, logs and filter arguments. It is for developers who change one
of these flows and need to know where its logic lives and what it can break. Read the
[architecture overview](overview.md) first.

## What happens when the Live tab opens

```mermaid
sequenceDiagram
  participant W as Widgets of the layout
  participant S as gpacService
  participant ST as Redux store
  participant SRV as server/server.js

  W->>S: ready(address), only the first call opens the WebSocket
  SRV-->>S: monitor_config (first message, sent as soon as the client connects)
  S->>SRV: get_all_filters
  S->>ST: status CONNECTED
  SRV-->>S: filters
  S->>ST: filtersUpdated
  ST-->>W: widgets are ready
  W->>S: subscribe (System Metrics, Session Filters, System Logs)
  S->>SRV: subscribe_cpu_stats, subscribe_session, subscribe_logs
  loop at each interval
    SRV-->>S: cpu_stats, session_stats, log_batch
    S->>ST: store writes
  end
  Note over W: a widget closes
  W->>S: unsubscribe
  S->>SRV: unsubscribe_* 100 ms after the last subscriber
  Note over S,SRV: logs stay subscribed for the whole connection
```

With the [default layout](../../src/shared/store/widgets/layoutPresets.ts) (search `DEFAULT_LAYOUT`),
four widgets mount together: System Metrics, Session Filters, Pipeline Graph and System Logs.
Previews is not in it. Each Live hook waits until the store says the connection is ready, then
subscribes. Pipeline Graph subscribes to nothing: the graph comes from
`get_all_filters` and the later `filters` broadcasts. Filter arguments are a one-off request, not a
subscription. The sections below follow each flow.

## How the Live service is organized

[`gpacService`](../../src/services/gpacService/gpacService.ts) is a single object for the whole
tab, created when the module is imported. Live hooks call it; it never imports a widget. Its
constructor builds every part once and hands each one what it needs.

```mermaid
flowchart LR
  H["Live hooks"] -->|"ready, subscribe,<br/>updateFilterArg, preview"| S["gpacService"]
  S --> CM["ConnectionManager"]
  CM -->|"connect"| T["GpacTransport<br/>(WebSocketBase)"]
  S -->|"send"| T
  T -->|"each JSON message"| MH["BaseMessageHandler"]
  T -->|"PVWC frames (preview)"| FH
  MH --> FH["feature handlers"]
  FH -->|"subscribe_*, unsubscribe_*,<br/>one-off requests"| S
  MH -->|"callbacks"| SI["storeIntegration.ts"]
  FH -->|"callbacks (logs)"| SI
  CM -->|"callbacks (loading, error)"| SI
  SI -->|"dispatch"| ST["Redux store"]
  S -->|"onConnectionStatusChange"| CS["useConnectionStatusSync"]
  CS -->|"connection status"| ST
```

| Location                                                                                                                                    | Role                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`gpacService.ts`](../../src/services/gpacService/gpacService.ts)                                                                           | The object hooks call. Builds the parts below; exposes `ready`, `subscribe`, filter argument and preview methods.                                                 |
| [`service/`](../../src/services/gpacService/service/)                                                                                       | The methods of `gpacService`, one file per concern: connection, initialization, messaging, subscriptions, filters.                                                |
| [`GpacTransport.ts`](../../src/services/gpacService/GpacTransport.ts)                                                                       | The transport contract the service depends on. [`WebSocketBase`](../../src/services/ws/WebSocketBase.ts) implements it; a test passes a fake to `getInstance`.    |
| [`infrastructure/connectionManager.ts`](../../src/services/gpacService/infrastructure/connectionManager.ts)                                 | One connection attempt at a time; reports loading and a lost connection. No automatic reconnection.                                                               |
| [`infrastructure/messageHandler/baseMessageHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts) | Receives every JSON message and routes it by name (search `processGpacMessage`).                                                                                  |
| [`infrastructure/messageHandler/`](../../src/services/gpacService/infrastructure/messageHandler/) `*Handler.ts`                             | One per feature: sends `subscribe_*` / `unsubscribe_*` or a one-off request (filter arguments, command line).                                                     |
| [`infrastructure/messageHandler/preview/`](../../src/services/gpacService/infrastructure/messageHandler/preview/)                           | PID preview: requests the stream, receives binary frames straight from the transport, decodes them in a worker. Reads one setting from the store, writes nothing. |
| [`liveAdapter/storeIntegration.ts`](../../src/services/gpacService/liveAdapter/storeIntegration.ts)                                         | The only file of the service that writes into the store. Each callback becomes one or more store actions.                                                         |

The connection status is the one store value the service does not write itself: it reports each
change through `onConnectionStatusChange`, and a hook writes it (see
[What "ready" means](#what-ready-means)).

## How the Live tab connects

The store holds one connection at a time, the active connection: an address and a status
([`connectionsSlice.ts`](../../src/shared/store/slices/connectionsSlice.ts)). A tab monitors one
GPAC session. When the active address changes, the page reloads and starts from an empty store
([`connectionsReloadListener.ts`](../../src/shared/store/slices/connectionsReloadListener.ts)).
To monitor several GPAC instances, open several tabs.

Every Live data hook calls
[`useServiceReady`](../../src/shared/hooks/connection/useServiceReady.ts). Its effect calls
`gpacService.ready(address)`. Many widgets mount together, but only the first call opens the
WebSocket:

- `ready` keeps one pending promise and returns it to every caller
  ([`service.connection.ts`](../../src/services/gpacService/service/service.connection.ts)).
- `ConnectionManager.connect` returns the attempt already in progress, if any
  ([`connectionManager.ts`](../../src/services/gpacService/infrastructure/connectionManager.ts),
  search `connectAttempt`).

In History mode, `useServiceReady` does nothing. History must never open the Live WebSocket: the
server registers every client and broadcasts Live graph updates to all of them.

### What "ready" means

A widget is ready when the active connection status in the store is `CONNECTED`. This status is
the only source of truth. The service reports each change through
`gpacService.onConnectionStatusChange`, and
[`useConnectionStatusSync`](../../src/shared/hooks/connection/useConnectionStatusSync.ts) writes it
to the store.

All statuses are set in
[`service.initialization.ts`](../../src/services/gpacService/service/service.initialization.ts).

| Status         | Set when                                                   | Search                 |
| -------------- | ---------------------------------------------------------- | ---------------------- |
| `CONNECTING`   | `load` starts and the socket is not open                   | `load`                 |
| `CONNECTED`    | the socket opens; the same handler sends `get_all_filters` | `addConnectHandler`    |
| `ERROR`        | the socket never opens                                     | `load`                 |
| `DISCONNECTED` | an open socket closes                                      | `addDisconnectHandler` |

The client never reconnects automatically. After an error, the graph shows a **Retry** button
([`useGraphConnectionError.ts`](../../src/components/views/graph/hooks/connection/useGraphConnectionError.ts)).
`retry` clears the session data in the store, then calls `ready` again. A failed `ready` has
already dropped its promise, so this call opens a new socket.

### First message from the server

When a client connects, GPAC calls `sys.rmt_on_new_client` in
[`server/server.js`](../../server/server.js). The server registers the client and sends
`monitor_config` right away: it is always the first message the client receives.

It gives the client the protocol version, the GPAC version and the statistics intervals. The
client does not answer it and does not wait for it before sending `get_all_filters`. If the
protocol versions do not match, it shows a warning
([`baseMessageHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts),
`case 'monitor_config'`) and keeps the connection open.

## How the graph reaches the store

The server sends the filter graph as a `filters` message, in two cases:

- **On request.** The client sends `get_all_filters` as soon as the socket opens.
  [`FilterManager.js`](../../server/JSClient/Filters/FilterManager.js) (search `sendAllFilters`)
  answers that client only. It caches the serialized message for 100 ms, so several clients
  connecting together share one serialization.
- **On change.** GPAC calls the server when a filter is created or destroyed
  ([`server/server.js`](../../server/server.js), search `set_new_filter_fun` and
  `set_del_filter_fun`). [`GraphManager.js`](../../server/GraphManager.js) waits until no change
  has occurred for 500 ms, or 3 s at most, then sends `filters` to every client, followed by a
  `notification` of type `graph_changed` that the client shows as a toast. The same step records
  the graph for History.

Hidden filters are never sent (`is_hidden_filter`).

On the client, [`baseMessageHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts)
(search `handleFiltersMessage`) passes the list to
[`storeIntegration.ts`](../../src/services/gpacService/liveAdapter/storeIntegration.ts), which
dispatches `filtersUpdated`. This global action
([`globalActions.ts`](../../src/shared/store/actions/globalActions.ts)) is the only way a new
graph enters the store, in Live and in History. Several slices react to it:

| Slice                                                                              | What it does with the new graph                                  |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| [`graphSlice.ts`](../../src/shared/store/slices/graphSlice.ts)                     | stores the filters and rebuilds the graph nodes                  |
| [`monitoredFilterSlice.ts`](../../src/shared/store/slices/monitoredFilterSlice.ts) | drops selected PIDs and Live statistics of filters that are gone |
| [`logs.slice.ts`](../../src/shared/store/slices/logs/logs.slice.ts)                | drops alerts of filters that are gone                            |
| [`widgetsSlice.ts`](../../src/shared/store/widgets/widgetsSlice.ts)                | drops views of filters that are gone                             |

Each filter also carries its status text. The handler parses only the statuses that changed and
stores them with `setParsedStatuses`.

## How statistics reach the store

Three messages carry statistics. The server sends each one only while a widget subscribes to it.

| Message         | Subscribed by                                                              | Content                                                                   | Interval |
| --------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------- |
| `session_stats` | the Dashboard tab of Session Filters (`useSessionStatsLive`)               | counters of every filter, with `is_eos` and `last_ts_sent`                | 1 s      |
| `filter_stats`  | the view of one filter and the PID properties panel (`useFilterStatsLive`) | counters of one filter, with its input and output PIDs (`ipids`, `opids`) | 1 s      |
| `cpu_stats`     | the System Metrics widget (`useCPUStatsLive`)                              | CPU and memory of the GPAC process                                        | 0.5 s    |

The intervals are defined in [`live.config.js`](../../server/config/live.config.js)
(`UPDATE_INTERVALS`) and sent to the client in `monitor_config`. Both filter messages read the same
counters from the GPAC filter object ([`config.js`](../../server/JSClient/config.js), search
`DEFAULT_FILTER_FIELDS` and `FILTER_SUBSCRIPTION_FIELDS`). Only `filter_stats` carries the PIDs.

### On the server

A subscribe message sets a flag on the client's manager:
[`SessionStatsManager.js`](../../server/JSClient/Session/SessionStatsManager.js),
[`FilterManager.js`](../../server/JSClient/Filters/FilterManager.js) (search `subscribeToFilter`,
one entry per filter) and [`CpuStatsManager.js`](../../server/JSClient/Sys/CpuStatsManager.js).
It also starts the shared monitoring loop ([`server/server.js`](../../server/server.js), search
`ensureMonitoringLoop`): a single `session.post_task` that ticks every client. Each manager sends
its message when its interval has elapsed. The serialized message is cached for 50 ms, so clients
ticked together share one serialization. The same loop records History, so it keeps running
without any subscriber.

### On the client

A Live hook calls `gpacService.subscribe` once the service is ready. The handler of each message
keeps track of its subscribers: it sends `subscribe_*` for the first one and, through
[`SubscriptionLifecycle.ts`](../../src/services/utils/SubscriptionLifecycle.ts), `unsubscribe_*`
100 ms after the last one leaves, so a re-render does not drop the subscription. `subscribe` takes
no callback: it starts the stream and returns the function that stops it. Every message goes to
the store, and widgets read the store.

[`storeIntegration.ts`](../../src/services/gpacService/liveAdapter/storeIntegration.ts) writes
each message:

| Message         | Store writes                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------ |
| `session_stats` | `updateSessionStats`, status samples, network points                                             |
| `filter_stats`  | `setLiveFilterStats` (the whole message, by filter), status samples, PID samples, network points |
| `cpu_stats`     | `setSystemStats`                                                                                 |

Both filter messages also carry the status text, stored with `setParsedStatuses` as for the graph.
Before `setLiveFilterStats`, the filter stats handler fills the codec, size and bitrate fields of
each input PID from its `properties`
([`hydrateIpidFields.ts`](../../src/services/utils/hydrateIpidFields.ts)).

### Live and History

In History, nothing subscribes. Replay dispatches the same `updateSessionStats`,
`setParsedStatuses`, `setSystemStats` and sample actions from the recording
([`statsHandler.ts`](../../src/services/historyService/integration/handlers/statsHandler.ts)). The view of one filter reads a different source in each mode
([`useFilterStats.ts`](../../src/components/views/stats-session/hooks/stats/useFilterStats.ts)):

- **Live**: `selectLiveFilterStats`, the last `filter_stats` of this filter.
- **History**: `useFilterStatsHistory` rebuilds the same object from the session stats and the
  PIDs recorded with them (`selectSessionStats`, `selectFilterPids`). History records no
  `filter_stats`.

The two modes read different sources because the server sends different data. In Live, sending
full PIDs of every filter each second to every client would cost GPAC time, since the server runs
on the GPAC thread: only the filter you watch gets them, through `filter_stats`. The recording
cannot know which filter you will open later, so it stores lighter PIDs (`buffer`, `bitrate`,
`stats`) for every filter ([`HistoryCollector.js`](../../server/history/HistoryCollector.js),
search `recordSessionStats`). Live cannot read the session stats either: they freeze while a
filter tab is open (see below).

While a filter tab is open, Session Filters unsubscribes from `session_stats`
([`entry.tsx`](../../src/components/views/stats-session/session-overview/entry.tsx), search
`isDashboardActive`). The session stats in the store then stop changing until the Dashboard tab is
active again; the open filter keeps receiving `filter_stats`.

## How logs reach the store

### On the server

GPAC has one log callback per process, `sys.on_log`.
[`LogHub.js`](../../server/JSClient/Sys/Utils/LogHub.js) owns it and forwards each log entry to
every subscriber. History is the first subscriber: it registers at server start
([`HistoryCollector.js`](../../server/history/HistoryCollector.js), search `startLogCapture`), so
the hub keeps capturing logs for the whole session, with or without clients.

`subscribe_logs` registers the client's
[`LogManager.js`](../../server/JSClient/Sys/LogManager.js) in the hub. The manager collects
entries and sends them as one `log_batch` 50 ms after the first one.

The log level is also global to the process. The first client that subscribes sets it with
`sys.set_logs`. A later client keeps the level already set: the server answers with
`log_config_changed`, which the client ignores. `update_log_level` changes the level for every
client and for the recording, and each subscriber receives `log_config_changed`.

While a `log_batch` is sent, the hub drops new log entries. Sending can itself produce logs; if
they reached other clients, two clients would send logs to each other forever.

### On the client

The Logs widget subscribes in Live only
([`useLogs.ts`](../../src/components/views/logs/hooks/useLogs.ts)), with the level configured in
the store. Unlike statistics, the subscription is never closed: the alert counts need every log
([`service.subscriptions.ts`](../../src/services/gpacService/service/service.subscriptions.ts),
search `SubscriptionType.LOGS`).

Each `log_batch` goes to `WSMessageBatcher`, which merges batches and flushes them at most every
500 ms. [`storeIntegration.ts`](../../src/services/gpacService/liveAdapter/storeIntegration.ts)
then dispatches `appendLogsForAllTools`
([`logs.reducers.buffers.ts`](../../src/shared/store/slices/logs/logs.reducers.buffers.ts)): it
appends each entry to the buffer of its tool, keeps at most 500 entries per tool, and counts
errors, warnings and info messages per filter for the alerts.

When you change a level in the widget,
[`useLogsService.ts`](../../src/components/views/logs/hooks/useLogsService.ts) sends
`update_log_level` only if the new level is more verbose than the one the server already
collects. A less verbose level is applied by filtering in the widget, without a server call.

### Live and History

History replays the recorded `log_batch` events with the same `appendLogsForAllTools`
([`logHandler.ts`](../../src/services/historyService/integration/handlers/logHandler.ts)). The level
at the start of a replay is the one of the GPAC command line; a level change recorded during the
session applies at its timestamp.

## How filter arguments reach the store

The argument values of every filter live in the store
([`filterArgumentSlice.ts`](../../src/shared/store/slices/filterArgumentSlice.ts), `argsByFilter`).
The properties panel reads them with
[`useFilterArgs`](../../src/components/filters-args/hooks/useFilterArgs.ts), in Live and in
History.

### Reading arguments

`filter_args_details` is not a subscription. In Live, `useFilterArgs` sends it once each time the
panel opens on a filter. The server answers that client only with a `details` message holding the
filter's arguments ([`ArgumentHandler.js`](../../server/JSClient/Filters/ArgumentHandler.js),
search `sendDetails`). The client stores them with `hydrateFilterArgs`
([`baseMessageHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts),
search `handleDetailsMessage`), and the hook reads the store again.

The request is sent on every opening, because a filter can rewrite its own arguments without
GPAC reporting a change: for example, `vout` sets `speed` to 0 after a `step` frame.

### Changing an argument

An argument input dispatches the `updateFilterArgument` thunk, which sends `update_arg`. The
server calls `filter.update` and records the change for History (`updateArgument`). It sends no
answer: the `pending` and `success` statuses of the thunk mean that the message was sent, not that
GPAC accepted the value.

### When GPAC reports a change

GPAC calls the server when an argument of a filter changes
([`server/server.js`](../../server/server.js), search `set_filter_arg_updated_fun`). The server
groups the changes in one task, reads the new arguments of each filter (`all_args`), and sends
`filter_arg_updated` with `indexes` and `argsByFilter` to every client. The same step records them
for History.

The client dispatches two actions:

- `markArgUpdated` shows a change badge for 3 s on the graph node, the filter card and the filter
  view ([`FilterChangeBadge.tsx`](../../src/components/common/FilterChangeBadge.tsx),
  [`useFilterChangeStatusLive.ts`](../../src/shared/hooks/filters/filterChangeStatus/useFilterChangeStatusLive.ts));
- `hydrateFilterArgs` replaces the arguments of these filters in the store.

### Live and History

History sends no request. Replay fills the same `argsByFilter` with `hydrateFilterArgs`, from the
snapshot, the checkpoints and the recorded `filter_arg_updated` events, and applies each recorded
`update_arg` with `applyArgUpdate`
([`historyAdapter.ts`](../../src/services/historyService/integration/historyAdapter.ts)).

## What can I break?

- **The Live WebSocket in History.** A new Live hook must wait for `useServiceReady`, which does
  nothing in History. A direct `gpacService` call from History registers one more client on the
  server, and the server sends it every Live graph update.
- **Data outside the store.** `subscribe` returns no data: widgets read the store, which Live and
  History fill with the same actions. A widget that keeps its own copy of server data shows
  nothing in History, where nothing subscribes.
- **Subscription lifetimes.** The 100 ms delay keeps a subscription when a component unmounts and
  mounts again (mostly React StrictMode in development, which mounts each component twice).
  Closing the logs subscription freezes the alert counts in the header.
- **The monitoring loop.** It also records History: do not stop it when the last client leaves.
  Each tick runs on the GPAC thread for every client, so data added there delays the media
  session. This is why full PIDs go only to the filter you watch.
- **The log level and the hub guard.** `update_log_level` changes the level for every client and
  for the recording: a more verbose level costs GPAC time for all of them. Keep the `sending`
  guard of `LogHub.js`: without it, logs produced while sending go to other clients, which send
  them back.
- **Filter arguments.** Do not cache `filter_args_details`: a filter can rewrite an argument
  without GPAC reporting it, and the panel would show an old value.
- **Hidden filters (preview).** Every message that lists filters drops them with
  `is_hidden_filter`. A new one must do the same.
