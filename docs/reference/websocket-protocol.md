# WebSocket protocol reference

Every message exchanged between the GPAC-side server and the browser, with the file that sends it
and the file that receives it. For the overall picture, see the
[architecture overview](../architecture/overview.md).

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server (GPAC)

  Note over B,S: Connection
  S->>B: monitor_config

  Note over B,S: Subscription (example)
  B->>S: subscribe_session
  loop every 1000 ms
    S->>B: session_stats
  end
  B->>S: unsubscribe_session

  Note over B,S: One-off request
  B->>S: get_command_line
  S->>B: command_line_response

  Note over B,S: PID preview
  B->>S: start_pid_preview { previewId, ... }
  loop each packet
    S->>B: PVWC (binary frame)
  end
  B->>S: stop_pid_preview
  S->>B: preview_stopped
```

## Envelope

**Requests (browser → server).** Text frames: the prefix `json:` followed by a JSON object whose
`message` field names the request.

- Live: [`src/services/gpacService/service/service.messaging.ts`](../../src/services/gpacService/service/service.messaging.ts)
  copies `type` into `message` (`message: message.type`; both fields are sent);
  [`src/services/ws/formatters/messageFormatters.ts`](../../src/services/ws/formatters/messageFormatters.ts)
  adds the `json:` prefix.
- History: [`src/services/historyService/sessionFileReader/WsSessionFileReader.ts`](../../src/services/historyService/sessionFileReader/WsSessionFileReader.ts)
  opens its own WebSocket and sends `json:` + `{ message, ... }` directly (`this.ws.send`).
- Server: [`server/JSClient/Messaging/MessageHandler.js`](../../server/JSClient/Messaging/MessageHandler.js)
  ignores a frame without the `json:` prefix (`startsWith("json:")`), ignores an object without
  `message` (`'message' in jtext`), and dispatches on `message` (`handlers[jtext['message']]`). An
  unknown `message` is ignored.

**Responses (server → browser).** Raw JSON, without the `json:` prefix (the browser accepts both,
`startsWith('json:') || data.startsWith('{')` in
[`src/services/ws/WebSocketBase.ts`](../../src/services/ws/WebSocketBase.ts)). Live responses
are named by `message`. History responses are named by `command` instead, and the History reader
matches each one to its pending request by `command`, plus `sessionId` and `file` for `read_file`
(`responseKey` in
[`src/services/historyService/sessionFileReader/WsSessionFileReader.ts`](../../src/services/historyService/sessionFileReader/WsSessionFileReader.ts)).

**No correlation id.** Requests and responses carry no correlation id. A Live response is known by
its `message` only and cannot be matched to the request that caused it; History matches by content
(`command`, `sessionId`, `file`).

## Protocol version

| Role                     | Value | Where                                                                                                                                                                                                                                                 |
| ------------------------ | ----: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Announced by the server  |   1.1 | `WS_PROTOCOL_VERSION`, [`server/config/live.config.js`](../../server/config/live.config.js), sent as `ws_protocol_version` in `monitor_config` ([`server/JSClient/buildMonitorConfigPayload.js`](../../server/JSClient/buildMonitorConfigPayload.js)) |
| Expected by the browser  |   1.1 | `EXPECTED_WS_PROTOCOL_VERSION`, [`src/services/ws/protocolVersion.ts`](../../src/services/ws/protocolVersion.ts)                                                                                                                                      |
| Minimum for PID previews |   1.1 | `PREVIEW_MIN_WS_PROTOCOL_VERSION`, [`src/services/ws/protocolVersion.ts`](../../src/services/ws/protocolVersion.ts)                                                                                                                                   |

On `monitor_config`, `checkProtocolVersionMismatch` in
[`src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts)
compares the two versions. A mismatch shows a notification (server too old, or page out of date);
the connection stays open. Previews are disabled when the server version is missing or below the
minimum (`version >= PREVIEW_MIN_WS_PROTOCOL_VERSION` in
[`src/shared/store/selectors/selectMonitorConfig.ts`](../../src/shared/store/selectors/selectMonitorConfig.ts)).

Bump both versions together on any contract change: a new message, a new field the browser relies
on, or a change of meaning.

## Requests

Requests the Monitor sends today. Fields are listed without `message` and `type`. To find a
request in the sender or in the server handler
([`server/JSClient/Messaging/MessageHandler.js`](../../server/JSClient/Messaging/MessageHandler.js)
for all of them), search the file for its name in quotes, such as `'filter_args_details'`.

