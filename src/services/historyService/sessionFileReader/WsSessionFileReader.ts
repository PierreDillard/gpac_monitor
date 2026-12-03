import type {
  HistorySnapshot,
  HistoryEvent,
  LogEvent,
  JournalIndex,
} from '../types';
import type {
  HistoryManifest,
  HistorySessionIndex,
  ManifestEventEntry,
} from '../source/types';
import type { SessionInfo } from './types';
import { parseEventsJsonl, parseLogEventsJsonl } from '../loader/eventLoader';
import { parseManifest } from '../manifestParser';
import { parseSnapshot } from '../snapshotParser';
import { parseJournalIndex, parseJournalJsonl } from '../journalIndexParser';
import { parseSessionIndex, parseEventsIndex } from '../sessionIndexParser';

function segmentFile(file: string, segmentDir?: string): string {
  return segmentDir ? `${segmentDir}/${file}` : file;
}

function fileContent(response: Record<string, unknown>): string {
  if (typeof response.content !== 'string') {
    throw new Error(`read_file response without content: ${response.file}`);
  }
  return response.content;
}

function isSessionInfo(value: unknown): value is SessionInfo {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>).sessionId === 'string'
  );
}

/**
 * WsSessionFileReader — reads history sessions from a remote GPAC server over WebSocket.
 * Opens its own dedicated WS connection (separate from the live monitoring socket).
 * Delegates all file I/O to HistoryFileReader.js on the server via list_sessions/read_file commands.
 * Read by ChunkLoader through RemoteHistorySource, which adapts it to HistorySource.
 */
export class WsSessionFileReader {
  private ws: WebSocket | null = null;
  private pending = new Map<
    string,
    {
      resolve: (value: Record<string, unknown>) => void;
      reject: (reason: unknown) => void;
    }
  >();

  constructor(private address: string) {}

