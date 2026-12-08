import * as std from 'std';
import * as os from 'os';
import { ChunkStream } from './helpers/ChunkStream.js';
import { CHUNK_DURATION_US, MAX_LOG_PER_CHUNK, MANIFEST_REFRESH_US } from '../config/history.config.js';

/** Writes `content` to `path` through a .tmp file and a rename, so a reader never sees a half-written file. Logs and returns on failure. */
function writeFileAtomic(path, content) {
    const tmpPath = `${path}.tmp`;
    const tmpFile = std.open(tmpPath, 'w');
    if (!tmpFile) { print(`[HistoryWriter] Failed to write ${tmpPath}`); return; }
    tmpFile.puts(content);
    tmpFile.close();
    const err = os.rename(tmpPath, path);
    if (err !== 0) { print(`[HistoryWriter] Failed to rename ${tmpPath} to ${path} (errno ${err})`); }
}

// Zero-padded so lexicographic sort (used by HistoryFileReader.listSessions) matches
// chronological order, unlike a raw epoch-ms folder name.
function formatSessionId(date) {
    const pad = (value) => String(value).padStart(2, '0');
    const datePart = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    const timePart = `${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
    return `${datePart}_${timePart}`;
}

/**
 * HistoryWriter - writes one segment's chunks/logs/checkpoints/manifest to disk.
 * HistorySessionWriter passes (segmentsDir, 'NNNN'): `sessionId` is the segment number.
 * @param {string} historyDir
 * @param {string} [sessionId]
 */
function HistoryWriter(historyDir, sessionId) {
    const baseDir = historyDir;
    const id = sessionId || formatSessionId(new Date());
    const dir = `${baseDir}/${id}`;
    const chunksDir = `${dir}/chunks`;
    const logsDir = `${dir}/logs`;
    const checkpointsDir = `${dir}/checkpoints`;

    this.sessionId = id;
    this.sessionDir = dir;
    this.snapshotPath = `${dir}/snapshot.json`;

    this._initialized = false;
    this._events = null;
    this._logs = null;
    this._sessionStartUs = null;
    this._lastEventUs = null;
    this._checkpoints = [];
    this._lastManifestUs = null;

    this._init = function() {
        if (this._initialized) return;
        this._initialized = true;
        try { os.mkdir(baseDir); } catch (_e) {}
        try { os.mkdir(dir); } catch (_e) {}
        try { os.mkdir(chunksDir); } catch (_e) {}
        try { os.mkdir(logsDir); } catch (_e) {}
        try { os.mkdir(checkpointsDir); } catch (_e) {}
        const [, statErr] = os.stat(dir);
        if (statErr !== 0) print(`[HistoryWriter] Cannot create ${dir} — check the -rmt-log path and permissions`);
        else print(`[HistoryWriter] Recording session ${id} to ${dir}/`);
        this._events = new ChunkStream(chunksDir, 'chunk', CHUNK_DURATION_US);
        this._logs = new ChunkStream(logsDir, 'logs', CHUNK_DURATION_US, MAX_LOG_PER_CHUNK);
    };

    this._updateTimestamps = function(tsUs) {
        if (this._sessionStartUs === null) this._sessionStartUs = tsUs;
        this._lastEventUs = tsUs;
    };

    this._writeManifest = function() {
        const manifest = {
            version: 1,
            startUs: this._sessionStartUs,
            endUs: this._lastEventUs,
            chunkDurationUs: CHUNK_DURATION_US,
            chunkCount: this._events ? this._events.getChunkCount() : 1,
            snapshot: 'snapshot.json',
            checkpoints: this._checkpoints,
            eventChunks: this._events ? this._events.getAllChunksIncludingOpen() : [],
            logChunks: this._logs ? this._logs.getAllChunksIncludingOpen() : [],
        };
        writeFileAtomic(`${dir}/manifest.json`, JSON.stringify(manifest) + '\n');
        this._lastManifestUs = this._lastEventUs;
    };

    // Torn-session safety: a killed GPAC never reaches close(), so the manifest
    // must exist on disk before the first chunk rotation.
    this._maybeWriteManifest = function() {
        if (this.getCurrentChunkIndex() !== 0) return;
        if (this._lastManifestUs !== null &&
            this._lastEventUs - this._lastManifestUs < MANIFEST_REFRESH_US) return;
        this._writeManifest();
    };

    this.writeSnapshot = function(obj) {
        this._init();
        const snapshotFile = std.open(this.snapshotPath, 'w');
        if (!snapshotFile) { print(`[HistoryWriter] Failed to write snapshot`); return; }
        snapshotFile.puts(JSON.stringify(obj) + '\n');
        snapshotFile.close();
    };

    /** Same as writeEvent, for log chunks; returns nothing. */
    this.writeLog = function(jsonString, tsUs) {
        this._init();
        this._updateTimestamps(tsUs);
        if (this._logs.write(jsonString, tsUs)) this._writeManifest();
        else this._maybeWriteManifest();
    };

    /**
     * Appends an event to the current chunk; returns true when that chunk is full and the next event opens a
     * new one. Rewrites manifest.json on rotation, and during chunk 0 at most every MANIFEST_REFRESH_US.
     */
    this.writeEvent = function(jsonString, tsUs) {
        this._init();
        this._updateTimestamps(tsUs);
        const rotated = this._events.write(jsonString, tsUs);
        if (rotated) this._writeManifest();
        else this._maybeWriteManifest();
        return rotated;
    };

    /** Writes checkpoints/cp_NNNN.json, the state at the start of chunk `chunkIndex`, and rewrites the manifest. */
    this.writeCheckpoint = function(chunkIndex, obj) {
        const padded = String(chunkIndex).padStart(4, '0');
        const file = `checkpoints/cp_${padded}.json`;
        const cpFile = std.open(`${dir}/${file}`, 'w');
        if (!cpFile) { print(`[HistoryWriter] Failed to write checkpoint ${file}`); return; }
        cpFile.puts(JSON.stringify(obj) + '\n');
        cpFile.close();
        this._checkpoints.push({ chunkIndex, file });
        this._writeManifest();
    };

    /** Index of the chunk the next event goes to (0 before any write). */
    this.getCurrentChunkIndex = function() {
        return this._events ? this._events._index : 0;
    };

    this.getCurrentLogChunkIndex = function() {
        return this._logs ? this._logs._index : 0;
    };

    this.close = function() {
        if (this._events) this._events.close();
        if (this._logs) this._logs.close();
        this._writeManifest();
        const doneFile = std.open(`${dir}/done`, 'w');
        if (doneFile) doneFile.close();
    };
}

export { HistoryWriter, writeFileAtomic, formatSessionId };
