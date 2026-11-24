# WebSocket protocol reference

Every message exchanged between the GPAC-side server and the browser, with the file that sends it
and the file that receives it. For the overall picture, see the
[architecture overview](../architecture/overview.md).

## Envelope

**Requests (browser → server).** Text frames: the prefix `json:` followed by a JSON object whose
`message` field names the request.

- Live: [`src/services/gpacService/service/service.messaging.ts:24`](../../src/services/gpacService/service/service.messaging.ts)
  copies `type` into `message` (both fields are sent);
  [`src/services/ws/formatters/messageFormatters.ts:3`](../../src/services/ws/formatters/messageFormatters.ts)
  adds the `json:` prefix.
- History: [`src/services/historyService/sessionFileReader/WsSessionFileReader.ts:257`](../../src/services/historyService/sessionFileReader/WsSessionFileReader.ts)
  opens its own WebSocket and sends `json:` + `{ message, ... }` directly.
- Server: [`server/JSClient/Messaging/MessageHandler.js:13`](../../server/JSClient/Messaging/MessageHandler.js)
  ignores a frame without the `json:` prefix, `:16` ignores an object without `message`, and `:164`
  dispatches on `message`. An unknown `message` is ignored.

**Responses (server → browser).** Raw JSON, without the `json:` prefix (the browser accepts both,
[`src/services/ws/WebSocketBase.ts:159`](../../src/services/ws/WebSocketBase.ts)). Live responses
are named by `message`. History responses are named by `command` instead, and the History reader
matches each one to its pending request by `command`, plus `sessionId` and `file` for `read_file`
([`src/services/historyService/sessionFileReader/WsSessionFileReader.ts:291`](../../src/services/historyService/sessionFileReader/WsSessionFileReader.ts)).

**No request id.** Most Live requests carry an `id`. The server never reads it and never sends it
back: a response cannot be matched to the request that caused it.

## Protocol version

| Role | Value | Where |
|---|---:|---|
| Announced by the server | 1.1 | `WS_PROTOCOL_VERSION`, [`server/config/live.config.js:9`](../../server/config/live.config.js), sent as `ws_protocol_version` in `monitor_config` ([`server/JSClient/buildMonitorConfigPayload.js:16`](../../server/JSClient/buildMonitorConfigPayload.js)) |
| Expected by the browser | 1.1 | `EXPECTED_WS_PROTOCOL_VERSION`, [`src/services/ws/protocolVersion.ts:4`](../../src/services/ws/protocolVersion.ts) |
| Minimum for PID previews | 1.1 | `PREVIEW_MIN_WS_PROTOCOL_VERSION`, [`src/services/ws/protocolVersion.ts:5`](../../src/services/ws/protocolVersion.ts) |

On `monitor_config`,
[`src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts:189`](../../src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts)
compares the two versions. A mismatch shows a notification (server too old, or page out of date);
the connection stays open. Previews are disabled when the server version is missing or below the
minimum ([`src/shared/store/selectors/selectMonitorConfig.ts:20`](../../src/shared/store/selectors/selectMonitorConfig.ts)).

Bump both versions together on any contract change: a new message, a new field the browser relies
on, or a change of meaning.

## Requests

Requests the Monitor sends today. Fields are listed without `message`, `type` and `id`. Line
numbers point to the `type:` or `message:` line of the sender and to the server handler.

