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
| Announced by the server | 1.1 | `WS_PROTOCOL_VERSION`, [`server/config/live.config.js:9`](../../server/config/live.config.js), sent as `ws_protocol_version` in `monitor_config` ([`server/JSClient/buildMonitorConfigPayload.js:17`](../../server/JSClient/buildMonitorConfigPayload.js)) |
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

Routes the server still handles but no Monitor code sends are listed in Latent routes.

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