  async connect(): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN) return;

    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.address);
      this.ws.binaryType = 'arraybuffer';
      this.ws.onopen = () => resolve();
      this.ws.onerror = (e) => reject(e);
      this.ws.onmessage = (event) => this.handleMessage(event);
      this.ws.onclose = () => {
        this.ws = null;
        for (const { reject } of this.pending.values()) {
          reject(new Error('WebSocket closed'));
        }
        this.pending.clear();
      };
    });
  }

  disconnect(): void {
    this.ws?.close();
    this.ws = null;
  }

  async listSessions(): Promise<SessionInfo[]> {
    await this.ensureConnected();
    const response = await this.sendCommand({ message: 'list_sessions' });
    const { sessions } = response;
    if (!Array.isArray(sessions) || !sessions.every(isSessionInfo)) {
      throw new Error('list_sessions response without valid sessions');
    }
    return sessions;
  }

  async readSnapshot(
    sessionId: string,
    segmentDir?: string,
  ): Promise<HistorySnapshot> {
    await this.ensureConnected();
    const response = await this.sendCommand({
      message: 'read_file',
      sessionId,
      file: segmentFile('snapshot.json', segmentDir),
    });
    return parseSnapshot(JSON.parse(fileContent(response)));
  }

  async readManifest(
    sessionId: string,
    segmentDir?: string,
  ): Promise<HistoryManifest | null> {
    await this.ensureConnected();
    try {
      const response = await this.sendCommand({
        message: 'read_file',
        sessionId,
        file: segmentFile('manifest.json', segmentDir),
      });
      return parseManifest(JSON.parse(fileContent(response)));
    } catch {
      return null;
    }
  }

  async readSessionIndex(
    sessionId: string,
  ): Promise<HistorySessionIndex | null> {
    await this.ensureConnected();
    let content: string;
    try {
      const response = await this.sendCommand({
        message: 'read_file',
        sessionId,
        file: 'session.json',
      });
      content = fileContent(response);
    } catch {
      return null;
    }
    return parseSessionIndex(JSON.parse(content));
  }

  async readEventsIndex(
    sessionId: string,
  ): Promise<ManifestEventEntry[] | null> {
    await this.ensureConnected();
    try {
      const response = await this.sendCommand({
        message: 'read_file',
        sessionId,
        file: 'events_index.jsonl',
      });
      return parseEventsIndex(parseEventsJsonl(fileContent(response)));
    } catch {
      return null;
    }
  }

  async readJournalIndex(sessionId: string): Promise<JournalIndex | null> {
    await this.ensureConnected();
    try {
      const response = await this.sendCommand({
        message: 'read_file',
        sessionId,
        file: 'journal_index.jsonl',
      });
      return parseJournalJsonl(fileContent(response));
    } catch {
      return this.readLegacyJournalIndex(sessionId);
    }
  }

  private async readLegacyJournalIndex(
    sessionId: string,
  ): Promise<JournalIndex | null> {
    try {
      const response = await this.sendCommand({
        message: 'read_file',
        sessionId,
        file: 'journal_index.json',
      });
      return parseJournalIndex(JSON.parse(fileContent(response)));
    } catch {
      return null;
    }
  }

  async readCheckpoint(
    sessionId: string,
    chunkIndex: number,
    segmentDir?: string,
  ): Promise<unknown> {
    await this.ensureConnected();
    const file = segmentFile(
      `checkpoints/cp_${String(chunkIndex).padStart(4, '0')}.json`,
      segmentDir,
    );
    try {
      const response = await this.sendCommand({
        message: 'read_file',
        sessionId,
        file,
      });
      return JSON.parse(fileContent(response));
    } catch {
      return null;
    }
  }

  async readChunk(
    sessionId: string,
    chunkIndex: number,
    segmentDir?: string,
  ): Promise<HistoryEvent[]> {
    await this.ensureConnected();
    const file = segmentFile(
      `chunks/chunk_${String(chunkIndex).padStart(4, '0')}.jsonl`,
      segmentDir,
    );
    const response = await this.sendCommand({
      message: 'read_file',
      sessionId,
      file,
    });
    return parseEventsJsonl(fileContent(response));
  }

  async readLogChunk(
    sessionId: string,
    chunkIndex: number,
    segmentDir?: string,
  ): Promise<LogEvent[]> {
    await this.ensureConnected();
    const file = segmentFile(
      `logs/logs_${String(chunkIndex).padStart(4, '0')}.jsonl`,
      segmentDir,
    );
    const response = await this.sendCommand({
      message: 'read_file',
      sessionId,
      file,
    });
    return parseLogEventsJsonl(fileContent(response));
  }

  private async ensureConnected(): Promise<void> {
    if (this.ws?.readyState !== WebSocket.OPEN) {
      await this.connect();
    }
  }

  private sendCommand(
    command: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    return new Promise((resolve, reject) => {
      if (!this.ws) {
        reject(new Error('WsSessionFileReader: not connected'));
        return;
      }
      const key = this.commandKey(command);
      this.pending.set(key, { resolve, reject });
      this.ws.send(`json:${JSON.stringify(command)}`);
    });
  }

  private handleMessage(event: MessageEvent): void {
    try {
      const raw =
        event.data instanceof ArrayBuffer
          ? new TextDecoder().decode(event.data)
          : (event.data as string);
      const data = JSON.parse(raw);
      const key = this.responseKey(data);
      const entry = this.pending.get(key);
      if (!entry) return;
      this.pending.delete(key);

      if (data.status === 'error') {
        entry.reject(new Error(data.detail || data.error));
      } else {
        entry.resolve(data);
      }
    } catch (e) {
      console.warn('[WsSessionFileReader] Unparseable message', e, event.data);
    }
  }

  /** Pending-request key: the command name, plus session and file for read_file */
  private commandKey(cmd: Record<string, unknown>): string {
    if (cmd.message === 'read_file')
      return `read_file:${cmd.sessionId}:${cmd.file}`;
    return cmd.message as string;
  }

  /** Pending key for a server response; a legacy read_file error without `file` falls back to
   *  the oldest pending read_file, which may not be the failed request. */
  private responseKey(data: Record<string, unknown>): string {
    if (data.command !== 'read_file') return data.command as string;
    if (data.status === 'error' && data.file === undefined)
      return this.oldestPendingReadFileKey();
    return `read_file:${data.sessionId}:${data.file}`;
  }

  /** Legacy server: read_file errors without sessionId/file */
  private oldestPendingReadFileKey(): string {
    for (const key of this.pending.keys()) {
      if (key.startsWith('read_file:')) return key;
    }
    return 'read_file:';
  }
}