| Request | Fields | Sender | Server handler |
|---|---|---|---|
| `get_all_filters` | — | [`src/services/gpacService/service/service.initialization.ts:18`](../../src/services/gpacService/service/service.initialization.ts) | [`server/JSClient/Messaging/MessageHandler.js:19`](../../server/JSClient/Messaging/MessageHandler.js) |
| `filter_args_details` | `idx` | [`src/services/gpacService/infrastructure/messageHandler/filterArgsHandler.ts:31`](../../src/services/gpacService/infrastructure/messageHandler/filterArgsHandler.ts) | [`server/JSClient/Messaging/MessageHandler.js:23`](../../server/JSClient/Messaging/MessageHandler.js) |
| `update_arg` | `idx`, `name`, `argName`, `newValue` | [`src/services/gpacService/infrastructure/messageHandler/filterArgsHandler.ts:65`](../../src/services/gpacService/infrastructure/messageHandler/filterArgsHandler.ts) | [`server/JSClient/Messaging/MessageHandler.js:48`](../../server/JSClient/Messaging/MessageHandler.js) |
| `subscribe_session` | — | [`src/services/gpacService/infrastructure/messageHandler/sessionStatsHandler.ts:32`](../../src/services/gpacService/infrastructure/messageHandler/sessionStatsHandler.ts) | [`server/JSClient/Messaging/MessageHandler.js:28`](../../server/JSClient/Messaging/MessageHandler.js) |
| `unsubscribe_session` | — | [`src/services/gpacService/infrastructure/messageHandler/sessionStatsHandler.ts:42`](../../src/services/gpacService/infrastructure/messageHandler/sessionStatsHandler.ts) | [`server/JSClient/Messaging/MessageHandler.js:33`](../../server/JSClient/Messaging/MessageHandler.js) |
| `subscribe_filter` | `idx` | [`src/services/gpacService/infrastructure/messageHandler/filterStatsHandler.ts:34`](../../src/services/gpacService/infrastructure/messageHandler/filterStatsHandler.ts) | [`server/JSClient/Messaging/MessageHandler.js:37`](../../server/JSClient/Messaging/MessageHandler.js) |
| `unsubscribe_filter` | `idx` | [`src/services/gpacService/infrastructure/messageHandler/filterStatsHandler.ts:45`](../../src/services/gpacService/infrastructure/messageHandler/filterStatsHandler.ts) | [`server/JSClient/Messaging/MessageHandler.js:43`](../../server/JSClient/Messaging/MessageHandler.js) |
| `subscribe_cpu_stats` | — | [`src/services/gpacService/infrastructure/messageHandler/cpuStatsHandler.ts:32`](../../src/services/gpacService/infrastructure/messageHandler/cpuStatsHandler.ts) | [`server/JSClient/Messaging/MessageHandler.js:63`](../../server/JSClient/Messaging/MessageHandler.js) |
| `unsubscribe_cpu_stats` | — | [`src/services/gpacService/infrastructure/messageHandler/cpuStatsHandler.ts:42`](../../src/services/gpacService/infrastructure/messageHandler/cpuStatsHandler.ts) | [`server/JSClient/Messaging/MessageHandler.js:68`](../../server/JSClient/Messaging/MessageHandler.js) |
| `subscribe_logs` | `logLevel` | [`src/services/gpacService/infrastructure/messageHandler/logHandler.ts:42`](../../src/services/gpacService/infrastructure/messageHandler/logHandler.ts) | [`server/JSClient/Messaging/MessageHandler.js:72`](../../server/JSClient/Messaging/MessageHandler.js) |
| `unsubscribe_logs` | — | [`src/services/gpacService/infrastructure/messageHandler/logHandler.ts:55`](../../src/services/gpacService/infrastructure/messageHandler/logHandler.ts) | [`server/JSClient/Messaging/MessageHandler.js:78`](../../server/JSClient/Messaging/MessageHandler.js) |
| `update_log_level` | `logLevel` | [`src/services/gpacService/infrastructure/messageHandler/logHandler.ts:66`](../../src/services/gpacService/infrastructure/messageHandler/logHandler.ts) | [`server/JSClient/Messaging/MessageHandler.js:82`](../../server/JSClient/Messaging/MessageHandler.js) |
| `get_command_line` | — | [`src/services/gpacService/infrastructure/messageHandler/commandLineHandler.ts:30`](../../src/services/gpacService/infrastructure/messageHandler/commandLineHandler.ts) | [`server/JSClient/Messaging/MessageHandler.js:108`](../../server/JSClient/Messaging/MessageHandler.js) |
| `start_pid_preview` | `idx`, `name`, `direction`, `pidIdx`, `previewId`, `maxKeyframesPerSec` | [`src/services/gpacService/infrastructure/messageHandler/preview/previewEntry.ts:69`](../../src/services/gpacService/infrastructure/messageHandler/preview/previewEntry.ts) | [`server/JSClient/Messaging/MessageHandler.js:55`](../../server/JSClient/Messaging/MessageHandler.js) |
| `stop_pid_preview` | `idx`, `direction`, `pidIdx` | [`src/services/gpacService/infrastructure/messageHandler/preview/previewEntry.ts:83`](../../src/services/gpacService/infrastructure/messageHandler/preview/previewEntry.ts) | [`server/JSClient/Messaging/MessageHandler.js:59`](../../server/JSClient/Messaging/MessageHandler.js) |
| `list_sessions` (History) | — | [`src/services/historyService/sessionFileReader/WsSessionFileReader.ts:82`](../../src/services/historyService/sessionFileReader/WsSessionFileReader.ts) | [`server/JSClient/Messaging/MessageHandler.js:120`](../../server/JSClient/Messaging/MessageHandler.js) |
| `read_file` (History) | `sessionId`, `file` | [`src/services/historyService/sessionFileReader/WsSessionFileReader.ts:96`](../../src/services/historyService/sessionFileReader/WsSessionFileReader.ts) | [`server/JSClient/Messaging/MessageHandler.js:140`](../../server/JSClient/Messaging/MessageHandler.js) |

