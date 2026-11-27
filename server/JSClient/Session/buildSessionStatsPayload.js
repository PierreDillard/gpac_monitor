import { DEFAULT_FILTER_FIELDS } from '../config.js';
import { is_hidden_filter } from '../filterUtils.js';

/**
 * Collect session statistics payload from GPAC session.
 * Pure data function — no WS, no client, no history coupling.
 * Destroyed and hidden filters (monitor-owned, e.g. preview sinks) are skipped,
 * so live and recorded stats list the same filters as the graph.
 *
 * @param {object} session - GPAC session global
 * @param {string[]} [fields] - Filter fields to collect (defaults to DEFAULT_FILTER_FIELDS)
 * @returns {{ stats: object[] }}
 */
function buildSessionStatsPayload(session, fields) {
    const resolvedFields = fields || DEFAULT_FILTER_FIELDS;
    const stats = [];

    session.lock_filters(true);
    for (let i = 0; i < session.nb_filters; i++) {
        const f = session.get_filter(i);
        if (f.is_destroyed()) continue;
        if (is_hidden_filter(f)) continue;

        const obj = {};
        for (const field of resolvedFields) obj[field] = f[field];

        let allInputsEos = f.nb_ipid > 0;
        for (let j = 0; j < f.nb_ipid; j++) {
            if (!f.ipid_props(j, 'eos')) { allInputsEos = false; break; }
        }
        obj.is_eos = allInputsEos;
        obj.last_ts_sent = f.last_ts_sent || null;

        stats.push(obj);
    }

    session.lock_filters(false);

    return { stats };
}

export { buildSessionStatsPayload };
