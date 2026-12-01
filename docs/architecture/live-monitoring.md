# Live monitoring

This page follows each Live data flow from the GPAC session to the widget that shows it: the
connection, the graph, statistics, logs and filter arguments. It is for developers who change one
of these flows and need to know where its logic lives and what it can break. Read the
[architecture overview](overview.md) first.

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

| Status         | Set when                                                     | Search            |
| -------------- | ------------------------------------------------------------ | ----------------- |
| `CONNECTING`   | `load` starts and the socket is not open                     | `load`            |
| `CONNECTED`    | the socket opens; the same handler sends `get_all_filters`   | `addConnectHandler` |
| `ERROR`        | the socket never opens                                       | `load`            |
| `DISCONNECTED` | an open socket closes                                        | `addDisconnectHandler` |

The client never reconnects automatically. After an error, the graph shows a **Retry** button
([`useGraphConnectionError.ts`](../../src/components/views/graph/hooks/connection/useGraphConnectionError.ts)).
`retry` clears the session data in the store, then calls `ready` again. A failed `ready` has
already dropped its promise, so this call opens a new socket.

### First message from the server

When a client connects, [`server/server.js`](../../server/server.js) (search
`sys.rmt_on_new_client`) creates a `JSClient`, adds it to `all_clients`, and sends `monitor_config`
right away. The client stores the stats intervals and the protocol version from it. If the
protocol versions do not match, it shows a warning
([`baseMessageHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts),
`case 'monitor_config'`).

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

| Slice                                                                               | What it does with the new graph                 |
| ----------------------------------------------------------------------------------- | ----------------------------------------------- |
| [`graphSlice.ts`](../../src/shared/store/slices/graphSlice.ts)                      | stores the filters and rebuilds the graph nodes |
| [`monitoredFilterSlice.ts`](../../src/shared/store/slices/monitoredFilterSlice.ts)  | drops selected PIDs whose filter is gone        |
| [`logs.slice.ts`](../../src/shared/store/slices/logs/logs.slice.ts)                 | drops alerts of filters that are gone           |
| [`widgetsSlice.ts`](../../src/shared/store/widgets/widgetsSlice.ts)                 | drops views of filters that are gone            |

Each filter also carries its status text. The handler parses only the statuses that changed and
stores them with `setParsedStatuses`.