| Request                   | Fields                                                                  | Sender                                                                                                          |
| ------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `get_all_filters`         | —                                                                       | [`service.initialization.ts`](../../src/services/gpacService/service/service.initialization.ts)                 |
| `filter_args_details`     | `idx`                                                                   | [`filterArgsHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/filterArgsHandler.ts)     |
| `update_arg`              | `idx`, `name`, `argName`, `newValue`                                    | [`filterArgsHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/filterArgsHandler.ts)     |
| `subscribe_session`       | —                                                                       | [`sessionStatsHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/sessionStatsHandler.ts) |
| `unsubscribe_session`     | —                                                                       | [`sessionStatsHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/sessionStatsHandler.ts) |
| `subscribe_filter`        | `idx`                                                                   | [`filterStatsHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/filterStatsHandler.ts)   |
| `unsubscribe_filter`      | `idx`                                                                   | [`filterStatsHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/filterStatsHandler.ts)   |
| `subscribe_cpu_stats`     | —                                                                       | [`cpuStatsHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/cpuStatsHandler.ts)         |
| `unsubscribe_cpu_stats`   | —                                                                       | [`cpuStatsHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/cpuStatsHandler.ts)         |
| `subscribe_logs`          | `logLevel`                                                              | [`logHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/logHandler.ts)                   |
| `update_log_level`        | `logLevel`                                                              | [`logHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/logHandler.ts)                   |
| `get_command_line`        | —                                                                       | [`commandLineHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/commandLineHandler.ts)   |
| `start_pid_preview`       | `idx`, `name`, `direction`, `pidIdx`, `previewId`, `maxKeyframesPerSec` | [`previewEntry.ts`](../../src/services/gpacService/infrastructure/messageHandler/preview/previewEntry.ts)       |
| `stop_pid_preview`        | `idx`, `direction`, `pidIdx`                                            | [`previewEntry.ts`](../../src/services/gpacService/infrastructure/messageHandler/preview/previewEntry.ts)       |
| `list_sessions` (History) | —                                                                       | [`WsSessionFileReader.ts`](../../src/services/historyService/sessionFileReader/WsSessionFileReader.ts)          |
| `read_file` (History)     | `sessionId`, `file`                                                     | [`WsSessionFileReader.ts`](../../src/services/historyService/sessionFileReader/WsSessionFileReader.ts)          |

### Logs stay subscribed for the whole connection

The Monitor never sends `unsubscribe_logs`; the server still accepts it. The System Logs widget
sends `subscribe_logs` once per connection, when it opens (`SubscriptionType.LOGS` in
[`service.subscriptions.ts`](../../src/services/gpacService/service/service.subscriptions.ts),
`isSubscribed` in
[`logHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/logHandler.ts)).
Closing the widget keeps the stream running: the log counters in the header (errors, warnings,
info) read the logs in the store, so they keep counting while the widget is closed
([`LogCounters.tsx`](../../src/components/layout/header/LogCounters.tsx)). A new connection, for
example after GPAC restarts, subscribes again when System Logs opens on it. Stats streams work the
other way: closing the last widget that shows a stream unsubscribes it.

### Stats subscriptions take no option

Cadence and content of the three stats streams are set in the server configuration only, the same
for every client. To change them, edit the configuration; the requests carry no option.

| Stream          |                            Cadence (ms) | Content                                                                                                                                                                                            | Where                                                                                                                                |
| --------------- | --------------------------------------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `session_stats` | `UPDATE_INTERVALS.SESSION_STATS` = 1000 | `DEFAULT_FILTER_FIELDS` for each filter                                                                                                                                                            | [`server/config/live.config.js`](../../server/config/live.config.js), [`server/JSClient/config.js`](../../server/JSClient/config.js) |
| `filter_stats`  |  `UPDATE_INTERVALS.FILTER_STATS` = 1000 | `FILTER_SUBSCRIPTION_FIELDS`, plus input and output PIDs (`collectInputPids`, `collectOutputPids` in [`server/JSClient/Filters/FilterManager.js`](../../server/JSClient/Filters/FilterManager.js)) | [`server/config/live.config.js`](../../server/config/live.config.js), [`server/JSClient/config.js`](../../server/JSClient/config.js) |
| `cpu_stats`     |      `UPDATE_INTERVALS.CPU_STATS` = 500 | fixed                                                                                                                                                                                              | [`server/config/live.config.js`](../../server/config/live.config.js)                                                                 |

The server caches each serialized stats message for 50 ms and sends the same bytes to every
subscribed client (`getOrSet(<key>, 50, …)` in
[`server/JSClient/Session/SessionStatsManager.js`](../../server/JSClient/Session/SessionStatsManager.js),
[`server/JSClient/Filters/FilterManager.js`](../../server/JSClient/Filters/FilterManager.js),
[`server/JSClient/Sys/CpuStatsManager.js`](../../server/JSClient/Sys/CpuStatsManager.js)). A
per-client option would need its own cache key.

