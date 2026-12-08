import { MessageHandler } from './Messaging/MessageHandler.js';
import { SessionStatsManager } from './Session/SessionStatsManager.js';
import { SessionManager } from './Session/SessionManager.js';
import { FilterManager } from './Filters/FilterManager.js';
import { CpuStatsManager } from './Sys/CpuStatsManager.js';
import { LogManager } from './Sys/LogManager.js';
import { CommandLineManager } from './CommandLineManager.js';
import { PreviewManager } from './Preview/PreviewManager.js';
import { buildMonitorConfigPayload } from './buildMonitorConfigPayload.js';

/**
 * Per-connection state: one JSClient per WebSocket client, owning its managers and subscriptions.
 * `client` is the GPAC RMT client; `ensureMonitoringLoop` and `historyCollector` are shared by all clients.
 */
function JSClient(id, client, all_clients, ensureMonitoringLoop, historyCollector) {
    this.id = id;
    this.client = client;
    this.ensureMonitoringLoop = ensureMonitoringLoop;
    this.historyCollector = historyCollector;

    this.messageHandler = new MessageHandler(this);
    this.sessionStatsManager = new SessionStatsManager(this);
    this.sessionManager = new SessionManager(this);
    this.filterManager = new FilterManager(this);
    this.cpuStatsManager = new CpuStatsManager(this);
    this.logManager = new LogManager(this);
    this.commandLineManager = new CommandLineManager(this);
    this.previewManager = new PreviewManager(this);

    this.on_client_data = function(msg) {
        this.messageHandler.handleMessage(msg, all_clients);
    };

    this.sendMonitorConfig = function() {
        this.client.send(JSON.stringify(buildMonitorConfigPayload()));
    };

    /**
     * Stops every subscription and preview of this client; errors are logged, never thrown.
     * Does not close the socket nor remove the client from the shared list.
     */
    this.cleanup = function() {
        try {
            this.logManager.forceUnsubscribe();
            this.sessionStatsManager.cleanup();
            this.cpuStatsManager.cleanup();
            this.filterManager.cleanup();
            this.previewManager.cleanup();
        } catch (error) {
            print(`JSClient ${this.id}: Error during cleanup: ${error}`);
        }
    };
}

export { JSClient };