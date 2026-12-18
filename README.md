# Herdr "Terminals + Mods" layout

Custom layout for the [Herdr](https://herdr.dev) desktop app: Terminals layout plus a Mods panel, a full-width status bar, and panel buttons.

- Top bar: tabs + buttons for Files, Changes, Pipeline, Mods and Command
- Left sidebar: usage meter, Spaces, Agents (one line per agent: its task)
- Right: Mods panel listing every installed mod (click to open / split)
- Bottom: thin (18px) full-width status bar

## Install
Copy into `~/.config/herdr-app/`:
- `layouts/terminals-mods.json` and `.svg`
- each folder in `mods/`

Then switch with `herdr-app do layout.switch '{"name":"terminals-mods"}'`.

## Dependencies
- The layout uses the third-party `agent-usage` mod from
  [herdr-powertools](https://github.com/stefanoginella/herdr-powertools/tree/main/packages/agent-usage)
  (not included; install it separately or remove the `usage-side` block).
- `files`, `changes`, `pipeline-status` panels are optional; their buttons need those mods.
- `mods/*-mods` are clones of Herdr's shipped `terminals-bar`, `agents`, `workspace-status`.

Optional key: `"layout:terminals-mods": {"cmd-alt-b": "layout.toggle:mods"}` in `keys.json`.
