# Generate and update the API reference

This page shows how to build the API reference of the front end, how to browse it, and how to keep
its comments true when you change the code. For the overall picture, see the
[architecture overview](../architecture/overview.md).

## What the API reference is

[TypeDoc](https://typedoc.org/) reads the TypeScript files under `src/` and the `/** … */` comments
written above their declarations, then writes a static HTML site. Each exported class, function,
hook, type and selector gets a page with its signature and its comment.

The site is built on your machine and is never committed: the comments in the code are the only
source, and the HTML is a copy you can rebuild at any time. Its settings live in
[`typedoc.json`](../../typedoc.json).

The reference covers the front end only. The server under `server/` is plain JavaScript run by
GPAC: its entry points carry the same `/** … */` comments, written with the rules of
[Document a symbol](#document-a-symbol), and you read them in your editor next to the code. For
how the server is organized, see [Server architecture](../architecture/server.md).

## Prerequisites

- Project dependencies installed with `pnpm install`, as in the [Quick Start](../../README.md#quick-start).
  TypeDoc is one of the development dependencies.

## Generate the reference

```bash
pnpm docs:api
```

The command reads every `.ts` and `.tsx` file under `src/`, except tests, and writes the site to
`dist/api/`. It prints warnings about links inside comments copied from libraries (for example the
selectors built with `createSelector`); they do not stop the generation.

`pnpm build` empties `dist/`, so run `pnpm docs:api` again after a build.

## Browse the reference

Open `dist/api/index.html` in a browser; no server is needed. The menu follows the folders of
`src/`. When you do not know where a feature lives, type a method or hook name in the search box:
`load`, for example, leads to `HistoryController.load`.

Only exported symbols appear, with their public and `protected` members. Members marked `private`
and functions that are not exported are left out. Internal logic is explained in the architecture
pages, not here; each symbol page shows the file where it is defined.

## Document a symbol

Comment only the entry points other code calls: hooks, service facades, selectors and exposed
classes. Describe the contract — what to call, what you get back, side effects, errors — not how
the code does it: a description of the implementation goes stale at the next refactor.

Put the `/** … */` block directly above the declaration it documents. A block placed above another
declaration is shown on that one.

The comment on [`HistoryController.load`](../../src/services/historyService/historyController.ts)
is the model:

```ts
/**
 * Opens a recorded session and shows its initial state, without starting playback.
 *
 * The store is reset and filled with the snapshot of the first retained segment (the session
 * start, unless retention purged older segments); the player stays `idle` until
 * {@link HistoryController.play} or
 * {@link HistoryController.seek} is called.
 *
 * @param source - Where the recording is read from: a local folder or the server.
 * @param dispatch - Store dispatch, used only by the internal `HistoryAdapter`.
 * @throws Error when the first segment (or an unsegmented session) has no manifest.
 */
async load(source: HistorySource, dispatch: AppDispatch) {
```

`{@link …}` becomes a link to the other symbol's page; `@param` and `@throws` become the
Parameters and Throws sections.

## Keep comments true

A comment is part of the contract it describes. When you change what a documented symbol takes,
returns or does, update its comment in the same commit.

TypeDoc catches names that no longer exist. Run `pnpm docs:api` after a change and read every
warning except the ones about comments copied from libraries, described in
[Generate the reference](#generate-the-reference):

| Warning | Cause | Fix |
| --- | --- | --- |
| `Failed to resolve link to "…" in comment for …` | A `{@link …}` names a symbol that was renamed, moved or removed. | Point the link at the new name, or remove it. |
| `The signature … has an @param with name "…", which was not used` | A parameter was renamed or removed, and its `@param` line was not. | Rename or remove the `@param` line. |

TypeDoc cannot see a description that has become false. If `load` started playback, its comment
would still say "without starting playback" and no warning would appear. When you change a
behavior, read the comment above the symbol as well as the code.

## Expected result

After `pnpm docs:api`, `dist/api/index.html` opens in a browser with the folders of `src/` in the
menu. Searching for `load` leads to `HistoryController.load`: its description, a Parameters section
for `source` and `dispatch`, a Throws section, and links to `play` and `seek`.

The only warnings left are the ones about comments copied from libraries, described in
[Generate the reference](#generate-the-reference). Every other warning points to a comment to fix.
