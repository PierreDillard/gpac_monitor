import { gpac_filter_to_object } from '../filterUtils.js';

function ArgumentHandler(client) {
    this.client = client;

    /**
     * Sends the full argument list of filter `idx` as a `details` message, from a posted task.
     * An unknown `idx` gets an empty `gpac_args`, not an error.
     */
    this.sendDetails = function(idx) {
        session.post_task(() => {
            let Args = [];

            session.lock_filters(true);
            for (let i = 0; i < session.nb_filters; i++) {
                let f = session.get_filter(i);
                if (f.idx == idx) {
                    const fullObj = gpac_filter_to_object(f, true);
                    Args = fullObj.gpac_args;
                    break;
                }
            }
            session.lock_filters(false);

            if (this.client.client) {
                this.client.client.send(JSON.stringify({
                    message: 'details',
                    filter: {
                        idx: idx,
                        gpac_args: Args
                    }
                }));
            }
            return false;
        });
    };

    /**
     * Sets one filter argument directly in `on_data` (no posted task; see server.md) and records it in History.
     * No reply is sent: errors are only printed on the GPAC side.
     */
    this.updateArgument = function(idx, name, argName, newValue) {
        let filter = session.get_filter('' + idx);

        if (!filter) {
            print("Error: Filter with idx " + idx + " not found");
            return;
        }

        try {
            filter.update(argName, newValue);
            if (this.client.historyCollector) {
                this.client.historyCollector.recordFilterArgsUpdate(idx, argName, newValue);
            }
        } catch (e) {
            print("Error: Failed to update argument: " + e.toString());
        }
    };
}

export { ArgumentHandler };
