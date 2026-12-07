# Server architecture

This page explains the GPAC-side server in [`server/`](../../server/): what runs it, which object
owns which state, how a browser request reaches its handler, and when the server does work. It is
for contributors who change a server handler or a recorded message. Read the
[architecture overview](overview.md) first.

## The server in one picture

```mermaid
flowchart LR
  BROWSER["Browser tab"] <-->|"WebSocket"| CLIENT

  subgraph GPAC["GPAC process"]
    SESSION["GPAC session"] --> SERVER["server.js"]
    SERVER --> GRAPH["GraphManager"]
    SERVER --> CLIENT["JSClient<br/>one per connection"]
    GRAPH --> CLIENT
    CLIENT --> MANAGERS["Managers<br/>one per feature"]
    SERVER --> HISTORY["history/<br/>record and read sessions"]
  end

  HISTORY <--> DISK[("Session directory")]
```

- [`server.js`](../../server/server.js) receives the GPAC session events and the new connections.
  It creates one [`JSClient`](../../server/JSClient/index.js) per connection, and each `JSClient`
  holds one manager per feature (filters, session stats, CPU, logs, preview, command line).
- [`GraphManager`](../../server/GraphManager.js) rebuilds the filter graph when it changes and sends
  it to every `JSClient`.
- [`history/`](../../server/history/) records the session on disk when GPAC runs with
  `-rmt-log=<dir>`, and serves the recorded files to the History tab.
