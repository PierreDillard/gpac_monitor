# History recording and replay

This page explains how the GPAC-side server records a session on disk and what the recorded files
contain. Read it before changing anything in [`server/history/`](../../server/history/) or the
recording format. For the overall picture, see the [architecture overview](overview.md).

```mermaid
flowchart LR
  subgraph GPAC["GPAC process (QuickJS, one thread)"]
    CB["server.js callbacks<br/>GraphManager, monitoring loop, logHub"]
    CB --> COL["HistoryCollector"]
    COL --> SW["HistorySessionWriter"]
    SW --> AI["AppendIndex"]
    SW --> SEG["HistoryWriter<br/>(one per segment)"]
    SEG --> CS["ChunkStream"]
    READ["HistoryFileReader"]
  end

  AI --> DISK[("Session directory<br/>-rmt-log=&lt;dir&gt;")]
  SW --> DISK
  SEG --> DISK
  CS --> DISK
  DISK --> READ

  READ <-->|"list_sessions, read_file"| WS["WsSessionFileReader<br/>RemoteHistorySource"]
  DISK -.->|"folder picked<br/>in the browser"| LOCAL["LocalFileSessionFileReader<br/>FileHistorySource"]
  WS --> CTRL["historyController"]
  LOCAL --> CTRL
  CTRL --> AD["HistoryAdapter"] --> STORE[("Redux store")]
```

## When recording happens

Recording is on only when GPAC is started with `-rmt-log=<dir>`. At start-up,
[`server/server.js`](../../server/server.js) reads that option (`sys.get_opt("core", "rmt-log")`)
and creates one `HistoryCollector`. Without the option, every collector method is replaced by an
empty function: no directory, no file, no disk access.

A recording does not depend on a browser being connected. It starts with the GPAC session and
stops when the session ends, whether or not anyone watches the Live tab.

## Who writes what

| Module | Role |
| --- | --- |
| [`HistoryCollector`](../../server/history/HistoryCollector.js) | Receives data from the server callbacks, builds the JSON lines, keeps the state needed for checkpoints. The only entry point used by the rest of the server. |
| [`HistorySessionWriter`](../../server/history/HistorySessionWriter.js) | Owns the session directory: `session.json`, the two root indexes, segment rollover and retention. |
| [`HistoryWriter`](../../server/history/HistoryWriter.js) | Writes one segment: snapshot, event and log chunks, checkpoints, `manifest.json`, `done`. |
| [`ChunkStream`](../../server/history/helpers/ChunkStream.js) | Appends lines to a chunk file and rotates to the next file by duration or line count. |
| [`AppendIndex`](../../server/history/helpers/AppendIndex.js) | Appends one line per marker to a root index file. |
| [`SnapshotBuilder`](../../server/history/SnapshotBuilder.js) | Builds the full graph snapshot: every filter, its arguments and its PID properties. |
| [`HistoryFileReader`](../../server/history/HistoryFileReader.js) | Read side: lists sessions and serves allowed files to the History tab. |

Durations and limits live in [`server/config/history.config.js`](../../server/config/history.config.js).

## What is recorded, and when

Every write happens on the GPAC thread, inside a session callback or a `session.post_task` task.

| Source in the server | Collector method | Written to | Cadence |
| --- | --- | --- | --- |
| Graph stabilized (`GraphManager`, `_stabilize`) | `writeSnapshot` (first time only), then `recordGraph` | snapshot, event chunk `filters`, marker `graph-change` | On each graph change |
| Monitoring loop in `server.js` (`ensureMonitoringLoop`) | `recordSessionStats`, `recordCpuStats` | event chunk `session_stats`, `cpu_stats` | At most once per second each (`RATE_LIMIT_US`) |
| `session.set_filter_pid_modified_fun` | `recordPidReconfigured` | event chunk `filter_pid_reconfigured`, marker `pid-reconfig` | On each reconfiguration, hidden filters excluded |
| `session.set_filter_arg_updated_fun` | `recordArgUpdated` | event chunk `filter_arg_updated`, marker `args-change` | On each argument change |
| `update_arg` from a browser ([`ArgumentHandler`](../../server/JSClient/Filters/ArgumentHandler.js)) | `recordFilterArgsUpdate` | event chunk `filter_args_update` | On each update sent from the UI |
| GPAC logs ([`LogHub`](../../server/JSClient/Sys/Utils/LogHub.js), `sys.on_log`) | `handleLog`, then `flushLogs` | log chunk `log_batch`, error and warning facts in the journal index | Batched in the next GPAC task |
| Log level changed from a browser | `recordLogConfigChanged` | log chunk `log_config_changed` | On each change |

