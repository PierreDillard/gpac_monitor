import { DEFAULT_FILTER_FIELDS, UPDATE_INTERVALS } from '../config.js';
import { cacheManager } from '../Cache/CacheManager.js';
import { buildSessionStatsPayload } from './buildSessionStatsPayload.js';

/**
 * SessionStatsManager - Manages session statistics collection
 *
 * Responsibilities:
 * - Subscribe/unsubscribe to session stats
 * - Send session_stats messages to client
 */
function SessionStatsManager(client) {
    this.client = client;
    this.isSubscribed = false;
    this.interval = UPDATE_INTERVALS.SESSION_STATS;
    this.fields = [];
    this.lastSentMetrics = '';
    this.lastSent = 0;

    this.subscribe = function() {
        this.isSubscribed = true;
        this.interval = UPDATE_INTERVALS.SESSION_STATS;
        this.fields = DEFAULT_FILTER_FIELDS;
        this.lastSent = 0;
    };

    this.unsubscribe = function() {
        this.isSubscribed = false;
    };

    /**
     * Collect session statistics and send to client
     * Called by SessionManager on each tick
     * Also sends `session_metrics` (metric definitions), only when they changed since the last send to this client.
     */
    this.tick = function(now) {
        if (!this.isSubscribed) return;
        if (now - this.lastSent < this.interval * 1000) return;
        this.lastSent = now;

        // Use cache to avoid redundant serialization for multiple clients
        const serialized = cacheManager.getOrSet('session_stats', 50, () => JSON.stringify({
            message: 'session_stats',
            ts_us: now,
            stats: buildSessionStatsPayload(session, this.fields).stats
        }));

        if (this.client.client) {
            this.client.client.send(serialized);
        }

        const sessionMetrics = session.session_metrics;
        if (sessionMetrics && sessionMetrics !== this.lastSentMetrics && this.client.client) {
            this.lastSentMetrics = sessionMetrics;
            this.client.client.send(JSON.stringify({
                message: 'session_metrics',
                data: sessionMetrics
            }));
           
        }
    };

    this.cleanup = function() {
        this.isSubscribed = false;
        this.lastSentMetrics = '';
    };

    this.handleSessionEnd = function() {
        this.unsubscribe();
    };
}

export { SessionStatsManager };
