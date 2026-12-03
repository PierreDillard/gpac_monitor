const DEFAULT_FILTER_FIELDS = [
    'idx', 'status', 'bytes_done', 'bytes_sent', 'pck_sent', 'pck_done', 'time', 'nb_ipid', 'nb_opid', 'errors', 'current_errors', 'last_task_time',
];

const CPU_STATS_FIELDS = [
    'total_cpu_usage', 'process_cpu_usage',
    'process_memory', 'physical_memory', 'physical_memory_avail',
    'gpac_memory', 'thread_count',
];


const FILTER_PROPS_LITE = [
    'name', 'status', 'bytes_done', 'type', 'ID', 'nb_ipid', 'nb_opid', 'idx', 'itag', 'pck_sent', 'pck_done', 'time', 'current_errors','po'
];

const FILTER_ARGS_LITE = [];

const PID_PROPS_LITE = [];

const FILTER_SUBSCRIPTION_FIELDS = [
    'status', 'bytes_done', 'bytes_sent', 'pck_done', 'pck_sent', 'time', 'nb_ipid', 'nb_opid', 'errors', 'current_errors','last_task_time'
];

const PREVIEW = {
    DEBUG_SHOW_FILTERS: false,
    MAX_ACTIVE: 6,
    RATE_WINDOW_US: 1000000,
    MAX_REALTIME_SPEED: 1.5,
    MAX_KEYFRAMES_PER_SEC: 10,
    ALLOWED_KEYFRAMES_PER_SEC: [10, 30],
    MAX_MEDIA_AHEAD_US: 300000,
    NO_KEYFRAME_TIMEOUT_US: 10000000,
};

export { UPDATE_INTERVALS, WS_PROTOCOL_VERSION } from '../config/live.config.js';

export {
    DEFAULT_FILTER_FIELDS,
    FILTER_PROPS_LITE,
    FILTER_ARGS_LITE,
    PID_PROPS_LITE,
    FILTER_SUBSCRIPTION_FIELDS,
    PREVIEW,
};