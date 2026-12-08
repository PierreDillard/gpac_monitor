import { logHub } from './Utils/LogHub.js';

/**
 * Per-client side of LogHub: receives every captured GPAC log and sends them to its client
 * as `log_batch` messages, at most 50 ms after the first pending entry.
 */
function LogManager(client) {
    this.client = client;
    this.isSubscribed = false;
    this.logLevel = "all@warning";
    this.pendingLogs = [];
    this.batchTimer = null;

    /**
     * Starts receiving logs, or only changes the level if already subscribed. The GPAC log level is
     * shared: if another client already set one, it is kept and the requested level is ignored.
     * Either way the client receives `log_config_changed` with the level in effect.
     */
    this.subscribe = function(logLevel) {
        if (this.isSubscribed) {
            this.updateLogLevel(logLevel);
            return;
        }

        this.logLevel = logLevel;
        this.isSubscribed = true;

        try {
            logHub.add(this.client.id, this);
            if (logHub.activeLogLevel) {
                this.logLevel = logHub.activeLogLevel;
                this.sendToClient({ message: 'log_config_changed', logLevel: this.logLevel });
            } else {
                logHub.setLogLevel(this.logLevel);
            }
            this.client.ensureMonitoringLoop();
        } catch (error) {
            console.error("LogManager: Failed to start log capturing:", error);
            this.isSubscribed = false;
        }
    };

    this.unsubscribe = function() {
        if (!this.isSubscribed) return;

        try {
            this.flushPendingLogs();
            this.isSubscribed = false;
            logHub.remove(this.client.id);
            this.pendingLogs = [];
            this.batchTimer = null;
        } catch (error) {
            console.error("LogManager: Failed to stop log capturing:", error);
        }
    };

    this.handleLog = function(entry) {

        this.pendingLogs.push(entry);

        if (!this.batchTimer) {
            this.batchTimer = true;
            session.post_task(() => {
                if (!this.isSubscribed) return false;
                this.flushPendingLogs();
                return false;
            }, 50);
        }
    };

    /** No-op: tick kept for SessionManager compatibility */
    this.tick = function(now) {};

    /**
     * Changes the GPAC log level for every subscribed client (each receives `log_config_changed`),
     * and drops this client's logs not yet sent.
     */
    this.updateLogLevel = function(logLevel) {
        if (!this.isSubscribed) return;
        try {
            this.pendingLogs = [];
            logHub.setLogLevel(logLevel);
        } catch (error) {
            console.error("LogManager: Failed to update log level:", error);
        }
    };

    this.flushPendingLogs = function() {
        if (this.pendingLogs.length === 0) {
            this.batchTimer = null;
            return;
        }
        // Logs emitted by this send must not reach other subscribers, or two clients ping-pong forever
        logHub.sending = true;
        try {
            this.sendToClient({ message: 'log_batch', logs: this.pendingLogs });
        } finally {
            logHub.sending = false;
        }
        this.pendingLogs = [];
        this.batchTimer = null;
    };

    this.sendToClient = function(data) {
        if (this.client.client && typeof this.client.client.send === 'function') {
            this.client.client.send(JSON.stringify(data));
        }
    };

    this.forceUnsubscribe = function() {
        try {
            this.flushPendingLogs();
            this.isSubscribed = false;
            logHub.remove(this.client.id);
            this.pendingLogs = [];
            this.batchTimer = null;
        } catch (error) {
            console.error("LogManager: Error during force cleanup:", error);
        }
    };

    /**
     * Stops log capture for all clients and restores GPAC's original log config.
     * Logs not yet sent are dropped, not flushed.
     */
    this.handleSessionEnd = function() {
        logHub.shutdown();
        this.isSubscribed = false;
        this.pendingLogs = [];
        this.batchTimer = null;
    };
}

export { LogManager };
