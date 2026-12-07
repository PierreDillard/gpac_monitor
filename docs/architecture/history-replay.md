# History recording and replay

This page explains how the GPAC-side server records a session on disk, what the recorded files
contain, and how the History tab replays and seeks them. Read it before changing anything in
[`server/history/`](../../server/history/), [`src/services/historyService/`](../../src/services/historyService/)
or the recording format. For the overall picture, see the [architecture overview](overview.md).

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

| Module                                                                 | Role                                                                                                                                                         |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`HistoryCollector`](../../server/history/HistoryCollector.js)         | Receives data from the server callbacks, builds the JSON lines, keeps the state needed for checkpoints. The only entry point used by the rest of the server. |
| [`HistorySessionWriter`](../../server/history/HistorySessionWriter.js) | Owns the session directory: `session.json`, the two root indexes, segment rollover and retention.                                                            |
| [`HistoryWriter`](../../server/history/HistoryWriter.js)               | Writes one segment: snapshot, event and log chunks, checkpoints, `manifest.json`, `done`.                                                                    |
| [`ChunkStream`](../../server/history/helpers/ChunkStream.js)           | Appends lines to a chunk file and rotates to the next file by duration or line count.                                                                        |
| [`AppendIndex`](../../server/history/helpers/AppendIndex.js)           | Appends one line per marker to a root index file.                                                                                                            |
| [`SnapshotBuilder`](../../server/history/SnapshotBuilder.js)           | Builds the full graph snapshot: every filter, its arguments and its PID properties.                                                                          |
| [`HistoryFileReader`](../../server/history/HistoryFileReader.js)       | Read side: lists sessions and serves allowed files to the History tab.                                                                                       |

Durations and limits live in [`server/config/history.config.js`](../../server/config/history.config.js).

## What is recorded, and when

