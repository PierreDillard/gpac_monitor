# Server architecture

This page explains the GPAC-side server in [`server/`](../../server/): what runs it, which object
owns which state, how a browser request reaches its handler, when the server does work, and which
GPAC versions it works with. It is for contributors who change a server handler or a recorded
message. Read the [architecture overview](overview.md) first.

## The server in one picture

```mermaid
flowchart LR
  BROWSER["Browser tab"] <-->|"WebSocket"| CLIENT

  subgraph GPAC["GPAC process"]
    SESSION["GPAC session"] --> SERVER["server.js"]
    SERVER --> GRAPH["GraphManager"]
    SERVER --> CLIENT["JSClient<br/>one per connection"]
    GRAPH --> CLIENT
    CLIENT --> MANAGERS["Managers<br/>one per feature"]
    SERVER --> HISTORY["history/<br/>record and read sessions"]
  end

  HISTORY <--> DISK[("Session directory")]
```

- [`server.js`](../../server/server.js) receives the GPAC session events and the new connections.
  It creates one [`JSClient`](../../server/JSClient/index.js) per connection, and each `JSClient`
  holds one manager per feature (filters, session stats, CPU, logs, preview, command line).
- [`GraphManager`](../../server/GraphManager.js) rebuilds the filter graph when it changes and sends
  it to every `JSClient`.
- [`history/`](../../server/history/) records the session on disk when GPAC runs with
  `-rmt-log=<dir>`, and serves the recorded files to the History tab.

## What runs the server

GPAC runs the server in its embedded QuickJS engine when it is started with `-rmt`:

```sh
pnpm build
gpac -i input.mp4 vout -rmt -rmt-path=release/server.js
```

- **Which script runs.** `-rmt` alone runs the server shipped with your GPAC install.
  `-rmt-path=<file>` replaces it with another script; it does not run a second one. Without
  `-rmt`, `-rmt-path` loads nothing and prints no warning.
- **One bundled file.** `pnpm build` bundles every file of `server/` into `release/server.js` with
  esbuild (see the `build` script in [`package.json`](../../package.json)). Edit `server/`, never
  `release/server.js`.
- **Modules, not packages.** The files are ES modules. GPAC provides the filter session as the
  global `session` object. Everything else is imported: `Sys` from `gpaccore` (clock, logs, options,
  new connections), and the QuickJS modules `std` and `os` for file access in `history/`. They take
  the place of Node's `fs` and `process`. There is no npm: a server file imports only other files of
  `server/` and these three modules.

## Who owns what

Server objects are function constructors (`function JSClient(...) { this.cleanup = ... }`), not
classes. New code follows the same pattern.

Some state lives as long as the GPAC session and is shared by every connection:

| Owner                                                         | Holds                                                                                                                                                |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`server.js`](../../server/server.js)                         | The connected clients, the filter list and each filter's `idx`, the session callbacks, the shared monitoring loop and the single `HistoryCollector`. |
| [`GraphManager`](../../server/GraphManager.js)                | The graph version. Waits until the graph stops changing, then sends `filters` to every client and records the graph.                                 |
| [`LogHub`](../../server/JSClient/Sys/Utils/LogHub.js)         | The GPAC log callback (`sys.on_log`), shared by every client's `LogManager` and by `HistoryCollector`.                                               |
| [`CacheManager`](../../server/JSClient/Cache/CacheManager.js) | Serialized messages kept for a few milliseconds, so clients ticked together share one serialization.                                                 |
| [`history/`](../../server/history/)                           | The recording and the read side of recorded sessions. Its modules are listed in [Who writes what](history-replay.md#who-writes-what).                |

The rest lives as long as one connection. Each [`JSClient`](../../server/JSClient/index.js) holds
its socket (`client`) and one manager per feature:

| Manager                                                                       | Feature                                                            | Requests                                                                                         |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| [`MessageHandler`](../../server/JSClient/Messaging/MessageHandler.js)         | Routes the requests of its connection                              | all                                                                                              |
| [`SessionManager`](../../server/JSClient/Session/SessionManager.js)           | Ticks the other managers from the shared loop; sends `session_end` | —                                                                                                |
| [`FilterManager`](../../server/JSClient/Filters/FilterManager.js)             | Filter list, per-filter statistics, arguments, PID data            | `get_all_filters`, `subscribe_filter`, `unsubscribe_filter`, `filter_args_details`, `update_arg` |
| [`SessionStatsManager`](../../server/JSClient/Session/SessionStatsManager.js) | Session statistics                                                 | `subscribe_session`, `unsubscribe_session`                                                       |
| [`CpuStatsManager`](../../server/JSClient/Sys/CpuStatsManager.js)             | CPU and memory                                                     | `subscribe_cpu_stats`, `unsubscribe_cpu_stats`                                                   |
| [`LogManager`](../../server/JSClient/Sys/LogManager.js)                       | Logs and log level                                                 | `subscribe_logs`, `unsubscribe_logs`, `update_log_level`                                         |
| [`PreviewManager`](../../server/JSClient/Preview/PreviewManager.js)           | Video previews                                                     | `start_pid_preview`, `stop_pid_preview`                                                          |
| [`CommandLineManager`](../../server/JSClient/CommandLineManager.js)           | GPAC command line                                                  | `get_command_line`                                                                               |

When the connection closes, `JSClient.cleanup` releases what its managers hold (log subscription,
previews, filter subscriptions), and `server.js` removes the client from its list.

## How a request is routed

A request from the browser is a text frame: `json:` followed by a JSON object whose `message` field
names the request, for example `json:{"message":"subscribe_filter","idx":3}`.

1. GPAC passes the frame to `client.on_data`, set in `server.js`. Binary frames are ignored.
2. The connection's `JSClient` hands it to
   [`MessageHandler.handleMessage`](../../server/JSClient/Messaging/MessageHandler.js).
3. `handleMessage` drops a frame without the `json:` prefix or without a `message` field, then looks
   up `message` in its `handlers` table and calls the matching manager.
4. An unknown `message` is ignored, with no reply. An exception in a handler is caught and logged on
   the GPAC side; the connection stays open.

To add a request, add one entry to `handlers` and the method it calls on a manager. Every request
and reply is listed in the [WebSocket protocol reference](../reference/websocket-protocol.md).

### Reading a recorded session

The History tab reads recorded files from the GPAC host with two requests, `list_sessions` and
`read_file`. Its reader,
[`WsSessionFileReader`](../../src/services/historyService/sessionFileReader/WsSessionFileReader.ts),
opens its own WebSocket connection, so the server gives it its own `JSClient`.

```mermaid
sequenceDiagram
  participant Reader as WsSessionFileReader
  participant Handler as MessageHandler
  participant Files as HistoryFileReader
  Reader->>Handler: json:{"message":"read_file","sessionId":…,"file":…}
  Handler->>Files: readFile(sessionId, file)
  Files-->>Handler: content or error
  Handler-->>Reader: {"command":"read_file","status":"ok",…}
```

#### History response routing

History requests use the `message` field, like all other client-to-server requests. Their
responses use `command` as a protocol convention to distinguish request/response traffic from Live
event messages.

`WsSessionFileReader` uses a dedicated WebSocket connection and manages pending requests through
Promises. The `command` field identifies the operation that produced the response; it does not, by
itself, uniquely identify an individual request.

This distinction keeps the History response handler separate from the Live event router. It is an
application-level routing convention, not a WebSocket requirement.

What the browser does with the files is described in
[How the History tab opens a session](history-replay.md#how-the-history-tab-opens-a-session).

## When the server does work

The server never runs on its own: GPAC calls it. Requests and session events hand their work to
the GPAC task queue, which runs it between the filters' own tasks.

```mermaid
flowchart LR
  ONDATA["client.on_data<br/>RMT thread"] -->|"session.post_task"| QUEUE["GPAC task queue"]
  EVENTS["Session callbacks<br/>filter, PID, argument"] -->|"session.post_task"| QUEUE
  QUEUE --> ONCE["One-shot tasks<br/>graph, details, previews"]
  QUEUE --> LOOP["Monitoring loop<br/>every client, History"]
  LOOP -->|"returns a delay"| QUEUE
```

- **Two contexts.** GPAC calls `client.on_data` on its RMT thread, outside the filter session.
  Code that reads or changes filters runs in a task posted with `session.post_task(fn)`. The session
  callbacks set in [`server.js`](../../server/server.js) (`set_new_filter_fun`,
  `set_filter_pid_modified_fun`, `set_filter_arg_updated_fun`) post their work the same way.
- **The return value schedules the task.** `false` ends it; a number runs it again after that many
  milliseconds. There is no `setTimeout`: a delay or a repeat is a task that returns a number. A
  task that never returns `false` keeps `session.last_task` false, so the session never ends.
- **Filter walks are locked.** Every loop over `session.get_filter(i)` sits between
  `session.lock_filters(true)` and `session.lock_filters(false)`, so GPAC cannot destroy a filter
  during the walk. Use `on_all_connected` in
  [`filterUtils.js`](../../server/JSClient/filterUtils.js) to get the visible filters in a task.
- **Bursts become one task.** GPAC can report many changes in a row. `server.js` collects the filter
  indexes in a `Set` and posts one task, which sends one `filter_pid_reconfigured` or
  `filter_arg_updated` for all of them. `GraphManager` groups graph changes
  ([How the graph reaches the store](live-monitoring.md#how-the-graph-reaches-the-store)). Logs are
  batched per client (`LogManager.handleLog`, 50 ms) and for the recording
  (`HistoryCollector.handleLog`).
- **One loop for every client.** `ensureMonitoringLoop` in [`server.js`](../../server/server.js)
  posts one task when the graph first changes or a client first subscribes. Each run ticks every
  client and records History, then returns the shortest subscribed interval, at most 1 s. When
  `session.last_task` is true, it sends `session_end` to every client, records the final statistics
  and closes the recording. What each tick sends is described in
  [How statistics reach the store](live-monitoring.md#on-the-server).

`update_arg` is the one request handled without a posted task:
[`ArgumentHandler.updateArgument`](../../server/JSClient/Filters/ArgumentHandler.js) calls
`session.get_filter` with the filter name and `filter.update` directly in `client.on_data`. GPAC
makes this safe: it runs `on_data` under its JavaScript lock and does not free a filter while that
lock is held, `get_filter` with a name locks the filter list itself, and `filter.update` applies or
queues the change under the filter's own locks.

## Which GPAC versions work

There is no table of compatible GPAC versions. The server sends the GPAC version (`gpac_version`,
from `sys.version_full`) in `monitor_config`, but only to show it in the mismatch warning: a
version string does not tell which JavaScript functions a build provides. Two checks take its
place, one per boundary.

- **Browser and server: the protocol version.** The server announces `ws_protocol_version` in
  `monitor_config`; the browser compares it with the version it expects and shows a warning when
  they differ. Values, check and bump rule:
  [Protocol version](../reference/websocket-protocol.md#protocol-version).
- **Server and GPAC: feature detection.** Code that calls a recent GPAC function tests that the
  function exists, and sends a fallback value when it does not:

| GPAC function                 | Test                                                                                                                                                 | Without it                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `filter.ipid_source_opid_idx` | `typeof f.ipid_source_opid_idx === 'function'` in [`filterUtils.js`](../../server/JSClient/filterUtils.js)                                           | `source_opid_idx` is `-1`: the graph cannot tell which output PID an edge starts from. |
| `session.session_metrics`     | value checked before use in [`SessionStatsManager.js`](../../server/JSClient/Session/SessionStatsManager.js) and [`history/`](../../server/history/) | No `session_metrics` message; the recording stores `null`.                             |

When you call a GPAC function, check when it was added to GPAC; if a supported build may lack it,
test it the same way. A new GPAC call does not change the protocol version: bump it only when the
messages change.

## What can I break?

- **The end of the session.** A posted task that never returns `false` keeps `session.last_task`
  false: GPAC never ends the session, and the server never sends `session_end` nor closes the
  recording.
- **The shared monitoring loop.** One task ticks every client and records History. Do not stop it
  when the last client leaves, and keep each tick short: it runs on the GPAC thread and delays the
  media session. See [Live monitoring](live-monitoring.md#what-can-i-break) and
  [History recording and replay](history-replay.md#what-can-i-break).
- **Filter access outside a task.** Code in `client.on_data` runs outside the filter session. Read or
  change filters in a task posted with `session.post_task`, and walk them under
  `session.lock_filters`: `session.get_filter(i)` with an index does not lock the filter list, so a
  filter can be destroyed during an unlocked walk. `update_arg` is the only exception, for the
  reasons given in [When the server does work](#when-the-server-does-work).
- **Older GPAC builds.** A call to a recent GPAC function without a detection test throws on a build
  that lacks it. Test it as in [Which GPAC versions work](#which-gpac-versions-work).
