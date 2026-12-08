import { Sys as sys } from 'gpaccore';
function CommandLineManager(client) {
    this.client = client;

    /** Returns the GPAC command line (`sys.args` joined by spaces), or nothing if unavailable. */
    this.getCommandLine = function() {
        try {
            if (typeof sys !== 'undefined' && sys.args) {
                if (Array.isArray(sys.args) && sys.args.length > 0) {
                    const commandLine = sys.args.join(' ');
                    return commandLine;
                }
            }
        } catch (e) {
            print("[CommandLineManager] Error getting command line: " + e);
            return null;
        }
    };



    /**
     * Send command line to client
     */
    this.sendCommandLine = function() {
        this.client.client.send(JSON.stringify({
            message: 'command_line_response',
            commandLine: this.getCommandLine() || null
        }));
    };
}

export { CommandLineManager };
