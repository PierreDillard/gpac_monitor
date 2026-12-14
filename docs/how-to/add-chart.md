# Add a chart

This page shows how to add a chart to the view of a filter, from data that is already in the
store. It is for developers who add a curve or a new chart to a widget. It follows the Status
chart from end to end; for where charts sit among the other layers, see the
[architecture overview](../architecture/overview.md).

## Before you start

- **The data is in the store.** Each point carries its `sessionTimeUs`, the time since the start
  of the GPAC session, and its values. The Status chart stores one array of
  `StatusMetricSample` (`sessionTimeUs`, `value`) per filter and metric
  ([`statusMetric.ts`](../../src/components/views/stats-session/types/statusMetric.ts), search
  `StatusMetricSample`). If the value is not stored yet, read
  [Add a new metric](#add-a-new-metric) first.
- **Live and History fill the same store.** Your chart does not need to know which mode is
  running: it reads points of the same format in both. How each mode fills the store is described in
  [How statistics reach the store](../architecture/live-monitoring.md#how-statistics-reach-the-store)
  and [History replay](../architecture/history-replay.md).

## How a chart gets its data

A chart reads the store in four steps. Only the hook does any work; the selector only reads and
the chart only draws.

```mermaid
flowchart LR
  store[("Store<br/>monitoredFilterSlice")] --> selector["Selector<br/>selectStatusMetricSamples"]
  selector --> hook["Chart hook<br/>useStatusMetricChartData"]
  duration["useChartDuration<br/>windowDuration"] --> hook
  hook -- "series + data" --> chart["LineHistoryChart"]
```

1. The **store** keeps the points of each metric in the order they arrive. The window cut relies
   on that order being chronological.
2. A **selector** returns one array of points per curve.
3. The **chart hook** describes each curve (`series`) and builds the table to draw (`data`). It
   cuts each curve to the time window, then puts all curves on one shared time axis
   ([`alignSeriesByTime.ts`](../../src/utils/charts/alignSeriesByTime.ts)).
4. **`LineHistoryChart`** draws `series` and `data` as they are.

The time window is a user setting. `useChartDuration` turns it into `windowDuration`, in
milliseconds: 20 s, 1 min, 5 min, 10 min, or `Infinity` to show every point still in the store
([`useChartDuration.ts`](../../src/shared/hooks/data/useChartDuration.ts)). The choice is saved in
`localStorage` under the key the chart gives. Each curve is cut back from its own last point, not
from the current time, so the window is computed the same way in Live and in History. The points
themselves can differ: Live also adds points from `filter_stats`, History only has the recorded
`session_stats`.

## Step 1: read the points with a selector

A selector returns the points of each curve, read from the store. The Status chart uses
`selectStatusMetricSamples`: give it a filter index and a list of metric keys, and it returns one
array of points per key, in the same order, or an empty array for a key with no point yet
([`monitoredFilter.ts`](../../src/shared/store/selectors/monitoredFilter.ts), search
`selectStatusMetricSamples`).

```ts
const samplesPerMetric = useAppSelector((state) =>
  selectStatusMetricSamples(state, filterIdx, selectedKeys),
);
```

For new data, add the selector to the file of its domain in `src/shared/store/selectors/` and
export it from `index.ts`. Build it with `createSelector`, so that it returns the same arrays as
long as the store has not changed. Pass it a stable list of keys, read from the store or memoized:
a new array on each render makes the selector and the chart data recompute on each render.

## Step 2: build the series and the data in a hook

The chart hook returns the two props of `LineHistoryChart`
([`useStatusMetricChartData.ts`](../../src/components/views/stats-session/monitored_filters/charts/hooks/useStatusMetricChartData.ts)):

- `series`: one `SeriesDef` per curve, with its `label` and `color`, and optionally
  `formatValue`, `fill`, `strokeWidth` and `yAxis`
  ([`chartTypes.ts`](../../src/components/common/charts/chartTypes.ts), search `SeriesDef`).
- `data`: the table to draw. `alignSeriesByTime` builds it from the points of every curve, a
  function that reads the time of a point, a function that reads its value, and `windowDuration`.

```ts
const data = useMemo(
  () =>
    alignSeriesByTime(
      samplesPerMetric,
      (sample) => sample.sessionTimeUs,
      (sample) => sample.value,
      windowDuration,
    ),
  [samplesPerMetric, windowDuration],
);

return { series, data };
```

`data` starts with the times in microseconds, then holds one column of values per curve, in the
order of `series`. A curve with no point at a given time gets `null` there, and the chart draws a
gap. Wrap `series` and `data` in `useMemo`, so they are not recomputed when their inputs keep the
same reference.

If the user can hide curves, as in the Performance chart, align every curve first, then keep only
the visible columns and their `series`
([`useFilterPerformanceChartData.ts`](../../src/components/views/stats-session/monitored_filters/charts/hooks/useFilterPerformanceChartData.ts)).
The time axis then stays the same when a curve is hidden.

## Step 3: draw the chart

Call the hook in the card of your widget and pass its result to `LineHistoryChart`
([`StatusGraphCard.tsx`](../../src/components/views/stats-session/monitored_filters/tabs/status/StatusGraphCard.tsx)):

```tsx
const chartHeight = useAdaptiveChartHeight();
const { duration, setDuration, windowDuration } = useChartDuration(
  "status_graph_duration",
  "5min",
);
const { series, data } = useStatusMetricChartData(
  filterIdx,
  selectedKeys,
  windowDuration,
);

return (
  <Card>
    <WindowDurationBadge
      value={duration}
      onChange={setDuration}
      options={["1min", "5min"]}
    />
    <LineHistoryChart
      series={series}
      data={data}
      formatX={formatCompactTime}
      formatAxisX={formatAxisTime}
      showCurrentTime
      height={chartHeight}
    />
  </Card>
);
```

- `useChartDuration` takes a `localStorage` key of its own and a default duration.
  `WindowDurationBadge` lets the user pick the window among `options`.
- `formatX` writes a time in the tooltip and above the chart (`showCurrentTime`); `formatAxisX`
  writes the axis ticks. Both come from `formatCompactTime`
  ([`time.ts`](../../src/utils/formatting/time.ts)): use them, not a formatter of your own, so
  every chart shows time the same way.
- `useAdaptiveChartHeight` sizes the chart from the window height.

Keep the chart, its hook and its card free of the mode: no `useDataMode`, no `Date.now`. The
points already carry `sessionTimeUs`, which means the same thing in Live and in History.

## Step 4: test the hook

Test the hook against a real store, filled with the same action that Live and History dispatch
([`useStatusMetricChartData.test.tsx`](../../src/components/views/stats-session/monitored_filters/charts/hooks/__tests__/useStatusMetricChartData.test.tsx)):

```tsx
const selectedKeys = ["fps"];
const store = configureStore({
  reducer: { monitoredFilter: monitoredFilterReducer },
});
store.dispatch(
  addStatusMetricSamples([
    { key: "0:fps", sample: { sessionTimeUs: 1000, value: 30 } },
  ]),
);

const { result } = renderHook(
  () => useStatusMetricChartData(0, selectedKeys, 100),
  {
    wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
  },
);
```

Check what the chart receives: the times and columns of `data` after the window cut (add a
point older than the window to see it cut), and the reference of `series`, which must stay the same
when a new point arrives and change when the curves change. Put the test in `charts/hooks/__tests__/`; for how to run it and what makes a test
useful, see [Run and add tests](testing.md#add-a-unit-test).

## Add a new metric

If the value is not in the store yet, add it once and both modes get it.

1. **Build the points in `src/utils/metrics/`.** A builder takes the raw message, the server time
   `ts_us` and the session start, and returns points with `sessionTimeUs = ts_us - sessionStartUs`
   ([`statusMetricGraph.ts`](../../src/utils/metrics/statusMetricGraph.ts), search
   `buildStatusSamplesFromStats`).
2. **Dispatch one action from both modes.** Live calls it in
   [`storeIntegration.ts`](../../src/services/gpacService/liveAdapter/storeIntegration.ts); History
   calls the same action in
   [`statsHandler.ts`](../../src/services/historyService/integration/handlers/statsHandler.ts).
   In History, also add the points to the buffer that `flushStats` writes after a seek, as
   `pendingStatusMetricSamples` does.
3. **Give the array its own bound.** Each series has a maximum number of points in
   [`monitoredFilterSlice.ts`](../../src/shared/store/slices/monitoredFilterSlice.ts):
   `maxPoints` for Performance, `maxPidSamples` for PID, `maxStatusSamples` for Status. Add one
   for your series and drop the oldest point once it is reached: a session can run for days.

## Expected result

The chart works in Live and in History, with times counted from the start of the GPAC
session. Changing the window redraws it at once, without new data. After a seek in History, the chart starts with at most about 20 seconds of
points and fills up as playback goes on; see
[Seek](../architecture/history-replay.md#seek).
