import { DEFAULT_FILTER_FIELDS, UPDATE_INTERVALS } from '../config.js';
import { cacheManager } from '../Cache/CacheManager.js';
import { is_hidden_filter } from '../filterUtils.js';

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
     */
    this.tick = function(now) {
        if (!this.isSubscribed) return;
        if (now - this.lastSent < this.interval * 1000) return;
        this.lastSent = now;

        // Use cache to avoid redundant serialization for multiple clients
        const serialized = cacheManager.getOrSet('session_stats', 50, () => {
            const stats = [];

            session.lock_filters(true);
            for (let i = 0; i < session.nb_filters; i++) {
                const f = session.get_filter(i);
                if (f.is_destroyed()) continue;
                if (is_hidden_filter(f)) continue;

                const obj = {};

                // Collect standard fields
                for (const field of this.fields) {
                    obj[field] = f[field];
                }

                // Calculate is_eos (all input PIDs are EOS)
                let allInputsEos = f.nb_ipid > 0;
                for (let j = 0; j < f.nb_ipid; j++) {
                    if (!f.ipid_props(j, 'eos')) {
                        allInputsEos = false;
                        break;
                    }
                }
                obj.is_eos = allInputsEos;

                // Media timestamp of last packet sent (Fraction or null)
                obj.last_ts_sent = f.last_ts_sent || null;

                stats.push(obj);
            }

            session.lock_filters(false);

            return JSON.stringify({
                message: 'session_stats',
                ts_us: now,
                stats
            });
        });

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
