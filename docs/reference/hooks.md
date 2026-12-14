# Shared hooks

The React hooks any part of the front end can use, grouped by need. Look here before you write a new
one. For the overall picture, see the [architecture overview](../architecture/overview.md).

This page covers only the shared hooks, in [`src/shared/hooks/`](../../src/shared/hooks/): those that
serve the whole app, or a component shared by several views. The app has many other hooks, not listed
here. Most of them serve a single view and live in a `hooks/` folder inside that view, under
[`src/components/views/`](../../src/components/views/). `pnpm docs:api` generates the signature of
every exported hook (see [Generate and update the API reference](../how-to/api-reference.md)).

## Store

| Hook                                                | What it does                     |
| --------------------------------------------------- | -------------------------------- |
| [`useAppSelector`](../../src/shared/hooks/redux.ts) | Reads the store, with its types. |
| [`useAppDispatch`](../../src/shared/hooks/redux.ts) | Returns the typed `dispatch`.    |

## Mode and connection

| Hook                                                                      | What it does                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`useDataMode`](../../src/shared/hooks/data/useDataMode.ts)               | Tells whether the tab is Live or History.                                                                                                                                                                                                                                                                                                                         |
| [`useServiceReady`](../../src/shared/hooks/connection/useServiceReady.ts) | Opens the Live connection if needed and tells when it is ready. `retry` clears the session data and tries to connect again after a failure; if a connection is already open or in progress, it is reused. `retry` does nothing in History, when the hook is disabled, or without a server address. In History, the hook never connects and `isReady` stays false. |
| [`useGpacService`](../../src/shared/hooks/connection/useGpacService.ts)   | Returns the Live service. Call it from a hook, not from a component.                                                                                                                                                                                                                                                                                              |

## Session and filter data

| Hook                                                                                                  | What it does                                                                                                                     |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| [`useCommandLine`](../../src/shared/hooks/data/useCommandLine.ts)                                     | Returns the GPAC command line, and requests it in Live, once connected, if the store does not have it.                           |
| [`useFilterAlerts`](../../src/shared/hooks/filters/useFilterAlerts.ts)                                | Tells whether a filter has logged errors or warnings.                                                                            |
| [`useFilterChangeStatus`](../../src/shared/hooks/filters/filterChangeStatus/useFilterChangeStatus.ts) | Tells whether to show the "PID reconfigured" and "argument updated" badges of a filter. In Live, they disappear after 3 seconds. |

## Charts

| Hook                                                                            | What it does                                                                     |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [`useChartDuration`](../../src/shared/hooks/data/useChartDuration.ts)           | Holds the time window of a chart and remembers it in the browser.                |
| [`useAdaptiveChartHeight`](../../src/shared/hooks/ui/useAdaptiveChartHeight.ts) | Computes a chart height from the window height, between a minimum and a maximum. |

## Interface

| Hook                                                                                  | What it does                                                                              |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [`useSidebar`](../../src/shared/hooks/ui/useSidebar.ts)                               | Opens the arguments of a filter or the properties of a PID in the sidebar, and closes it. |
| [`useOpenLogsWidget`](../../src/shared/hooks/ui/useOpenLogsWidget.ts)                 | Applies a filter to the logs and opens the Logs widget if it is closed.                   |
| [`useToast`](../../src/shared/hooks/ui/useToast.ts)                                   | Shows and dismisses notifications, three at most.                                         |
| [`useSearchFilter`](../../src/shared/hooks/filters/useSearchFilter.ts)                | Filters a list with a search text, ignoring case.                                         |
| [`useSessionSourceIndicator`](../../src/shared/hooks/ui/useSessionSourceIndicator.ts) | Returns the "Live" or "History" label and its tone.                                       |

## Already wired

The application shell already calls these hooks. Do not call them again from a widget.

| Hook                                                                                          | What it does                                                |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| [`useConnectionStatusSync`](../../src/shared/hooks/connection/useConnectionStatusSync.ts)     | Copies the Live connection status into the store.           |
| [`useWebSocketNotifications`](../../src/shared/hooks/connection/useWebSocketNotifications.ts) | Shows connection, error and protocol version notifications. |
| [`useLayoutManager`](../../src/shared/hooks/ui/useLayoutManager.ts)                           | Loads, saves and deletes dashboard layouts.                 |