Every write happens inside a session callback or a `session.post_task` task, except
`filter_args_update`, which is written while the server handles the `update_arg` request (see
[When the server does work](server.md#when-the-server-does-work)).

| Source in the server                                                                                | Collector method                                      | Written to                                                          | Cadence                                          |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------ |
| Graph stabilized (`GraphManager`, `_stabilize`)                                                     | `writeSnapshot` (first time only), then `recordGraph` | snapshot, event chunk `filters`, marker `graph-change`              | On each graph change                             |
| Monitoring loop in `server.js` (`ensureMonitoringLoop`)                                             | `recordSessionStats`, `recordCpuStats`                | event chunk `session_stats`, `cpu_stats`                            | At most once per second each (`RATE_LIMIT_US`)   |
| `session.set_filter_pid_modified_fun`                                                               | `recordPidReconfigured`                               | event chunk `filter_pid_reconfigured`, marker `pid-reconfig`        | On each reconfiguration, hidden filters excluded |
| `session.set_filter_arg_updated_fun`                                                                | `recordArgUpdated`                                    | event chunk `filter_arg_updated`, marker `args-change`              | On each argument change                          |
| `update_arg` from a browser ([`ArgumentHandler`](../../server/JSClient/Filters/ArgumentHandler.js)) | `recordFilterArgsUpdate`                              | event chunk `filter_args_update`                                    | On each update sent from the UI                  |
| GPAC logs ([`LogHub`](../../server/JSClient/Sys/Utils/LogHub.js), `sys.on_log`)                     | `handleLog`, then `flushLogs`                         | log chunk `log_batch`, error and warning facts in the journal index | Batched in the next GPAC task                    |
| Log level changed from a browser                                                                    | `recordLogConfigChanged`                              | log chunk `log_config_changed`                                      | On each change                                   |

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

| File                  | Content                                                                                                                                                      | Written                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `session.json`        | `version`, `startUs`, `segmentDurationUs`, `retentionMaxSegments`, `segments` (`index`, `fromUs`). After `close()`: `endUs`, and `toUs` on the last segment. | At the first event or log written, at each rollover, at `close()`. Replaced atomically. |
| `events_index.jsonl`  | One line per marker: `{ ts_us, type }`, with `type` `graph-change`, `pid-reconfig` or `args-change`.                                                         | Appended; flushed at most once per event or log write.                                  |
| `journal_index.jsonl` | One line per error or warning log: `{ ts_us, type }`, `type` 1 = error, 2 = warning.                                                                         | Same as above.                                                                          |

`startUs` is the time of the first event written, not the time log capture started. Logs written
before it belong to the GPAC start-up.

### Segment level

| File                       | Content                                                                                                                                                                   | Written                                                                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `snapshot.json`            | `graph_v`, `filters` (full filter objects with arguments and PID properties), `command_line`, `session_metrics`, `ts_us`. The first segment also has `log_config`.        | Segment 0: on the first graph stabilization. Next segments: at rollover.                                                                             |
| `chunks/chunk_NNNN.jsonl`  | One JSON event per line.                                                                                                                                                  | Appended; a new file every 10 seconds (`CHUNK_DURATION_US`).                                                                                         |
| `logs/logs_NNNN.jsonl`     | One `log_batch` or `log_config_changed` per line.                                                                                                                         | Appended; a new file every 10 seconds or 5000 lines (`MAX_LOG_PER_CHUNK`).                                                                           |
| `checkpoints/cp_NNNN.json` | State at the start of chunk `NNNN`: `graph_v`, `filters`, `pid_state`, `metric_defs`, and `arg_state` (the full arguments of every filter at that point).                 | When a chunk rotates after a graph, PID or argument change. Never for chunk 0, which starts from the snapshot.                                       |
| `manifest.json`            | `startUs`, `endUs`, `chunkDurationUs`, `chunkCount`, `snapshot`, `checkpoints` (`chunkIndex`, `file`), `eventChunks` and `logChunks` (`file`, `fromUs`, `toUs`, `count`). | At each chunk rotation, each checkpoint and `close()`; during the first chunk, every 2 seconds at most (`MANIFEST_REFRESH_US`). Replaced atomically. |
| `done`                     | Empty file.                                                                                                                                                               | At `close()`.                                                                                                                                        |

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

## How the History tab opens a session

A session reaches the History tab by one of two paths:

| Path                                | Picker                                                                                 | Reader                                                                                                                                                                                                                                                             | Source                                                                                   |
| ----------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| From the GPAC host                  | [`SessionPicker`](../../src/components/history/SessionPicker.tsx)                      | [`WsSessionFileReader`](../../src/services/historyService/sessionFileReader/WsSessionFileReader.ts): `list_sessions` and `read_file` over the WebSocket                                                                                                            | [`RemoteHistorySource`](../../src/services/historyService/source/RemoteHistorySource.ts) |
| From a folder on the user's machine | [`useLocalSessionFolder`](../../src/components/history/hooks/useLocalSessionFolder.ts) | [`LocalFileSessionFileReader`](../../src/services/historyService/sessionFileReader/LocalFileSessionFileReader.ts), with [`sessionFileLookup`](../../src/services/historyService/sessionFileReader/sessionFileLookup.ts) to find session roots in the picked folder | [`FileHistorySource`](../../src/services/historyService/source/FileHistorySource.ts)     |

On the server, `read_file` only serves known file names and paths of the session layout
(`HistoryFileReader`). The two sources implement the same `HistorySource` interface, so the rest
of the replay does not know where the files come from. Parsing happens in the readers and the
parsers next to them (`manifestParser`, `snapshotParser`, `sessionIndexParser`,
`journalIndexParser`). An unreadable line in a `.jsonl` file is skipped.

Both pickers call `loadFromSource` in
[`DataSourceContext`](../../src/services/dataSource/DataSourceContext.tsx), which calls
`historyController.load`.

## What happens at load

[`historyController.load`](../../src/services/historyService/historyController.ts) prepares the
replay without playing it:

1. Reads `session.json` and picks the first segment. A session without `session.json` uses the
   older single-directory layout (see below).
2. Reads that segment's `manifest.json`.
3. For a session without `endUs`, finds its real end by reading the last, unlisted chunk
   (`readOpenSessionEndUs`).
4. Builds the timeline markers from `events_index.jsonl` and `journal_index.jsonl`, and drops
   markers older than the first retained segment.
5. Creates the `ChunkLoader` and `ChunkPreloadController` of the segment.
6. Reads the segment's `snapshot.json` and gives it to `HistoryAdapter.hydrate`, which fills the
   store: graph, PIDs, arguments, metric definitions, command line, log configuration.

The first chunk is read on the first `play()`.

### Session time

The timeline shows session time: `ts_us − startUs`, where `startUs` comes from `session.json`.
Clicking a marker gives its absolute time. Because `startUs` is the first event, not the start of
log capture, errors and warnings logged during GPAC start-up come before `startUs`. They are in
the log chunks, but step 4 drops them from the markers.

### Older recordings

Sessions recorded before segments existed have no `session.json`. Their `snapshot.json`,
`manifest.json`, chunks and checkpoints sit at the session root. Their markers come from
`eventsIndex` inside `manifest.json` and from `journal_index.json`. `historyController.load`
chooses this path when `session.json` is missing; keep it working when you change the reader.

## Playback

```text
EventPlayer (requestAnimationFrame)
  ├── each event with ts_us <= now ──► HistoryAdapter.handleEvent ──► store
  └── each frame (tick)
        ├── logs with ts_us <= now ──► HistoryAdapter.handleLogEvents
        ├── expired badges         ──► HistoryAdapter.clearExpiredBadges
        └── ChunkPreloadController.ensureOneChunkAhead
```

- [`EventPlayer`](../../src/services/historyService/replay/eventPlayer.ts) advances on wall-clock
  time from the moment `play()` is called, and dispatches every event whose `ts_us` is due.
- [`ChunkPreloadController`](../../src/services/historyService/replay/chunkPreloadController.ts)
  keeps one event chunk loaded ahead of the one playing. For each event chunk it loads, it also
  loads the log chunks whose time range overlaps it (`findLogChunksInRange`).
- [`ChunkLoader`](../../src/services/historyService/chunkLoader.ts) caches two event chunks and up to
  ten log chunks.
- At the end of a segment, the player waits; `tryRolloverToNextSegment` reads the next segment's
  manifest and snapshot and appends its first chunk. The store is not re-hydrated: playback
  continues from the current state.

[`HistoryAdapter`](../../src/services/historyService/integration/historyAdapter.ts) turns each
event into the same store actions as the Live path (see
[Live and History share one store](overview.md#live-and-history-share-one-store)).

## Seek

`historyController.seek(tsUs)` rebuilds the state at `tsUs` instead of replaying the session from
the start:

1. **Cancel what is loading.** The preloader version is bumped; any read started before the seek is
   ignored when it returns.
2. **Pick the segment.** If `tsUs` is in another segment, `resolveSegmentSwitch` reads that
   segment's manifest and snapshot.
3. **Pick the chunk and the checkpoint.** `findEventChunkIndex` gives the chunk containing `tsUs`;
   `findNearestCheckpoint` gives the last checkpoint at or before it.
4. **Restore the base state.** With a checkpoint, `hydrateCheckpoint` replaces graph, PID
   properties and metric definitions, and applies the checkpoint's `arg_state` on top of
   `baseArgs`: the arguments of the last graph change the adapter replayed, or of the snapshot
   after a fresh load. Without one, the segment snapshot is used. Time series (charts) are cleared.
5. **Restore the logs.** The log view gets the last 500 logs (`MAX_LOGS_ON_SEEK`) up to `tsUs`,
   taken from the log chunks that overlap the target chunk.
6. **Replay silently.** The `session_stats` and `cpu_stats` of the previous chunk (or of the last
   chunk of the previous segment), then every event of the target chunk up to `tsUs`, go through
   the adapter in silent mode. One `flush(tsUs)` then writes the result to the store.
7. **Resume.** The player is loaded with the remaining events of the chunk, paused at `tsUs`, and
   the preloader restarts from that chunk.

After a seek, charts start with at most the previous chunk and the current one, about 20 seconds.

A checkpoint exists only for a chunk that follows a graph, PID or argument change. Between two
checkpoints nothing structural changed, so the nearest checkpoint plus the target chunk is enough
for the graph and the PIDs.

A checkpoint holds absolute state, never a difference from the previous one: the seek loads a
single checkpoint, so anything it leaves out falls back to `baseArgs`, which depends on what was
played before. Sessions recorded by older servers break this rule: their `arg_state` lists only
the filters changed since the previous checkpoint or graph change, or is missing. After a graph
change, a seek in those sessions can show an argument at its snapshot value (seeking forward) or
at a later value (seeking backward), until the next argument update of that filter.

## What can I break?

- **Older recordings.** The History tab replays sessions recorded by earlier servers, including the
  layout without `session.json`. A new field must be optional in the parsers. `session.json` and
  `manifest.json` carry `version: 1`, and `sessionIndexParser` and `manifestParser` reject any other
  value: bumping the version makes every existing recording unreadable unless the reader accepts
  both.
- **Checkpoint state.** The seek loads a single checkpoint (see [Seek](#seek)). Any state you add to
  checkpoints must be complete in each one, never only what changed since the previous checkpoint.
- **A shape shared with the Live tab.** `filters` events are built by `gpac_filter_to_minimal_object`,
  like the Live `filters` message, and `cpu_stats` events by `buildCpuStatsPayload`, like the Live
  CPU stats. `HistoryAdapter` dispatches the same store actions as the Live path. Changing one of
  them changes Live, recording and replay at once, while recordings made before the change keep the
  old shape.
- **A new file in the session layout.** The reader never lists directories: a new file must be
  listed in `manifest.json` or `session.json`. It must also be accepted by `HistoryFileReader`,
  which serves only known names and paths; otherwise `read_file` answers `file_not_allowed`.
- **Time on the GPAC thread.** Every recording write runs on the GPAC thread, so time spent there
  delays the media session. Keep the existing patterns: `ChunkStream` keeps its file open and
  appends, logs are batched (`flushLogs`), periodic stats are rate-limited (`RATE_LIMIT_US`). Do not
  open or close a file for each line.