Event lines use the same message names as the Live WebSocket messages, with a `ts_us` timestamp
taken from `sys.clock_us()`. Some carry more data than their Live counterpart: `filters` lines
include each filter's arguments and PID properties, and `session_stats` lines include the PID data
of each filter. Log messages longer than `MAX_LOG_MESSAGE_LENGTH` characters are truncated.

Log capture starts when the server starts (`startLogCapture`), before the first event. It also
keeps the log configuration given on the command line, stored in the first snapshot as
`log_config`.

When GPAC runs its last task, the monitoring loop forces a final `session_stats`, records
`cpu_stats` if the rate limit allows it, and calls `close()`.

## What is on disk

```text
<rmt-log dir>/
└── 2026-11-26_10-45-23/              session id: local start time
    ├── session.json                  segment list, start and end time
    ├── events_index.jsonl            timeline markers (graph, PID, arguments)
    ├── journal_index.jsonl           error and warning facts
    └── segments/
        └── 0000/                     one segment = 24 hours at most
            ├── snapshot.json         full graph at the segment start
            ├── manifest.json         table of contents of the segment
            ├── chunks/chunk_0000.jsonl
            ├── logs/logs_0000.jsonl
            ├── checkpoints/cp_0001.json
            └── done                  written by close() only
```

### Session level

| File | Content | Written |
| --- | --- | --- |
| `session.json` | `version`, `startUs`, `segmentDurationUs`, `retentionMaxSegments`, `segments` (`index`, `fromUs`). After `close()`: `endUs`, and `toUs` on the last segment. | At the first event or log written, at each rollover, at `close()`. Replaced atomically. |
| `events_index.jsonl` | One line per marker: `{ ts_us, type }`, with `type` `graph-change`, `pid-reconfig` or `args-change`. | Appended; flushed at most once per event or log write. |
| `journal_index.jsonl` | One line per error or warning log: `{ ts_us, type }`, `type` 1 = error, 2 = warning. | Same as above. |

`startUs` is the time of the first event written, not the time log capture started. Logs written
before it belong to the GPAC start-up.

### Segment level

| File | Content | Written |
| --- | --- | --- |
| `snapshot.json` | `graph_v`, `filters` (full filter objects with arguments and PID properties), `command_line`, `session_metrics`, `ts_us`. The first segment also has `log_config`. | Segment 0: on the first graph stabilization. Next segments: at rollover. |
| `chunks/chunk_NNNN.jsonl` | One JSON event per line. | Appended; a new file every 10 seconds (`CHUNK_DURATION_US`). |
| `logs/logs_NNNN.jsonl` | One `log_batch` or `log_config_changed` per line. | Appended; a new file every 10 seconds or 5000 lines (`MAX_LOG_PER_CHUNK`). |
| `checkpoints/cp_NNNN.json` | State at the start of chunk `NNNN`: `graph_v`, `filters`, `pid_state`, `metric_defs`, and `arg_state` when arguments changed. | When a chunk rotates after a graph, PID or argument change. Never for chunk 0, which starts from the snapshot. |
| `manifest.json` | `startUs`, `endUs`, `chunkDurationUs`, `chunkCount`, `snapshot`, `checkpoints` (`chunkIndex`, `file`), `eventChunks` and `logChunks` (`file`, `fromUs`, `toUs`, `count`). | At each chunk rotation, each checkpoint and `close()`; during the first chunk, every 2 seconds at most (`MANIFEST_REFRESH_US`). Replaced atomically. |
| `done` | Empty file. | At `close()`. |

The manifest is the table of contents of a segment: the reader looks up chunks and checkpoints
there instead of listing the directories.

### Segments and retention

`HistorySessionWriter` starts a new segment when an event arrives 24 hours or more after the start
of the current one (`SEGMENT_DURATION_US`). It closes the old segment, opens `segments/NNNN+1/`,
writes a new snapshot built by `SnapshotBuilder`, and rewrites `session.json`. Beyond 30 segments
(`DEFAULT_RETENTION_MAX_SEGMENTS`), the oldest segment directory is deleted. The two root indexes
are never rewritten and keep the markers of deleted segments.

### A session killed without `close()`

`Ctrl+C` or a crash stops GPAC before `close()`. The recording stays readable, with these
differences:

- `session.json` has no `endUs`, and the last segment has no `done` file.
- The root indexes are complete up to the last flush.
- `manifest.json` is the version of its last rewrite. It also lists the chunks that were still open
  at that time.
