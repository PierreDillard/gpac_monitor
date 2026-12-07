# Server architecture

This page explains the GPAC-side server in [`server/`](../../server/): what runs it, which object
owns which state, how a browser request reaches its handler, and when the server does work. It is
for contributors who change a server handler or a recorded message. Read the
[architecture overview](overview.md) first.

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
