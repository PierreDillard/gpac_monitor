# Add a widget

This page shows how to add a widget to the dashboard: a new tile that the user opens from the
**Widgets** menu, moves, resizes and closes. It is for developers who add a view to GPAC Monitor.
For where widgets sit among the other layers, see the
[architecture overview](../architecture/overview.md#one-screen-five-widgets).

## Before you start

- **A widget is one type, one tile.** The **Widgets** menu opens at most one tile per widget type;
  adding a type it has already opened does nothing. Detached filters open extra tiles, which do not
  count.
- **A widget reads the store.** Its data comes from selectors, the same in Live and in History; see
  [Live and History share one store](../architecture/overview.md#live-and-history-share-one-store).
  If the data is not in the store yet, add it first, as in
  [Add a new metric](add-chart.md#add-a-new-metric).

## How a widget reaches the screen

```mermaid
flowchart LR
  menu["Widgets menu"] -- "addWidget(type)" --> store[("Store<br/>activeWidgets")]
  store --> layout["DashboardLayout"] --> component["Your component"]
  registry[("widgetRegistry")] --> menu
  registry --> layout
```

1. The **Widgets menu** lists the widgets of the registry available in the current mode, Live or
   History. A click dispatches `addWidget` with the type
   ([`WidgetSelector.tsx`](../../src/components/widget/WidgetSelector.tsx)).
2. The **store** creates the widget with its default size, puts it in the first free slot of the
   grid and adds it to `activeWidgets`
   ([`widgetUtils.ts`](../../src/shared/store/widgets/widgetUtils.ts), search `addWidgetReducer`).
3. **`DashboardLayout`** mounts the registry component of each available widget in
   `activeWidgets`
   ([`DashboardLayout.tsx`](../../src/components/layout/header/DashboardLayout.tsx), search
   `renderWidget`).

You write the component and its registry entry; the menu, the placement and the rendering follow.

## Step 1: declare the type and its icon

```ts
// src/types/ui/widget.ts
export enum WidgetType {
  // ...
  EXAMPLE = 'example-monitor',
}

// src/components/widget/widgetIcons.ts
[WidgetType.EXAMPLE]: LuActivity,
```

The string value is saved in user layouts: choose it once, never rename it. The typecheck fails
until the new type has an icon.

## Step 2: write the component

```tsx
// src/components/views/example/ExampleMonitor.tsx
const ExampleMonitor = React.memo(({ id }: { id: string }) => {
  const value = useAppSelector(selectExampleValue);

  return (
    <WidgetWrapper id={id}>
      <div className="p-2">{value}</div>
    </WidgetWrapper>
  );
});

export default ExampleMonitor;
```

`WidgetWrapper` draws the header (icon, title, close button) from the widget `id`. Extra header
content goes in `statusBadge` or `customActions`, as in
[`MetricsMonitor.tsx`](../../src/components/views/cpu/MetricsMonitor.tsx). For a widget that
waits for data, use `LoadingState` or `ConnectionErrorState`
([`src/components/common/`](../../src/components/common/)).

## Step 3: register it

```ts
// src/components/widget/registry.ts, in widgetRegistry
[WidgetType.EXAMPLE]: {
  type: WidgetType.EXAMPLE,
  title: 'Example',
  icon: widgetIcons[WidgetType.EXAMPLE],
  component: ExampleMonitor,
  defaultSize: { w: 8, h: 6 },
  minWidth: 4,
},
```

`title` appears in the menu and the header. `w` and `minWidth` count grid columns: 24 on a wide
window, fewer on a narrow one. `h` counts grid rows. The typecheck fails until the entry exists.

## Step 4 (optional): Live only, or in a supplied layout

**Live only.** A widget that makes no sense in a replay, such as Previews, goes in
`LIVE_ONLY_WIDGETS`
([`widgetAvailability.ts`](../../src/shared/store/widgets/widgetAvailability.ts)). In History, it
is then missing from the menu and from the dashboard, and every supplied layout that contains it
is hidden.

**In a supplied layout.** Add the widget to a layout of
[`layoutPresets.ts`](../../src/shared/store/widgets/layoutPresets.ts), with its place in the grid:

```ts
Dashboard: [
  // ...
  { type: WidgetType.EXAMPLE, x: 0, y: 12, w: 8, h: 6 },
],
```

`Default` is the layout shown on first launch. A layout the user saved takes priority over a
supplied one of the same name.

## Expected result

The widget is in the **Widgets** menu. A click adds it in the first free slot of the grid, marked
**Active** in the menu; a second click does nothing. The tile moves, resizes down to `minWidth`
and closes from its header. Saved in a layout, it comes back when the layout is loaded.
