# Drover

A Herdr layout for running many agents at once. Unnamed tabs are called by the title
the agent set (Claude's "✳ Fix the login redirect" reads "Fix the login redirect").
The sidebar lists your spaces, each with its agents under it, above an agent list
grouped by what needs you (drag an agent onto another space to move it there, or
onto "New space" to give it its own). ⇧⌘A searches every agent in every space and
machine, and a handful of keys make tabs behave the way they do in a browser.

![Drover](preview.png)

## This fork

A fork of [bborn/herdr-drover](https://github.com/bborn/herdr-drover). What it adds:

- **Agents under their spaces.** The Spaces list shows each space's agents below
  it with their status, most urgent first: needs you, working, done, idle. In each
  group, the agent you were on most recently comes first. Click one to go to it.
- **Both agent views.** The Agents list keeps the Needs you / Done / Working / Idle
  view (upstream now only groups by space), with the sort button to switch.
  Idle starts folded, so the list leads with what needs attention.
- **Space colors everywhere.** Agent rows show their space as a tile in the
  space's own color, instead of a gray tile and the space's name. The top bar's
  space tile uses that color too.
- **Machine in the top bar.** Once you have a machine besides this computer, the
  top bar reads machine › space › tab, so you can see where the agent runs.
- **Icon-only Files and Changes buttons** in the top bar, with a git icon for
  Changes; hover for their names.
- **Agent wall in the top bar.** With the
  [agent-wall](https://github.com/victor-falcon/herdr-mods/tree/main/agent-wall) mod
  installed (it isn't included), the top bar lists the wall's agents in tile order
  while the wall is on, each with its status. Click one to go to its tile. The wall
  also follows you: picking an agent in the sidebar or with ⇧⌘A goes to its tile,
  and one in another space brings up that space's wall. Going to a tab without an
  agent closes the wall.
- **Back to the tab you came from.** Closing the tab you're on shows the one you
  were on before it, as in a browser, not its neighbor.
- **⇧⌘A agent search**, like Chrome's tab search: a centered dialog listing every
  agent in every space and machine. The agent you were on before comes first, so
  ⇧⌘A then Enter goes back to it, and doing it again flips back. The others follow
  in the same order as the Spaces list. Type to filter by agent, space, machine or
  program; ↑/↓ (or ⌃N/⌃P) to move, Enter to go, Esc to close.
- **⌃B, as in console Herdr.** ⌃B brings up console Herdr's PREFIX bar at the
  bottom of the panes, and then its keys work: `v` splits side by side, `-` below,
  `c` opens a tab, `h`/`j`/`k`/`l` move between panes, `z` zooms, `x` closes, `e`
  opens the pane's history in your editor, and so on. `w` (NAVIGATE), `r`
  (RESIZE) and `[` (COPY, a vi-style cursor to select and copy from the history)
  each have console Herdr's bar too, and `?` opens its keybinds panel. ⌃B ⌃B
  sends ⌃B to the program.
- **A scratchpad per pane.** ⌘⇧S opens a pad under the pane you're in, five lines
  tall, ready to type in. Write the prompt there, where Enter is a new line and
  nothing gets sent by accident. Then ⌘Enter drops it into the agent's input box
  *without* pressing Enter, and you land in that box: reread it and press Enter
  to send. The pad empties itself, and ⌃Z brings the text back. Each pane has its
  own pad, saved as you type to `data/scratchpad/<terminal>.txt` in your Herdr
  folder, so it's still there after a restart. That file works both ways: an agent
  can read your draft from it, and text an agent writes to it appears in the pad.
  ⌘⇧S again, or Esc, closes it; ⌃K deletes to the end of the line. Inspired by
  [herdr-scratchpad](https://github.com/vjeantet/herdr-scratchpad) for console Herdr.

![⌃B prefix bar](prefix-bar.png)

![Agent search](agent-search.png)

![Scratchpad under an agent, with a prompt drafted](scratchpad.png)

## Install

Ask your agent in Herdr: "add the layout github.com/antonio-molins/herdr-drover". It will
read [RECIPE.md](RECIPE.md), copy `layouts/` and `mods/` into your Herdr folder,
merge `keys.json` into yours, and switch to it. Your own layout stays as it was, and
`ctrl-shift-l` switches back.

To do it by hand, copy `layouts/drover.json` to `~/.config/herdr-app/layouts/`, the
`mods/drover-*`, `mods/scratchpad`, `mods/scratchpad-toggle`, `mods/scratchpad-split` and `mods/scratchpad-split-right` folders to
`~/.config/herdr-app/mods/`, merge the sections of
`keys.json` into `~/.config/herdr-app/keys.json`, then run
`herdr-app do layout.switch '{"name":"drover"}'`.

## Keys (macOS)

| Key | What it does |
|---|---|
| ⌘T | New tab in the space's own folder |
| ⌘W | Close the tab, after asking. Its terminals keep running for a while so you can bring it back |
| ⌘⇧T | Reopen the last closed tab, with its agents still running |
| ⌘⌥P | Pin or unpin the tab's agent at the top of the agent list |
| ⇧⌘A | Search every agent in every space and machine. Enter right away goes back to the previous agent |
| ⌃B, then a key | Console Herdr's prefix keys, with its bars: `v` split, `-` split below, `c` tab, `h j k l` move, `w` navigate, `[` copy, `r` resize, `?` all of them. ⌃B ⌃B sends ⌃B to the program |
| ⌘⇧S | Open the focused pane's scratchpad below it, go to it if it's open, close it if you're in it. Works in any layout |
| ⌘D / ⌘⇧D | Split the pane right / down, as Herdr's own keys do. If the pane has its scratchpad open, or you're in the pad, the pad closes first (⌘⇧S brings it back with its text). ⌃B `v` / `-` do the same |
| ⌘Enter, in a scratchpad | Drop the text into the pane above without pressing Enter, and go there |
| ⌃Z / ⌃K / Esc, in a scratchpad | Bring back the text you last sent / delete to the end of the line / close the pad (its text is kept). A pad also closes when its pane does |
| ⌘\\ | Put the keyboard back in the tab's terminal |
| ⌘⇧\\ | Filter the agent list: `[space]`, `is:blocked`, `@machine` or any text |
| ⌘⇧B | Show or hide the spaces list |
| ⌃⌘← / ⌃⌘→ | Make the focused pane smaller or larger, one step at a time: 1/4, 1/3, 1/2, 2/3, 3/4 of its split |
| ⌃⌘= | Make every pane in the tab the same size |

The keys are for macOS only. On Linux or Windows, change `cmd` to `ctrl` and pick
keys that don't clash with your terminal.

⌃B no longer goes straight to your programs: shells use it to go back one character,
and Claude Code to run a command in the background. They get it with ⌃B ⌃B, or drop
`ctrl-b` from the `layout:drover` section of `keys.json` to give it back to them.

## On your phone

To check on your agents away from your desk, see [afkterm](https://github.com/bborn/afkterm).
You can see your Herdr spaces and tabs on your phone over Tailscale and type into any terminal.
Claude sessions are shown as a chat, and you can answer Claude's questions and permission prompts with buttons.

## Before you install

Some of these mods run programs on your machine:

- `drover-spaces` runs `git status` and `git rev-parse` in each space's folder to
  show its branch, on whichever machine the space is on, and watches the repo's
  folder so the branch stays current. It also runs `hc machine` commands to list
  your machines and to reconnect one when you ask it to.
- `drover-close-tab` runs `mkdir`, `sh` and its own `reap.sh`, which calls
  `herdr-app ls` and `herdr-app do terminal.kill` to end a closed tab's terminals
  once the reopen window has passed.
- `drover-reopen-tab` runs `~/.local/bin/herdr-app do` and `rm`.
- `scratchpad` runs `mkdir -p` once for its folder, `/bin/pwd -P` to find that
  folder's real path, and, when you send, `osascript` with its own `clip.jxa`.
  Herdr can only type text into a terminal without pressing Enter by pasting it,
  so `clip.jxa` saves your clipboard to
  `~/Library/Caches/herdr-scratchpad-clip.plist`, puts the text on it (marked
  transient, so clipboard managers skip it), and puts your clipboard back 0.7 s
  after the paste. For that reason sending works on macOS only.

Closed tabs are remembered in `data/tab-undo/` inside your Herdr folder. The agents
you visit are remembered, most recent first, in Herdr's shared state
(`agents.recent`, at most 50). `drover-agent-search` runs no programs.
`drover-prefix` runs `sh`, `mktemp` and `hc read` only for ⌃B `e`, which saves the
pane's history to a temporary file and opens it in `$EDITOR`; the file is deleted
when the editor quits. None of the
mods make web requests.

If the Files and Changes buttons are missing from the top bar, Herdr's welcome
turned those panels off: they show only when the shared `workspace.panels` lists
them. Running `app.welcome` again lets you pick them.

## Try it without installing

`scripts/demo.sh` opens a second Herdr window with Drover and a few demo agents. It
has its own Herdr folder and its own herdr-core session, so your spaces and
terminals aren't affected. `scripts/demo.sh stop` closes it and deletes its folder.

## Changing it

The spaces list and agent list can give each space a fixed logo and color: fill in
`ICONS` and `SPACE_COLORS` near the top of `mods/drover-spaces/main.js`, and the
same tables in `mods/drover-agents/main.js`. Without them, every space gets an
automatic color, and the agent list and agent search use it too.

If you write a mod of your own, create its `mod.json` (with `"place": "none"` for an
overlay) before its `main.js`. The first time Herdr sees a mod folder, it docks the
mod into the shown layout unless `mod.json` says otherwise, and a docked copy whose
folder is later removed stays behind as an empty panel.

## License

Apache-2.0. `drover-chrome`, `drover-spaces`, `drover-agents` and `drover-tabs`
are modified copies of mods that ship with [Herdr](https://herdr.dev), which is
also Apache-2.0; [RECIPE.md](RECIPE.md) lists what changed in each.
`drover-agent-search`, `drover-prefix`, `scratchpad`, `scratchpad-toggle`,
`scratchpad-split` and `scratchpad-split-right` are new in this fork.
