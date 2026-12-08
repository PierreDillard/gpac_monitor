import { Sys as sys } from 'gpaccore';
import { MAX_LOG_MESSAGE_LENGTH } from '../../../config/history.config.js';

/** Ref-counted singleton owning sys.on_log — broadcasts to all subscribers */
const logHub = {
    subscribers: new Map(),
    originalLogConfig: null,
    activeLogLevel: null,
    sending: false,

    /** Registers a client's LogManager; the first one saves GPAC's current log config and starts capturing. */
    add(id, manager) {
        const wasEmpty = this.subscribers.size === 0;
        this.subscribers.set(id, manager);
        if (wasEmpty) {
            this.originalLogConfig = sys.get_logs(true);
            sys.use_logx = true;
            sys.on_log = (tool, level, msg, tid, caller) => {
                if (this.sending) return;
                const entry = {
                    timestamp: sys.clock_us(),
                    timestampMs: Date.now(),
                    tool,
                    level,
                    message: msg?.length > MAX_LOG_MESSAGE_LENGTH ? msg.substring(0, MAX_LOG_MESSAGE_LENGTH) + '...' : msg,
                    thread_id: tid,
                    caller: caller?.idx !== undefined ? caller.idx : (caller?.name || null),
                };
                for (const manager of this.subscribers.values()) manager.handleLog(entry);
            };
        }
    },

    /** The last removal stops capturing and restores the saved log config. */
    remove(id) {
        this.subscribers.delete(id);
        if (this.subscribers.size === 0) this._teardown();
    },

    /** Force-clear everything (session end) — stops all log capture immediately */
    shutdown() {
        this.subscribers.clear();
        this._teardown();
    },

    /** Applies the level to GPAC for every client and sends each one `log_config_changed`. */
    setLogLevel(logLevel) {
        this.activeLogLevel = logLevel;
        sys.set_logs(logLevel);
        for (const manager of this.subscribers.values()) {
            manager.logLevel = logLevel;
            manager.sendToClient({ message: 'log_config_changed', logLevel });
        }
    },

    _teardown() {
        sys.on_log = undefined;
        if (this.originalLogConfig) sys.set_logs(this.originalLogConfig);
        this.originalLogConfig = null;
        this.activeLogLevel = null;
    }
};

export { logHub };
