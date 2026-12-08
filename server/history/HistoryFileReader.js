import * as std from 'std';
import * as os from 'os';

const ALLOWED_EXACT_FILES = ['snapshot.json', 'events.jsonl', 'manifest.json', 'logs.jsonl', 'journal_index.json', 'journal_index.jsonl', 'session.json', 'events_index.jsonl'];
const VALID_SESSION_ID = /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/;
const VALID_CHUNK_FILE = /^chunks\/chunk_\d{4}\.jsonl$/;
const VALID_LOG_CHUNK_FILE = /^logs\/logs_\d{4}\.jsonl$/;
const VALID_CHECKPOINT_FILE = /^checkpoints\/cp_\d{4}\.json$/;
const VALID_SEGMENT_FILE = /^segments\/\d{4}\/(chunks\/chunk_\d{4}\.jsonl|logs\/logs_\d{4}\.jsonl|checkpoints\/cp_\d{4}\.json|manifest\.json|snapshot\.json)$/;

/**
 * Read-only access to recorded sessions under `historyDir`, backing `list_sessions` and `read_file`.
 * Only whitelisted paths are served; sessionId must match `YYYY-MM-DD_HH-MM-SS`.
 */
function HistoryFileReader(historyDir) {
    const baseDir = historyDir;

    /**
     * Returns one entry per session directory holding data, newest first. For segmented sessions the
     * has* flags describe the first segment; `sizeBytes` is only set for legacy `events.jsonl`.
     */
    this.listSessions = function () {
        const sessions = [];
        if (!baseDir) return sessions;
        const [entries, err] = os.readdir(baseDir);
        if (err) return sessions;

        for (const entry of entries) {
            if (!VALID_SESSION_ID.test(entry)) continue;
            const dir = `${baseDir}/${entry}`;
            const hasSessionIndex = fileExists(`${dir}/session.json`);
            const sessionIndex = hasSessionIndex ? readJson(`${dir}/session.json`) : null;
            const firstSegment = sessionIndex && sessionIndex.segments && sessionIndex.segments[0];
            const dataDir = firstSegment ? `${dir}/segments/${String(firstSegment.index).padStart(4, '0')}` : dir;
            const hasSnapshot = fileExists(`${dataDir}/snapshot.json`);
            const hasManifest = fileExists(`${dataDir}/manifest.json`);
            const hasEvents = fileExists(`${dir}/events.jsonl`);
            if (!hasSnapshot && !hasManifest && !hasEvents && !hasSessionIndex) continue;
            const hasCheckpoints = dirHasFiles(`${dataDir}/checkpoints`, /^cp_\d{4}\.json$/);
            const sizeBytes = hasEvents ? fileSize(`${dir}/events.jsonl`) : 0;
            const isComplete = sessionIndex ? sessionIndex.endUs !== undefined : fileExists(`${dir}/done`);
            sessions.push({ sessionId: entry, hasSnapshot, hasEvents, hasManifest, hasCheckpoints, sizeBytes, isComplete, hasSessionIndex });
        }
        sessions.sort((a, b) => (a.sessionId < b.sessionId ? 1 : a.sessionId > b.sessionId ? -1 : 0));
        return sessions;
    };

    /**
     * Reads one file, `fileName` being relative to the session directory. Never throws: returns
     * `{ ok: true, content }` or `{ ok: false, error, detail }` (session_not_found, file_not_allowed,
     * file_not_found, read_error).
     */
    this.readFile = function (sessionId, fileName) {
        if (!baseDir || !VALID_SESSION_ID.test(sessionId)) {
            return { ok: false, error: 'session_not_found', detail: `Invalid sessionId: ${sessionId}` };
        }
        const isAllowed = ALLOWED_EXACT_FILES.includes(fileName) || VALID_CHUNK_FILE.test(fileName) || VALID_LOG_CHUNK_FILE.test(fileName) || VALID_CHECKPOINT_FILE.test(fileName) || VALID_SEGMENT_FILE.test(fileName);
        if (!isAllowed) {
            return { ok: false, error: 'file_not_allowed', detail: `File not allowed: ${fileName}` };
        }
        const path = `${baseDir}/${sessionId}/${fileName}`;
        const file = std.open(path, 'r');
        if (!file) {
            return { ok: false, error: 'file_not_found', detail: `${fileName} not found in session ${sessionId}` };
        }
        try {
            const content = file.readAsString();
            return { ok: true, content };
        } catch (e) {
            return { ok: false, error: 'read_error', detail: String(e) };
        } finally {
            file.close();
        }
    };
}

function fileExists(path) {
    const file = std.open(path, 'r');
    if (!file) return false;
    file.close();
    return true;
}

function readJson(path) {
    const file = std.open(path, 'r');
    if (!file) return null;
    try { return JSON.parse(file.readAsString()); } catch (_e) { return null; } finally { file.close(); }
}

function fileSize(path) {
    const [stat, err] = os.stat(path);
    if (err) return 0;
    return stat.size || 0;
}

function dirHasFiles(dir, pattern) {
    const [entries, err] = os.readdir(dir);
    if (err) return false;
    return entries.some(entry => pattern.test(entry));
}

export { HistoryFileReader };
