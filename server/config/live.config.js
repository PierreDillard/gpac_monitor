const UPDATE_INTERVALS = {
    SESSION_STATS: 1000,
    FILTER_STATS: 1000,
    CPU_STATS: 500,
};

// Bump on any front<->server CONTRACT change (new message, new field the front relies on,
// changed semantics)
const WS_PROTOCOL_VERSION = 1.1;

export {
    UPDATE_INTERVALS,
    WS_PROTOCOL_VERSION,
};