### Stats subscriptions take no option

Cadence and content of the three stats streams are set in the server configuration only, the same
for every client. To change them, edit the configuration; the requests carry no option.

| Stream | Cadence (ms) | Content | Where |
|---|---:|---|---|
| `session_stats` | `UPDATE_INTERVALS.SESSION_STATS` = 1000 | `DEFAULT_FILTER_FIELDS` for each filter | [`server/config/live.config.js:2`](../../server/config/live.config.js), [`server/JSClient/config.js:1`](../../server/JSClient/config.js) |
| `filter_stats` | `UPDATE_INTERVALS.FILTER_STATS` = 1000 | `FILTER_SUBSCRIPTION_FIELDS`, plus input and output PIDs ([`server/JSClient/Filters/FilterManager.js:81`](../../server/JSClient/Filters/FilterManager.js)) | [`server/config/live.config.js:3`](../../server/config/live.config.js), [`server/JSClient/config.js:20`](../../server/JSClient/config.js) |
| `cpu_stats` | `UPDATE_INTERVALS.CPU_STATS` = 500 | fixed | [`server/config/live.config.js:4`](../../server/config/live.config.js) |

The server caches each serialized stats message for 50 ms and sends the same bytes to every
subscribed client
([`server/JSClient/Session/SessionStatsManager.js:65`](../../server/JSClient/Session/SessionStatsManager.js),
[`server/JSClient/Filters/FilterManager.js:64`](../../server/JSClient/Filters/FilterManager.js),
[`server/JSClient/Sys/CpuStatsManager.js:28`](../../server/JSClient/Sys/CpuStatsManager.js)). A
per-client option would need its own cache key.

### `update_arg`: sent is not applied

The browser logs success as soon as the request is sent
([`src/services/gpacService/infrastructure/messageHandler/filterArgsHandler.ts:74`](../../src/services/gpacService/infrastructure/messageHandler/filterArgsHandler.ts)).
The server calls `filter.update` and sends no reply for this request
([`server/JSClient/Filters/ArgumentHandler.js:43`](../../server/JSClient/Filters/ArgumentHandler.js)).
If the filter is not found or rejects the value, the error is only printed on the GPAC console
(`:38`, `:48`); the browser is not told.

## Responses

### Live responses

Every Live response is routed by the `switch` on `message` in
[`src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts:132`](../../src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts).
Fields are listed without `message`. Line numbers point to the `message:` line of the sender and to
the `case` of the browser.