### `update_arg`: no reply

The server sends no reply and no error to this request: a failure is only printed in the GPAC
console (`updateArgument` in
[`server/JSClient/Filters/ArgumentHandler.js`](../../server/JSClient/Filters/ArgumentHandler.js)).
The new value reaches every client, the sender included, through `filter_arg_updated`.

## Responses

### Live responses

Every Live response is routed by the `switch` on `message` in
[`src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts),
one `case '<response>'` each. Fields are listed without `message`. To find a response in its
sender, search the file for its name in quotes, such as `'session_stats'`.

| Response                  | Fields                                                                                | Cause                                               | Sender                                                                                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `filters`                 | `filters` (one minimal object per filter)                                             | `get_all_filters`                                   | [`FilterManager.js`](../../server/JSClient/Filters/FilterManager.js)                                                                                                     |
| `filters`                 | same                                                                                  | graph change, to every client                       | [`GraphManager.js`](../../server/GraphManager.js)                                                                                                                        |
| `notification`            | `type` (`graph_changed`)                                                              | graph change, after `filters`                       | [`GraphManager.js`](../../server/GraphManager.js)                                                                                                                        |
| `details`                 | `filter.idx`, `filter.gpac_args`                                                      | `filter_args_details`                               | [`ArgumentHandler.js`](../../server/JSClient/Filters/ArgumentHandler.js)                                                                                                 |
| `session_stats`           | `ts_us`, `stats` (`DEFAULT_FILTER_FIELDS` per filter)                                 | `subscribe_session`                                 | [`SessionStatsManager.js`](../../server/JSClient/Session/SessionStatsManager.js)                                                                                         |
| `session_metrics`         | `data` (metric definitions)                                                           | `subscribe_session`, when GPAC's definitions change | [`SessionStatsManager.js`](../../server/JSClient/Session/SessionStatsManager.js)                                                                                         |
| `filter_stats`            | `idx`, `ts_us`, `FILTER_SUBSCRIPTION_FIELDS`, `ipids`, `opids`                        | `subscribe_filter`                                  | [`FilterManager.js`](../../server/JSClient/Filters/FilterManager.js)                                                                                                     |
| `cpu_stats`               | `stats` (with `timestamp`)                                                            | `subscribe_cpu_stats`                               | [`CpuStatsManager.js`](../../server/JSClient/Sys/CpuStatsManager.js)                                                                                                     |
| `log_batch`               | `logs`: `timestamp`, `timestampMs`, `tool`, `level`, `message`, `thread_id`, `caller` | `subscribe_logs`                                    | [`LogManager.js`](../../server/JSClient/Sys/LogManager.js)                                                                                                               |
| `log_config_changed`      | `logLevel`                                                                            | `subscribe_logs`, `update_log_level`                | [`LogManager.js`](../../server/JSClient/Sys/LogManager.js), [`LogHub.js`](../../server/JSClient/Sys/Utils/LogHub.js)                                                     |
| `command_line_response`   | `commandLine` (string or `null`)                                                      | `get_command_line`                                  | [`CommandLineManager.js`](../../server/JSClient/CommandLineManager.js)                                                                                                   |
| `filter_pid_reconfigured` | `indexes` (filter `idx` list)                                                         | a PID was reconfigured, to every client             | [`server.js`](../../server/server.js)                                                                                                                                    |
| `filter_arg_updated`      | `indexes` (filter `idx` list), `argsByFilter` (arguments per `idx`)                   | a filter argument changed, to every client          | [`server.js`](../../server/server.js)                                                                                                                                    |
| `monitor_config`          | `intervals`, `ws_protocol_version`, `gpac_version`                                    | connection                                          | [`buildMonitorConfigPayload.js`](../../server/JSClient/buildMonitorConfigPayload.js)                                                                                     |
| `preview_error`           | `previewId`, `error`                                                                  | `start_pid_preview` refused, or preview failure     | [`PreviewManager.js`](../../server/JSClient/Preview/PreviewManager.js), [`createCompressedPreviewSink.js`](../../server/JSClient/Preview/createCompressedPreviewSink.js) |
| `preview_stopped`         | `previewId`                                                                           | `stop_pid_preview`                                  | [`PreviewManager.js`](../../server/JSClient/Preview/PreviewManager.js)                                                                                                   |
| `session_end`             | —                                                                                     | GPAC session ends                                   | [`SessionManager.js`](../../server/JSClient/Session/SessionManager.js)                                                                                                   |

Sent but not read by the Monitor:

- `notification.description`: the browser accepts one, the server never sends it; the
  `graph_changed` notification has no text.
- `log_config_changed`: received and ignored in Live (`'log_config_changed'` in
  [`baseMessageHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts)).
  The Logs view shows the levels this browser chose. GPAC has a single log level for the whole
  session, shared by every client: when another client changes it, this browser keeps showing its
  own choice, while GPAC uses the new level (`setLogLevel` in
  [`server/JSClient/Sys/Utils/LogHub.js`](../../server/JSClient/Sys/Utils/LogHub.js)).

`filter_pid_reconfigured` carries only indexes: the browser shows a change badge on those filters
for 3 seconds (`useFilterChangeStatusLive` in
[`src/shared/hooks/filters/filterChangeStatus/`](../../src/shared/hooks/filters/filterChangeStatus/))
and requests nothing. New PID values arrive with the next `filter_stats` of a monitored filter.
`filter_arg_updated` also carries the new values. It is not sent when a filter rewrites its
own arguments while reconfiguring a PID (for example `vout` `speed`): the browser gets those values
only from the next `details`, when the arguments panel is reopened.

### History responses

History responses are named by `command`, not `message`, and carry a `status` (`ok` or `error`).
The History reader resolves the pending request with the response, or rejects it with `detail`, else
`error` (`data.status === 'error'` in
[`src/services/historyService/sessionFileReader/WsSessionFileReader.ts`](../../src/services/historyService/sessionFileReader/WsSessionFileReader.ts)).
All are sent by
[`server/JSClient/Messaging/MessageHandler.js`](../../server/JSClient/Messaging/MessageHandler.js);
search it for `command: '<response>'`.

| Response (`command`) | Fields                                                  |
| -------------------- | ------------------------------------------------------- |
| `list_sessions`      | `status`, `sessions`                                    |
| `read_file`, success | `status: ok`, `sessionId`, `file`, `content`            |
| `read_file`, failure | `status: error`, `sessionId`, `file`, `error`, `detail` |

`content` is the file as stored on disk, as a string.

### Binary preview frames (`PVWC`)

PID preview frames are binary WebSocket frames. The browser routes a binary frame by its first four
bytes (`this.messageHandlers[id]` in
[`src/services/ws/WebSocketBase.ts`](../../src/services/ws/WebSocketBase.ts));
`PVWC` goes to the preview handler (`addMessageHandler(PVWC_MAGIC` in
[`src/services/gpacService/service/service.initialization.ts`](../../src/services/gpacService/service/service.initialization.ts)).
Written by `buildCompressedFrame` in
[`server/JSClient/Preview/createCompressedPreviewSink.js`](../../server/JSClient/Preview/createCompressedPreviewSink.js);
the layout is also documented above `PVWC_MAGIC` in
[`src/services/ws/types.ts`](../../src/services/ws/types.ts).

A 24-byte header, little-endian, then the packet. Each read is marked `PVWC @<offset>` in the
file of the last column:

| Offset | Type          | Field                                                                                | Read by the Monitor                                                                                                                                                                                                      |
| -----: | ------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
|      0 | 4 ASCII bytes | `PVWC`                                                                               | routing                                                                                                                                                                                                                  |
|      4 | u32           | `previewId`, chosen by the browser in `start_pid_preview`                            | [`previewHandler.ts`](../../src/services/gpacService/infrastructure/messageHandler/preview/previewHandler.ts)                                                                                                            |
|      8 | u32           | `pidIdx`                                                                             | no                                                                                                                                                                                                                       |
|     12 | u32           | flags: bit 0 = keyframe (SAP 1-3); bit 1 = the server sends keyframes only           | [`previewEntry.ts`](../../src/services/gpacService/infrastructure/messageHandler/preview/previewEntry.ts), [`previewDecoder.ts`](../../src/services/gpacService/infrastructure/messageHandler/preview/previewDecoder.ts) |
|     16 | f64           | CTS in microseconds                                                                  | [`previewDecoder.ts`](../../src/services/gpacService/infrastructure/messageHandler/preview/previewDecoder.ts)                                                                                                            |
|     24 | bytes         | packet as GPAC outputs it (avcC, Annex B or AV1 OBUs); the first frame is a keyframe | decoder                                                                                                                                                                                                                  |

`pidIdx` is not read. For an output preview it is the requested `pidIdx`. For an input preview it is
the index of the upstream output PID that this input is an instance of, not the requested `pidIdx`.

A reference frame and its decoded header are kept as a test fixture:
[`src/services/ws/__tests__/fixtures/pvwc_frame.json`](../../src/services/ws/__tests__/fixtures/pvwc_frame.json),
checked by
[`src/services/gpacService/infrastructure/messageHandler/preview/__tests__/pvwcReferenceFrame.test.ts`](../../src/services/gpacService/infrastructure/messageHandler/preview/__tests__/pvwcReferenceFrame.test.ts).