| Response | Fields | Cause | Sender | Browser case |
|---|---|---|---|---|
| `filters` | `filters` (one minimal object per filter) | `get_all_filters` | [`server/JSClient/Filters/FilterManager.js:24`](../../server/JSClient/Filters/FilterManager.js) | [`baseMessageHandler.ts:133`](../../src/services/gpacService/infrastructure/messageHandler/baseMessageHandler.ts) |
| `filters` | same | graph change, to every client | [`server/GraphManager.js:80`](../../server/GraphManager.js) | `:133` |
| `notification` | `type` (`graph_changed`) | graph change, after `filters` | [`server/GraphManager.js:81`](../../server/GraphManager.js) | `:203` |
| `details` | `filter.idx`, `filter.gpac_args` | `filter_args_details` | [`server/JSClient/Filters/ArgumentHandler.js:23`](../../server/JSClient/Filters/ArgumentHandler.js) | `:139` |
| `session_stats` | `ts_us`, `stats` (`DEFAULT_FILTER_FIELDS` per filter), `all_packets_done` | `subscribe_session` | [`server/JSClient/Session/SessionStatsManager.js:106`](../../server/JSClient/Session/SessionStatsManager.js) | `:142` |
| `session_metrics` | `data` (metric definitions) | `subscribe_session`, when GPAC's definitions change | [`server/JSClient/Session/SessionStatsManager.js:121`](../../server/JSClient/Session/SessionStatsManager.js) | `:181` |
| `filter_stats` | `idx`, `ts_us`, `FILTER_SUBSCRIPTION_FIELDS`, `ipids`, `opids` | `subscribe_filter` | [`server/JSClient/Filters/FilterManager.js:84`](../../server/JSClient/Filters/FilterManager.js) | `:148` |
| `cpu_stats` | `stats` (with `timestamp`) | `subscribe_cpu_stats` | [`server/JSClient/Sys/CpuStatsManager.js:30`](../../server/JSClient/Sys/CpuStatsManager.js) | `:145` |
| `log_batch` | `logs`: `timestamp`, `timestampMs`, `tool`, `level`, `message`, `thread_id`, `caller` | `subscribe_logs` | [`server/JSClient/Sys/LogManager.js:104`](../../server/JSClient/Sys/LogManager.js) | `:151` |
| `log_config_changed` | `logLevel` | `subscribe_logs`, `update_log_level` | [`server/JSClient/Sys/LogManager.js:28`](../../server/JSClient/Sys/LogManager.js), [`server/JSClient/Sys/Utils/LogHub.js:39`](../../server/JSClient/Sys/Utils/LogHub.js) | `:160` |
| `command_line_response` | `commandLine` (string or `null`) | `get_command_line` | [`server/JSClient/CommandLineManager.js:31`](../../server/JSClient/CommandLineManager.js) | `:166` |
| `filter_pid_reconfigured` | `indexes` (filter `idx` list) | a PID was reconfigured, to every client | [`server/server.js:114`](../../server/server.js) | `:175` |
| `filter_arg_updated` | `indexes` (filter `idx` list) | a filter argument changed, to every client | [`server/server.js:133`](../../server/server.js) | `:178` |
| `monitor_config` | `intervals`, `ws_protocol_version`, `gpac_version` | connection | [`server/JSClient/buildMonitorConfigPayload.js:14`](../../server/JSClient/buildMonitorConfigPayload.js) | `:186` |
| `preview_error` | `previewId`, `error` | `start_pid_preview` refused, or preview failure | [`server/JSClient/Preview/PreviewManager.js:59`](../../server/JSClient/Preview/PreviewManager.js), [`server/JSClient/Preview/createCompressedPreviewSink.js:80`](../../server/JSClient/Preview/createCompressedPreviewSink.js) | `:169` |
| `preview_stopped` | `previewId` | `stop_pid_preview` | [`server/JSClient/Preview/PreviewManager.js:116`](../../server/JSClient/Preview/PreviewManager.js) | `:172` |
| `session_end` | — | GPAC session ends | [`server/JSClient/Session/SessionManager.js:42`](../../server/JSClient/Session/SessionManager.js) | `:200` |

Sent but not read by the Monitor:

- `session_stats.all_packets_done`: always `false` over WebSocket.
- `notification.description`: the browser accepts one, the server never sends it; the
  `graph_changed` notification has no text.
- `log_config_changed`: received, but without effect in Live. The browser merges `logLevel` into a
  log status that only a `log_status` response would initialize
  ([`src/services/gpacService/infrastructure/messageHandler/logHandler.ts:95`](../../src/services/gpacService/infrastructure/messageHandler/logHandler.ts)),
  and the Monitor never sends `get_log_status`
  ([`server/JSClient/Messaging/MessageHandler.js:87`](../../server/JSClient/Messaging/MessageHandler.js)).
  The Logs view shows the levels this browser chose. GPAC has a single log level for the whole
  session, shared by every client: when another client changes it, this browser keeps showing its
  own choice, while GPAC uses the new level
  ([`server/JSClient/Sys/Utils/LogHub.js:34`](../../server/JSClient/Sys/Utils/LogHub.js)).

The two `*_updated`/`*_reconfigured` messages carry only indexes: the browser fetches what it needs
with its own requests.

### History responses

History responses are named by `command`, not `message`, and carry a `status` (`ok` or `error`).
The History reader resolves the pending request with the response, or rejects it with `detail`, else
`error`
([`src/services/historyService/sessionFileReader/WsSessionFileReader.ts:273`](../../src/services/historyService/sessionFileReader/WsSessionFileReader.ts)).

| Response (`command`) | Fields | Sender |
|---|---|---|
| `list_sessions` | `status`, `sessions` | [`server/JSClient/Messaging/MessageHandler.js:123`](../../server/JSClient/Messaging/MessageHandler.js) |
| `read_file`, success | `status: ok`, `sessionId`, `file`, `content` | [`server/JSClient/Messaging/MessageHandler.js:145`](../../server/JSClient/Messaging/MessageHandler.js) |
| `read_file`, failure | `status: error`, `sessionId`, `file`, `error`, `detail` | [`server/JSClient/Messaging/MessageHandler.js:153`](../../server/JSClient/Messaging/MessageHandler.js) |

`content` is the file as stored on disk, as a string.

### Binary preview frames (`PVWC`)

PID preview frames are binary WebSocket frames. The browser routes a binary frame by its first four
bytes ([`src/services/ws/WebSocketBase.ts:173`](../../src/services/ws/WebSocketBase.ts));
`PVWC` goes to the preview handler
([`src/services/gpacService/service/service.initialization.ts:29`](../../src/services/gpacService/service/service.initialization.ts)).
Written by [`server/JSClient/Preview/createCompressedPreviewSink.js:43`](../../server/JSClient/Preview/createCompressedPreviewSink.js);
the layout is also documented next to its constants in
[`src/services/ws/types.ts:120`](../../src/services/ws/types.ts).

A 24-byte header, little-endian, then the packet:

| Offset | Type | Field | Read by the Monitor |
|---:|---|---|---|
| 0 | 4 ASCII bytes | `PVWC` | routing |
| 4 | u32 | `previewId`, chosen by the browser in `start_pid_preview` | [`previewHandler.ts:71`](../../src/services/gpacService/infrastructure/messageHandler/preview/previewHandler.ts) |
| 8 | u32 | `pidIdx` | no |
| 12 | u32 | flags: bit 0 = keyframe (SAP 1-3); bit 1 = the server sends keyframes only | [`previewEntry.ts:106`](../../src/services/gpacService/infrastructure/messageHandler/preview/previewEntry.ts), [`previewDecoder.ts:98`](../../src/services/gpacService/infrastructure/messageHandler/preview/previewDecoder.ts) |
| 16 | f64 | CTS in microseconds | [`previewDecoder.ts:120`](../../src/services/gpacService/infrastructure/messageHandler/preview/previewDecoder.ts) |
| 24 | bytes | packet as GPAC outputs it (avcC, Annex B or AV1 OBUs); the first frame is a keyframe | decoder |

`pidIdx` is not read. For an output preview it is the requested `pidIdx`. For an input preview it is
the index of the upstream output PID that this input is an instance of, not the requested `pidIdx`.

A reference frame and its decoded header are kept as a test fixture:
[`src/services/ws/__tests__/fixtures/pvwc_frame.json`](../../src/services/ws/__tests__/fixtures/pvwc_frame.json),
checked by
[`src/services/gpacService/infrastructure/messageHandler/preview/__tests__/pvwcReferenceFrame.test.ts`](../../src/services/gpacService/infrastructure/messageHandler/preview/__tests__/pvwcReferenceFrame.test.ts).
