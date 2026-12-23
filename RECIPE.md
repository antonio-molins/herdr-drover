# Drover

Herdr's main layout, tuned for running many agents at once. On the left you get a sidebar with your spaces on top and every agent below them, and you can filter the agents by space, status, machine or text. Across the top, each tab is named after what its agent is doing (Claude's "✳ fix login" reads "fix login"), and you can drag tabs to reorder them. Closing a tab with ⌘W asks first and keeps its agents running for 30 minutes, so ⌘⇧T can bring the tab back with everything still alive. The Herdr logo and name are gone from the top of the sidebar.

![Drover](preview.png)

## What you see

Left to right, the window is a 268 px sidebar and the work area, split by a 1 px `border` line. There is no title bar (`titlebar: "none"`); on macOS the window buttons are drawn at `[12, 16]`. The window background is `canvas`, and the layout sets no theme or fonts, so it uses the person's own.

### Sidebar (268 px, on `chrome`)

Top to bottom:

- **Top row**, 46 px, which drags the window. On macOS (outside full screen) it leaves 76 px on the left for the window buttons, then an empty spacer, then two 26 px buttons with 15 px `muted` icons and radius 6: search (opens Herdr's picker) and a sidebar toggle. Hovering a button fills it with `hover` and turns the icon `foreground`. The shipped layout shows a 20 px Herdr logo and "Herdr" here; Drover shows nothing.
- **Spaces**, half of the remaining height (at least 90 px).
  - A 31 px header: "Spaces" at 11.5 px `dim`, 16 px in, and a 26 px `+` button on the right that starts a new space.
  - One 30 px row per space (radius 8, 8 px side padding), the active one on `selected`. Each row has an 18 px avatar with radius 5: the space's first letter in 10.5 px bold `#ffffff` on its color, then the name at 13 px `foreground` (up to 150 px), then, right-aligned at 11.5 px `dim`, only what's unusual about its git checkout: the repo name when it differs from the space's name, the branch unless it's `main`, `master` or the space's own name, `↑N` ahead in `ansi2` and `↓N` behind in `ansi1`.
  - Under each space row, one 26 px row per agent in that space (radius 7, 35 px in, 57 px under a worktree row, 8 px gap): the program's 14 px icon, the agent's name at 12.5 px (`muted` when idle and not shown, else `foreground`; the same name the agents list shows), and its status mark on the right (12 px spinner, 14 px "!" square, 7 px `done` dot or 7 px ring). The agent you're on is on `selected`. Order: needs you, working, done, idle; in each, the agent you were on most recently first (`shared("agents.recent")`), then agents you never visited, by their last state change. Not drawn when the sidebar is a rail.
  - Avatar colors are picked once per space and kept, spreading six colors evenly: `#22a99a`, `#e3814f`, `#5b8def`, `#8b7cf6`, `#3fae6a`, `#d9649a`. The `~` space doesn't get one and stays `#22a99a`.
  - A space whose folder is a git worktree of another space's repo moves under that space: a 28 px row indented 22 px with a 13 px branch icon in place of the avatar.
  - Once Herdr knows another machine, the list groups spaces under 26 px machine headers ("This computer" first, then each machine by name, 11 px `dim`): a 13 px monitor or server icon, the name, the machine's state when it isn't connected, a `+` for a new space there, a 6 px dot (`ansi2` connected, `dim` otherwise) and a fold chevron. An empty machine shows "New space there".
- **Agents**, the other half (at least 90 px), with a 1 px `border` line on top.
  - A 41 px header: "Agents" at 11.5 px medium `dim`, 16 px in. On the right, a 14 px search icon (`foreground` while the filter is open) and a 14 px sort icon (a clock for Priority, layers for Grouped by space).
  - The **filter bar**, while open: 28 px tall, 12 px in from each side, radius 7, on `surface` with a 1 px border (`accent` while a filter applies, `input` otherwise). It holds a 12 px search icon, the text field (12.5 px, placeholder `[space] is:blocked @laptop text`) and a `×`. Finished filters show as pills: 5 px padding, radius 5, on `hover` (`selected` when selected), 12 px medium, with a 13 px space tile or status dot in front.
  - A **suggestion list** under the filter bar while you type a filter: radius 7, `input` border, on `surface`, 24 px rows at 12 px with a hint at 11 px `dim`. The highlighted row is on `selected`.
  - The list itself. In **Priority** view (the default) it has sections "Needs you", "Done", "Working" and "Idle", each header in its status color (Idle in `foreground`) with a count. Idle starts folded, but a filter shows its matches anyway. In **Grouped by space** view each space is a section, with a 16 px space tile before its name. Pinned agents come first under "Pinned" in both views.
  - Section headers are 28 px, 12 px semibold. From the second section on, a 1 px `border` hairline sits above the header (8 px in, 10 px above, 6 px below).
  - Agent rows are 30 px, radius 8, with a 9 px gap: an icon, the name (13 px, `muted` when idle and not shown, `foreground` otherwise, up to 200 px), the machine name at 10 px `dim` for an agent on another machine, the time since its state changed at 11 px `dim` ("<1m", "5m", "2h", "3d"), and its status on the right. The agent you're on is on `selected`.
  - The row icon: an emoji at the start of the tab's name (a tab named "🛟 support" shows 🛟 and reads "support"), else in Priority and Pinned a 16 px space tile in the space's avatar color (the color `drover-spaces` keeps in `shared("space.colors")`) followed by the agent's name alone, else the program's 16 px icon.
  - A space tile is the space's first letter or digit in white on a rounded square (radius a quarter of its size). It's `dim` gray unless the space has a color in the mod's `SPACE_COLORS` table, which is empty here.
  - Sub-agents list under their parent as 26 px rows, 39 px in, with 1.5 px `input` tree lines, a 14 px icon, their name in `muted` and their status.
  - With no agents: "No agent status yet. Agents show up here when they report their status. Older versions and agents inside tmux may not." With a filter that matches nothing: "No agents match."
- **Footer**, 69 px, with a 1 px `border` line on top: two 28 px rows with 14 px icons at 13 px, "Settings" (`muted`, with a 6 px `accent` dot when an update is ready) and "Add machine" (`dim`).

When the sidebar is narrower than 160 px it becomes a rail: spaces show their number and a `●` (blocked or done) or `·` in their status color, agents show their number and status, and a `»` at the bottom of the agents list widens it again.

### Work area

Top to bottom:

- **Tab bar**, 47 px, on `chrome` with a 1 px `border` line under it; it drags the window. On macOS it leaves room for the window buttons when the sidebar is too narrow to cover them.
  - While the sidebar is open (160 px or wider), the sidebar already lists the tabs, so the bar names only the shown one: once Herdr knows a machine besides this computer, the space's machine first (a 13 px `dim` monitor or server icon, "This computer" or the machine's name in `muted`, "›"); then the space's 15 px tile in its avatar color (from `shared("space.colors")`), the space name in `muted`, "›", the program's 14 px icon, the tab's name (12.8 px medium, up to 260 px), a "Needs you" pill, spinner or `done` dot, and its folder in `dim`. Folded to a rail or hidden, the bar is the tab strip below.
  - Tabs are 29 px, 10 px padding, radius 7, 3 px apart, 12.8 px text. The shown tab is on `raised` with a 1 px `border` outline and `foreground` text; the others are on `chrome` in `muted`.
  - Each tab has the program's 14 px icon, its name (up to 170 px, " Z" added when zoomed), a 12 px spinning `working` spinner while an agent works, a 6 px dot in `blocked` or `done`, and on the shown tab a 12 px close `×` in `dim`.
  - A tab nobody named shows the title its program set, with any leading glyphs stripped, so "✳ fix login" reads "fix login". With no title it shows the program's name, then "Terminal".
  - After the tabs: a 26 px `+` (Herdr's new menu, 250 × 512), then icon-only Files and Changes buttons (26 px squares, radius 6, 15 px `muted` icons, `foreground` on hover, on `selected` while that panel shows; their names show as tooltips). Files uses `mods/drover-chrome/files.svg` (stacked pages) and Changes `mods/drover-chrome/git-compare.svg` (Lucide git-compare). They show only for the panels listed in `shared("workspace.panels")`, which Herdr's welcome sets. On Windows and Linux without system window buttons, minimize, maximize and close follow.
- **Body**, with 8 px padding and 8 px gaps:
  - **Main**: the shown tab's panes. Each pane has radius 10, a 1 px `border` outline (1 px `accent` when focused), 8 px between panes, and Herdr's 30 px pane header always on top, even for a lone pane. Terminals have 14 px × 12 px padding on `background`.
  - **Side panel**, 368 px (280 to 900), hidden at start: Herdr's Files or Changes.
- **Status bar**, 28 px: Herdr's workspace status.

### Agent search (⇧⌘A)

A 560 px dialog, centered, on `popover`, 16 px padding, 10 px gaps, as tall as its rows (the list stops at 446 px and scrolls):

- "Search agents" at 15 px semibold, with "N agents" at 11 px `dim` on the right.
- A 36 px search field, radius 9, 1 px `accent` border, on `background`: a 15 px `dim` search icon and the input (12.8 px, placeholder "Search agents in every space and machine…").
- One 34 px row per agent (radius 8, 10 px padding, 10 px gap), the selected one on `selected`: an 18 px space tile (the space's first letter, 10.5 px bold `#ffffff`, on its avatar color, radius 5), the program's 14 px icon, the name (`muted` when idle, semibold for the agent you're on), at 11.5 px `dim` the space name plus " · machine" for another machine (up to 160 px), the time since its state changed at 11 px `dim`, and its status (12 px spinner, a "Needs you" pill, 7 px `done` dot or 7 px ring) in a 64 px right-aligned slot.
- With nothing to list: "No agents running." or "No agents match." at `dim`.

### Prefix (⌃B)

Console Herdr 0.9.5's mode bars, copied from it running: one line at the bottom left of the panes, in a floating block (Herdr's frame), drawn only while a mode is on. Everything is in the terminal font (`settings().font`, else JetBrains Mono) at 13 px, 20 px tall: the mode's name as a badge (8 px padding, bold `accent_foreground` on `accent`), then the hints 16 px apart, each a bold `accent` key and a `dim` label 8 px after it:

| Mode | Bar |
|---|---|
| prefix | `PREFIX` esc cancel · ctrl+b send prefix · w workspace nav · ? keybinds |
| navigate | `NAVIGATE` esc back · ↑/↓ workspace · tab pane · ? keybinds |
| resize | `RESIZE` h/l width · j/k height · esc done |
| copy | `COPY` h/j/k/l w/b/e { } move · / ? search · n/N repeat · v/space select · y/enter copy · q/esc exit |

In copy mode, "selecting" in `accent` follows the badge while a selection is open, and typing a search replaces the hints with `/` (or `?`) and the query.

### Keybinds (⌃B ?)

Console Herdr's keybinds panel: a 760 px dialog on `popover`, in the terminal font at 13 px, 20 px lines, 10 × 8 px padding. "keybinds" (semibold) with an "esc close" button (16 px padding, `accent_foreground` on `accent`) on the right; then, in `dim`, "/ press / to filter by command or shortcut" (while filtering, "/ " and the text with a ▏ cursor); a blank line; 22 lines of the list, each section's name in `accent`, then its rows: the keys in `ansi5` in a 270 px column and the action in `foreground`, a blank line between sections; a 4 px `dim` scrollbar thumb on the right when it doesn't fit; a blank line; and in `dim` "search / · scroll j/k/↑↓/pgup/pgdn · close esc/enter". The sections and rows are console Herdr's, in its order, without its unset ones: global, navigation, workspaces / tabs, panes.

### Close dialog (⌘W)

A 440 × 190 dialog on `popover`, 18 px padding: `Close tab "{name}"?` at 15 px semibold with "Esc" at 11 px `dim` on the right, then at 13 px `muted` "Running: claude (working), zsh. You can reopen it with ⌘⇧T for 30 minutes.", plus "It's the last tab in {space}, so the space will close too." when it is. Two 32 px buttons with radius 8 at 12 px: "Cancel" on `raised` and "Close tab  ↵" on `solid`.

## How it behaves

- **Agent status**, the same in the agents list, its rows and its sections:

  | State | Agents list | Tab bar |
  |---|---|---|
  | working | 12 px spinner in `working`, one turn per 900 ms | the same spinner |
  | blocked | a "Needs you" pill: 18 px, 10.5 px semibold `blocked` on `blocked` at 15%; in the Priority view's Needs you section a 14 px "!" square | 6 px `blocked` dot |
  | done | 7 px `done` dot | 6 px `done` dot |
  | idle | 7 px ring, 1.5 px `idle` border, and a `muted` name | nothing |

  A sub-agent's error counts as blocked and its done counts as idle. A parent ranks as its most urgent sub-agent. A done agent you look at turns idle but stays in Done until you leave it.
- **Agents list.** Click a row to go to that agent's pane; click a sub-agent to peek at it. Hovering a row swaps its time for a 13 px pin button ("Pin to the top" / "Unpin"). A parent with sub-agents has a fold chevron; folded, it shows how many in the most urgent one's color. Clicking a parent's icon folds it too. Clicking a section header folds the section; folded, it shows the count, the most urgent status (Grouped view) and a chevron. The sort icon opens a 200 px menu, "Sort agents", with Priority and Grouped by space; the choice is kept for every agent list.
- **Filtering.** ⌘⇧\\ or the search icon opens the filter and puts the cursor in it; clicking the icon again or `×` closes it and returns the keyboard to your pane. The filter understands:
  - `[name]`: agents in spaces whose name contains or fuzzily matches it. An unclosed `[na` works while typing. Several are OR'd.
  - `is:` or `status:` followed by `blocked`, `working`, `done`, `idle`, `active` (anything but idle), `pinned` or `unpinned`. `needs` and `waiting` mean blocked, `running` and `busy` mean working, `finished` means done. Several statuses are OR'd.
  - `@name`: the machine an agent runs on. `@local`, `@here` and `@localhost` mean this computer. Several are OR'd.
  - Any other word must appear in, or fuzzily match, the space name, tab label, agent title or program name. Words are AND'd.

  An empty filter suggests `[space]`, `is:status` and `@machine`. Typing after `[`, `is:` or `@` suggests space names, statuses or machines (up to 8, best match first). A plain word of two letters or more suggests up to 6 spaces and machines it could mean, with none picked until you press ↓, so Enter alone keeps it as text. ↑/↓ move through suggestions, Tab or Enter takes one and turns it into a pill (deleted whole with Backspace), and clicking a suggestion takes it too. Without a choice to make, ↑/↓ move a 1 px `accent` outline through the matching agents.
- **Moving an agent to another space.** Press an agent's row and move 4 px (`LIFT_PX`): the row dims to 40% and the list's cursor becomes a closed hand. A 34 px "New space" box (radius 8, 1 px `input` border, a 12 px `+`, 12 px `dim`) appears under the list. Hovering a row or a Grouped header of another space, a row in the Spaces list on the same machine, or the New space box marks it with `selected` and a 1 px `accent` border. While lifted, a copy of the row (32 px, radius 8, on `raised`, `shadow_lg`, 95% opaque) follows the pointer inside the agents list, with "→ {space}" on the right, or "Drop on a space" when nothing is under it. Letting go moves the agent: `terminal.park`, then `space.select` and `terminal.keep {place: "tab"}`, checking `herdr-app ls` after each step (a mod's `panes()` doesn't change while its task runs) and retrying the keep up to five times; if the agent never shows up in the target space it's put back in its old one, with a toast. Then `tab.rename` with an empty name, since Herdr names a kept terminal's tab after its program, and `pane.focus`. A tab someone named that held only this agent keeps its name. For New space it first runs `space.new {folder: <the agent's folder>, machine}`, closes that space's starting shell tab once the agent is in, and asks for a name with `space.rename`. The program keeps running in its own folder; only where Herdr shows it changes. Spaces on another machine don't light up, since a terminal can't leave its machine. The Spaces list hands a drop over through `shared("agent.drop")` and the `drover-agents.drop` command; `shared("agent.drag")` (`{address, space, machine, name}`) says an agent is lifted. On a released Herdr, letting go outside both lists leaves the drag up until the next press in the agents list.
- **New space** from the agents list: a 14 px `+` in the Agents header, left of search, runs `space.new`.
- **Dragging onto the list.** While a file (or anything dragged in from another app) is held over an agent's row, the row is on `selected` with a 1 px `accent` outline, and after 600 ms (`SPRING_MS`) its pane is shown, the same as clicking it, like a spring-loaded folder in Finder. Moving off the row first cancels it. Letting go on a row shows that agent's pane too; nothing is typed into it. A drag is recognized by `on_mouse_move` reporting `pressed_button: "left"`, because Herdr turns an outside drag's moves into moves with the left button held. **This needs a Herdr whose mouse moves carry `pressed_button`, which no release has yet (herdr-app PR #523).** Until then every move arrives without it, so the row never lights up and nothing switches; letting a file go on a row still shows that agent.
- **Keyboard in the list.** Enter in the filter hands the keyboard to the list: ↑/↓ move the outline (wrapping), Enter goes to that agent and keeps the keyboard in the list, Esc clears and closes the filter, and `/` or Tab goes back to typing.
- **Tabs.** Click to show a tab. When the tab you're on closes (⌘W, its `×`, Ctrl-B ⇧X, its last pane closing or its shell exiting), the tab you were on before it in that space comes back, like a browser going back to the tab that opened it, instead of the neighbor Herdr would pick. `drover-tabs` keeps the tabs you've been on, most recent first (`trackTabs`, called from `render`, which Herdr reruns whenever the spaces change), and runs `tab.select {id}` when the one it last drew is gone. Double-click renames it. Right-click opens Herdr's tab menu. The scroll wheel over the bar goes to the next or previous tab. Click `×` on the shown tab to close it at once (this skips the dialog and can't be undone with ⌘⇧T).
- **Dragging tabs.** Press a tab and move 4 px: it lifts into a copy that follows the pointer (95% opaque with a large shadow, 50% while the pointer is off the bar), and a 50% `hover` placeholder with a `border` outline holds its slot. The other tabs slide aside over 160 ms (ease-out) as the pointer crosses their middles. Release to drop it there. The cursor is a closed hand while dragging. Let go off the bar and the drag is dropped without moving anything at the next move over the bar or the next press.
- **Spaces.** Click to switch, right-click for Herdr's space menu, and drag a row onto another in the same machine group to reorder (the dragged row dims to 50% and a 2 px `accent` line shows where it goes). The git details update when a command or an agent's turn ends there, when you `cd`, when the repo's `.git` folder changes, and at most once a minute while the window is in front. Clicking a machine header folds it. When a machine was rebuilt, its header shows "rebuilt ·" and a Connect button that removes and re-adds it.
- **Side panel.** Files and Changes open or close the panel, and each space remembers its own choice.
- **Sidebar toggle.** It narrows the sidebar to a rail (76 px on macOS, 44 px elsewhere) or restores the width it had (268 px the first time).
- **⌘W** opens the close dialog for the shown tab. Enter or "Close tab" closes it, Esc or Cancel keeps it. Closing takes the tab's terminals off screen but leaves them running, and a 6 s toast says `Closed tab "{name}"` with "Press ⌘⇧T within 30 minutes to reopen it." Clicking the toast reopens the tab. After 30 minutes the terminals are ended unless the tab was reopened or closed again since. A tab with no terminals closes right away.
- **⌘⇧T** reopens the most recently closed tab whose terminals are still running. A 320 × 60 popup 40 px from the top says "Reopening…" while it works. It goes back to the tab's space, makes a tab from the first terminal, puts the others to its right, restores its name (or leaves it unnamed), moves it to its old position and focuses the first terminal. If the space has closed since, the tab opens in the current space with a toast: `Reopened "{name}" here`, "Its space, {space}, had closed." With nothing to reopen you get "No closed tab to reopen". Up to 20 closed tabs are remembered.
- **⌘T** opens a new tab in the shown space, started in the space's folder. If the focused terminal is in a subfolder of it (or the folder itself), the new tab starts there.
- **⌘⌥P** pins the shown tab's agent to the top of the agent lists, or unpins it: the focused terminal's agent, else the first agent in the tab. With no agent it says "Nothing to pin".
- **⇧⌘A** opens the agent search with the cursor in its field. It lists every agent in every space and on every machine (`agents()`). With nothing typed, the agent you were on before comes first and is selected, so ⇧⌘A then Enter goes back to it, and doing it again flips back, like Chrome's tab search. Then every other agent in the Spaces list's order: needs you, working, done, idle, and in each the one you visited most recently first. The agent you're on comes last. Typing filters: every word must appear in the agent's name, space, machine ("this computer" for local) or program, or match the name fuzzily (its letters in order, so "fin mo" finds "Financial model"). Agents whose name holds every word come first, those starting with the first word before them, then the same order as above. ↑/↓ or ⌃N/⌃P move (wrapping, the list scrolls to follow), Enter or a click runs `pane.focus {pane}` and closes, Esc closes.
- **⌃B** is console Herdr's prefix key: press it, the PREFIX bar shows and the keyboard goes to it, then one key. The keys are console Herdr 0.9.5's defaults, done with the app's commands:

  | Key | Console Herdr | Runs |
  |---|---|---|
  | `v` / `-` | split vertical / horizontal | `pane.split {direction: "right" / "down"}` |
  | `x` / `z` | close pane / zoom pane | `pane.close`, `pane.zoom` |
  | `h` `j` `k` `l` | focus pane left / down / up / right | `pane.go {direction}` |
  | Tab / ⇧Tab | cycle pane next / previous | `pane.focus {pane}`, through the tab's panes, wrapping |
  | `r` | resize mode | RESIZE: `h`/`l` and `j`/`k` (or arrows) move the pane's edge 40 px, until Esc, Enter or `q` (`pane.resize {direction, pane, px: 40}`) |
  | `[` | copy mode | COPY, below |
  | ⇧P | rename pane | `pane.rename` (asks) |
  | `e` | edit scrollback | `hc read <terminal> --lines 100000` into a `mktemp` file on the space's machine, then `pane.split {direction: "down", argv}` running `$EDITOR` (or `vi`) on it; the pane closes, and the file is deleted, when the editor quits |
  | `c` | new tab | `mod.open:drover-new-tab` (⌘T) |
  | `n` / `p` | next / previous tab | `tab.next`, `tab.prev` |
  | `1`–`9` | switch tab 1-9 | `tab.select {index}` |
  | ⇧T / ⇧X | rename tab / close tab | `tab.rename {id}` (asks), `mod.open:drover-close-tab` (⌘W, so ⌘⇧T can bring it back) |
  | ⇧N / ⇧W / ⇧D | new / rename / close workspace | `space.new`, `space.rename {id}` (asks), `space.close {id}` (asks) |
  | ⇧G | new worktree | the shipped `worktree` dialog, `{space, folder, action: "new"}` |
  | `w` | workspace navigation | NAVIGATE, below |
  | `g` | session navigator | `mod.open:drover-agent-search` (⇧⌘A) |
  | `o` | open notification target | `pane.focus {pane}` on the latest agent that needs you, else the latest done one; "No agent needs you" when neither |
  | `b` | toggle sidebar | `layout.toggle {id: "sidebar"}` |
  | `s` | settings | `app.settings` |
  | `q` | detach | `window.minimize`: the window goes, the agents keep running |
  | ⇧R | reload config | a toast; Herdr already reloads keys, layouts and mods as they change |
  | `?` | keybinds | the Keybinds dialog |
  | ⌃B | send prefix | `terminal.send_key {keys: "ctrl-b", terminal}` |

  Every action first puts the keyboard back in the pane it was pressed from (`pane.focus`), so it acts there. Esc, or any other key, cancels. A second ⌃B arrives as the mod's `send` command: `keys.json` binds it in `mod:drover-prefix`, which wins over `layout:drover` while the bar has the keyboard. Keys are matched on `key_char` (so ⇧X is "X"), except Tab, ⇧Tab, Esc, Enter and the arrows. A click anywhere outside the bar (`on_mouse_down_out`), or the keyboard going elsewhere (checked in `render`, which Herdr reruns when focus moves), ends the mode at once. NAVIGATE's moves between panes take the keyboard back to the bar.
- **NAVIGATE** (⌃B `w`) is persistent, as in console Herdr: ↑/↓ move a cursor through the Spaces list (`shared("spaces.nav")`, drawn by `drover-spaces` as `selected` with a 1 px `accent` border, and as an `accent` border on a collapsed sidebar's numbers), Enter opens that space (`space.select {id}`), `1`–`9` open the space at that position, `h` `j` `k` `l` and the arrows move between panes and Tab / ⇧Tab cycle them while staying in the mode, `?` opens Keybinds, Esc goes back to the pane.
- **COPY** (⌃B `[`) is a vi-style cursor over the pane's screen and history, drawn as a one-cell selection (`terminal.select {at, to}`, which also scrolls the view to it). It starts at the terminal's cursor. `h` `j` `k` `l` and the arrows move a cell; `w`, `b`, `e` move by word (letters, digits and `_` are a word, other non-blank characters another, across lines); `{` and `}` jump past the paragraph to the next blank line; `0`, `^`, `$` go to the line's start, first character and end; `g` and `G` to the top of the history and the bottom; PgUp / PgDn a page and ⌃U / ⌃D half of one. `v` or Space starts (or drops) a selection at the cursor. `/` and `?` type a search forward or backward (Enter runs it, Esc cancels; case is ignored unless the query has a capital; it wraps once), and `n` / `N` repeat it the same or the other way. `y` or Enter copies the selection to the clipboard (each line's trailing blanks dropped, wrapped lines joined) with a "Copied" toast, and leaves; `q` or Esc leaves without copying. Leaving clears the selection and scrolls back to the live screen. The text is read with `terminalRows`, 128 rows at a time.
- **Keybinds** scrolls with `j`/`k`, the arrows and PgUp/PgDn; `/` starts a filter on keys and actions (Backspace edits, ⌃U clears, Esc stops filtering), and Esc, Enter or `q` close it.
- The bar's commands can be bound to keys of your own: `drover-prefix.prefix`, `drover-prefix.navigate`, `drover-prefix.copy`, `drover-prefix.resize`, `drover-prefix.keys`, and `drover-prefix.send`.
- **Recently used.** `drover-agents` keeps `shared("agents.recent")`: the addresses of the agents you've been on, most recent first, at most 50. Whenever the focused agent changes it moves to the front, and agents that are gone drop out. It only updates while Drover's sidebar is in the shown layout.
- **⌘\\** puts the keyboard back in the shown tab's pane, from the agents list or anywhere in the sidebar.
- **⌘⇧B** shows or hides the Spaces list, leaving the agents list the whole height.
- **⌃⌘←** and **⌃⌘→** make the focused pane one step smaller or larger, through 1/4, 1/3, 1/2, 2/3 and 3/4 of its split, stopping at either end. **⌃⌘=** gives every pane in the tab the same size. Nothing is drawn; with one pane in the tab they do nothing.

## Built from

- **Layout tree** (`layouts/drover.json`), a clone of Herdr's `main` layout from 0.1.12 (`cloned_from: {name: "main", version: "0.1.12"}`). Root: a `row` with `background: "canvas"`, `terminal_padding: [14, 12]`, a 1 px `border` divider, `titlebar: "none"` and `traffic_lights: [12, 16]`.
  - `sidebar`: a column, 268 px (min 44, max 480), `background: "chrome"`, `resizable: false`:
    - `brand`: 46 px block, `window_drag`, mod `drover-chrome`.
    - `sidebar-lists`: a column of `spaces` (mod `drover-spaces`) and `agents` (mod `drover-agents`), each weight 1, min 90.
    - `sidebar-footer`: 69 px block, the shipped mod `workspace-chrome` with `props: {footer: true}`.
  - `work`: a column, `resizable: false`:
    - `tabs`: 47 px block, `window_drag`, mod `drover-tabs`. This is the only size that differs from `main`, where it's 42 px.
    - `work-body`: a row, padding 8, gap 8, of `main` (`tab: "active"`; pane header mod `pane`, `reveal: "always"`, height 30, top; pane background `background`, border 1 `border`, focus 1 `accent`, radius 10, gap 8, `lone: true`) and `panel` (a column, 368 px, min 280, max 900, `hidden: true`) holding `panel-body`, a stack of `files` and `changes` (shipped mods), `active: "files"`. This fork gives `work-body` one floating block, `prefix-bar` (mod `drover-prefix`, `edge: "bottom"`, `align: "start"`), which draws nothing until ⌃B.
    - `status`: 28 px block, the shipped mod `workspace-status`.
- **Clones of shipped mods** (all `place: "none"`):
  - `drover-chrome`, from `workspace-chrome` 0.1.12. The one change: the logo and "Herdr" in the top row are replaced by an empty `flex_1` spacer, and its icons load from its own folder. Its footer mode is unchanged and unused here, since the layout uses the shipped `workspace-chrome` for the footer.
  - `drover-spaces`, from `spaces` 0.1.12. Changes: an `ICONS` table (space name in lowercase to an image path, drawn as an 18 px radius-5 picture in place of the letter avatar) and a `SPACE_COLORS` table (space name in lowercase to a hex color, written into `shared("space.colors")` over the automatic pick). Both are empty. This fork also draws each space's agents under its row (`agentRows`, with `agentName` and `agentMark`), sorted as described under Sidebar, and holds a done agent you're looking at in place until you leave it (`heldDone`), the way the agents list does. It also draws the ⌃B `w` cursor (`shared("spaces.nav")`).
  - `drover-agents`, from `agents` 0.1.12. Changes: the filter bar with its grammar, suggestions, pills and keyboard list (the `filter` and `clear` commands come through `nextCommand()`); space tiles (with the same empty `SPACE_ICONS` and `SPACE_COLORS` tables) in Priority and Pinned rows, in Grouped headers and in pills; a leading emoji in a tab name used as the row icon; restyled section headers (28 px, 12 px semibold, `foreground` labels, hairlines between groups, where the shipped one is 30 px with 8 px on top, 11 px medium, `dim`); the list's scrollbar shows only while scrolling (`mode("scrolling")`, shipped `"always"`); and the sort menu opens as `drover-agents`. This fork also: keeps the Priority view and the sort button (upstream's last commit made the list grouped by space only, with `sortOf` fixed to Grouped); colors space tiles from `shared("space.colors")` (`spaceFill`; `spaceIcon` takes an optional space id); shows only the agent's name in Priority and Pinned rows, not "space · detail"; starts with Idle folded (`this.folded = new Set(["sec-1"])`), with a filter showing folded sections' matches; and records `shared("agents.recent")` (`recordRecent`).
  - `drover-tabs`, from `tabs` 0.1.12 (no `cloned_from` in its `mod.json`). Changes: unnamed tabs show their program's title with leading non-letter, non-digit characters removed (`/^[^\p{L}\p{N}]+/u`), where the shipped one shows the tab's number; the drag with a lifted copy, placeholder and sliding tabs, where the shipped one moves a tab on release with nothing drawn while dragging; it writes `shared("tab.drag")` (`{id, space, name}`) while a tab is lifted and `null` after; and window button icons load from its own folder. Since upstream's last commit it also shows the title line in place of the tabs while the sidebar is open. This fork makes the Files and Changes buttons icon-only, with tooltips and the icons described under Tab bar. While the layout holds the wall of the separate `agent-wall` mod (a node `agent-wall-grid`), it lists the wall's agents in tile order with their status, in place of the title line or the tabs; a click runs `pane.focus {terminal}`, and the scroll wheel doesn't change tabs. It also makes the wall follow the focus (`followWall`, called from `render`): when a pane behind the wall gets the focus, it focuses that terminal's tile, or, when the wall doesn't have it (another space, a new agent), closes the wall and opens it again by opening `agent-wall` as an overlay twice; going to a tab without an agent closes it. Without that mod nothing changes.
- **Keyboard mods** (`place: "none"`, each an overlay so a key can open it):
  - `drover-new-tab`: popup 10 × 10 at the top. Runs `tab.new {space, folder}` and closes.
  - `drover-close-tab`: dialog 440 × 190. Runs `terminal.park` per terminal (or `tab.close {id, confirmed: true}` with none), keeps the closed tab in `shared("tab-undo.closed")` (space, name, `named`, index, terminals, `closedAt`; 20 at most), writes a token file per terminal and starts `reap.sh` in the background. `drover-close-tab.confirm` presses Close.
  - `drover-reopen-tab`: popup 320 × 60, `at: "top"`, offset 40. Runs `space.select`, `terminal.keep {terminal, place: "tab"}`, `terminal.keep {place: "right"}`, `tab.rename`, `tab.move {id, index}` and `pane.focus {terminal}` through the `herdr-app do` command line, since it needs the new tab's id back.
  - `drover-pin-tab`: popup 1 × 1. Runs `terminal.pin {terminal, pinned}` and shows a 2 s toast ("Pinned" or "Unpinned").
  - `drover-focus-main`: popup 10 × 10 at the top. Runs `pane.focus {pane}`.
  - `drover-agent-search` (new in this fork): dialog 560 wide, as tall as its content (a dialog, because Herdr centers dialogs, while a popup goes to the top or a corner). Reads `agents()`, `panes()`, `spaces()`, `shared("space.colors")` and `shared("agents.recent")`; runs `pane.focus {pane}`. Runs no programs.
  - `drover-pane-smaller`, `drover-pane-larger` and `drover-pane-even`: popup 1 × 1, the same file apart from `ACTION`, since a key can only open a mod by name. Each runs `layout.resize {id: <pane>, weight}`, which accepts a pane id and sets its weight within its split: the focused pane gets `share × others / (1 − share)` and every other pane in the tab gets 1 (`even` sets them all to 1), then closes. Each pane's last step is kept in `shared("pane-steps")`, since mods can't read a pane's size; a pane nobody stepped starts from 1/2.
- **Keys** (`keys.json`), all in `global` except the ones marked with their section:

  | Key | Action |
  |---|---|
  | `cmd-t` | `mod.open:drover-new-tab` |
  | `cmd-w` | `mod.open:drover-close-tab` |
  | `cmd-shift-t` | `mod.open:drover-reopen-tab` |
  | `cmd-alt-p` | `mod.open:drover-pin-tab` |
  | `cmd-shift-a` | `mod.open:drover-agent-search` |
  | `cmd-\` | `mod.open:drover-focus-main` |
  | `cmd-shift-b` | `layout.toggle:spaces` |
  | `ctrl-cmd-left` | `mod.open:drover-pane-smaller` |
  | `ctrl-cmd-right` | `mod.open:drover-pane-larger` |
  | `ctrl-cmd-=` | `mod.open:drover-pane-even` |
  | `cmd-shift-\` (in `layout:drover`) | `drover-agents.filter` |
  | `ctrl-b` (in `layout:drover`) | `drover-prefix.prefix` |
  | `ctrl-b` (in `mod:drover-prefix`) | `drover-prefix.send` |
  | `cmd-shift-s` | `mod.open:scratchpad-toggle` |
  | `cmd-d` | `mod.open:scratchpad-split-right` |
  | `cmd-shift-d` | `mod.open:scratchpad-split` |
  | `cmd-enter` (in `mod:scratchpad`) | `scratchpad.emit` |
  | `escape` (in `mod:scratchpad`) | `scratchpad.close` |
  | `ctrl-z` (in `mod:scratchpad`) | `scratchpad.undo` |
  | `ctrl-k` (in `mod:scratchpad`) | `scratchpad.kill` |

- **`drover-prefix`** (new in this fork): the `prefix-bar` floating block, and the Keybinds dialog when opened with `props: {view: "keys"}` (`openOverlay`, 760 wide). The block focuses its own handle on the `prefix` command (and `navigate`, `copy`, `resize`, `keys`, `send`) from `nextCommand()` and reads `on_key_down`; no timers: `render` checks that the bar still has the keyboard (`checkKeyboard`), and a click outside it ends the mode. Reads `focused()`, `panes()`, `spaces()`, `agents()`, `terminals()`, `terminalRows()` and `settings()`, writes `shared("spaces.nav")`, runs the commands in the ⌃B table plus `terminal.select`, `terminal.clear_selection` and `terminal.scroll`, opens the `worktree` dialog, and copies with `cx.write_to_clipboard`. For `e` it runs `sh -c 'mktemp … && hc read …'` with `exec` on the space's machine.
- **`scratchpad`, `scratchpad-toggle`, `scratchpad-split` and `scratchpad-split-right`** (new in this fork; not tied to the layout, they work in any layout):
  - `scratchpad-toggle`: popup 1 × 1, `place: "none"`, with a palette entry "Toggle scratchpad". On the focused pane: if it's a scratchpad, `pane.focus {terminal}` back to its pane, then `pane.close`; if that terminal already has a pad, `pane.focus {pane}` and `scratchpad.grab`; otherwise `pane.split {direction: "down", pane, mod: "scratchpad", props: {terminal}}`, then waits (50 ms steps, up to 1 s, with the popup still open, since closing it cancels the wait) for the new pane to appear in `panes()`, records it in `shared("scratchpad-panes")` (pane id → terminal) and `shared("scratchpad-fit")`, and focuses it.
  - `scratchpad`: a pane mod, `place: "none"`, `focusable: true`, props `{terminal}`. A gpui-base `TextareaState` with `set_rows(5)` over a 22 px bar showing `→ <app>·<terminal>` and the keys. Its text is `<app home>/data/scratchpad/<terminal>.txt` (characters outside `A-Za-z0-9._-` become `_`), read on start, written 400 ms after typing stops and on blur and close with `writeTextFile`'s compare-and-swap, and reloaded when `watchFolder` reports a change (watched by its real path, `/bin/pwd -P`, because events don't come through a symlink). An empty pad with no file never writes one, and if the file changed under the pad, the pad takes the file's text unless you typed since it last loaded or saved, in which case your typing wins. While its pane is in `scratchpad-fit`, the textarea is drawn at its natural five rows and the pane is moved by the difference with `pane.resize {pane, direction: "down", px}` (three tries at most), so it opens five lines tall. When its pane becomes the focused one (checked in `render`, acted on in a 0 ms timer, since text state can't change during render) or it gets `focus` from `nextCommand()`, it calls the textarea's `focus()` and again 600 ms later, since Herdr keeps settling focus for a moment, and puts the cursor back where it was or at the end. The cursor is kept in the mod's `localStorage`, which copies with the same props share, so it survives closing and reopening the pad. If focus moves to another pane while the textarea still has the keyboard, it calls `blur()`. Commands: `emit`, `close`, `undo`, `kill` (acted on only by the pad whose pane is focused) and `grab`. When its pane leaves `panes()` (after having been seen there, and still gone 500 ms later), the pad drops itself from `scratchpad-panes` and runs `pane.close` on itself; its text stays on disk.
  - `scratchpad-split` and `scratchpad-split-right`: popups 1 × 1, `place: "none"`, bound to ⌘⇧D / ⌘D and to ⌃B `-` / `v` in `drover-prefix`. If the focused pane is a pad, or its terminal has one in `shared("scratchpad-panes")`, they drop the pad from that map, `pane.focus` its pane and `pane.close` the pad (its text stays on disk), then run `pane.split {direction: "down" | "right", pane}` from that pane. Otherwise it is a plain `pane.split`. A split never lands between a pane and its pad, and ⌘⇧S reopens the pad under the pane.
  - Sending (`emit`): the text minus trailing whitespace; `osascript -l JavaScript clip.jxa put <plist> <text>` saves every clipboard item to `~/Library/Caches/herdr-scratchpad-clip.plist` and puts the text on the clipboard with `org.nspasteboard.TransientType`; then `blur()`, `pane.focus {terminal}`, `terminal.paste` (a bracketed paste when the program asks for one, so a multi-line prompt arrives as one piece), and 700 ms later `clip.jxa restore`. `hc send` can't be used: it always presses Enter. The sent text is kept for `undo`.
- **Shipped mods used**: `workspace-chrome` (the footer, and the icons `branch`, `monitor`, `server`, `plus`, `chevron-down`, `chevron-right`, `search`, `spinner`, `pin`, `pin-off`, `clock`, `layers` and `check` that `drover-spaces`, `drover-agents` and `drover-tabs` load from `mods/workspace-chrome/`), `pane` (the pane header and `mods/pane/close.svg`), `files` and `changes` (the panel and `mods/files/file.svg`, `mods/changes/changes.svg`), `workspace-status`, `menu`, `new-menu`, `picker`, `machine-add`, and `toast` for notifications.
- **herdr API**: `spaces`, `panes`, `agents`, `terminals`, `focused`, `machines`, `layout`, `theme`, `window`, `settings`, `updates`, `shared`, `setShared`, `setAgentOrder`, `run`, `exec`, `hc`, `watchFolder`, `openOverlay`, `closeOverlay`, `props`, `notify`, `nextCommand`, `appHome`, `home`, and gpui-base `InputState` / `Input` with tokens.
  - Commands: `space.new`, `space.select`, `space.move`, `tab.new`, `tab.select`, `tab.move`, `tab.rename`, `tab.close`, `tab.next`, `tab.prev`, `pane.focus`, `terminal.peek`, `terminal.pin`, `terminal.park`, `terminal.keep`, `terminal.kill`, `terminal.send_key`, `layout.resize`, `layout.select`, `layout.show`, `layout.hide`, `layout.toggle`, `mod.open`, `pane.split`, `pane.close`, `pane.zoom`, `pane.go`, `pane.resize`, `pane.rename`, `space.rename`, `space.close`, `app.settings`, `window.minimize`, `window.maximize`, `window.close`.
- **Programs**: see Watch out.
- **Art**: no art of its own. `drover-chrome` and `drover-tabs` carry copies of the shipped icons (Lucide-style SVGs) and the Windows window button glyphs.

## Watch out

- **Programs it runs.** Tell the person before adding it:
  - `drover-spaces` runs `git --no-optional-locks -c core.fsmonitor=false status --porcelain=v2 --branch`, `git rev-parse --show-toplevel` and `git rev-parse --path-format=absolute --git-common-dir` in each space's folder, on that space's machine (`exec` with `on`). It runs `hc machine ls --json` every 15 s, and `hc machine rm` then `hc machine add` when you click Connect on a rebuilt machine. It watches local repos' `.git` folders with `watchFolder`.
  - `drover-close-tab` runs `mkdir -p`, `sh -c 'printf …'` to write token files, and `sh -c 'nohup reap.sh …'`. `reap.sh` runs `sleep 1800`, `cat`, `herdr-app ls | grep`, `herdr-app do terminal.kill` and `rm`, with `~/.local/bin` added to its `PATH`.
  - `drover-reopen-tab` runs `~/.local/bin/herdr-app do …` and `rm -f`. On macOS an installed Herdr creates that symlink itself; elsewhere, or from a disk image, it may be missing and reopening fails.
  - `drover-prefix`, only for ⌃B `e`, runs `sh -c` with `mktemp` and `hc read`, on the space's machine, and opens a pane running `$EDITOR` (or `vi`) on that file, which `rm -f` deletes when the editor quits.
  - `scratchpad` runs `mkdir -p` and `/bin/pwd -P` on its folder, and `osascript` with its `clip.jxa` to send: it replaces the clipboard for about 0.7 s and then restores every item it held. Sending is macOS only.
  - Close and reopen keep state in `<app home>/data/tab-undo/` (one token file per parked terminal) and in `shared("tab-undo.closed")`.
- **`reap.sh` must stay executable**, and it finds out whether a terminal is back on screen by grepping `herdr-app ls` for `"terminal": "<address>"`, which depends on that output's pretty-printed JSON. A parked terminal is only ended if this `sh` process lives through the 30 minutes.
- **The keys are macOS only** (`cmd-`). They sit in `global`, so ⌘T and ⌘W replace Herdr's `tab.new` and `tab.close` in every layout, ⌘D and ⌘⇧D replace its `pane.split:right` and `pane.split:down` (the same splits, after closing a scratchpad that is open), and ⌘⇧B does nothing in a layout without a node named `spaces`. Merge them into the person's `keys.json` and ask before replacing keys they use.
- **Dragging a tab to another space doesn't work.** The comment in `drover-tabs` says the spaces list reads `tab.drag` for that, but `drover-spaces` never reads it, and moving a tab to another space needs `tab.move` with `space`, which 0.1.12 doesn't have. Only reordering within a space works.
- **The drag follows the pointer only over the tab bar.** `drover-tabs` checks for `on_window_mouse_move`, which released Herdr doesn't have, and falls back to the bar's own moves. A build doesn't need the window-wide branch.
- **⌃⌘←, ⌃⌘→ and ⌃⌘= are exact only for panes side by side.** Mods can't see how a tab is split, so the weights assume every pane in the tab shares one row or one column. In a nested split the sizes come out roughly right at best. If you drag a divider, the next step starts from the last size these keys set, not from what you dragged to.
- **⌃B no longer reaches programs directly.** Shells (back one character), tmux and Claude Code (run in the background) all use it; with Drover they get it from ⌃B ⌃B, as in console Herdr. It is bound in `layout:drover` only, so other layouts leave it alone; remove it there to give it back.
- **Only ⌘W can be undone.** The tab's `×` and the tab menu's Close end the tab's terminals at once.
- **A tab with both terminals and mod panes** (a file or board opened as a pane) keeps its mod panes after ⌘W, since only terminals are parked. The dialog lists a mod pane as "panel".
- **Reopened tabs lose their split layout**: every terminal after the first comes back to the right of it.
- **The close dialog and the toast name an unnamed tab by its number** ("Close tab "2"?"), while the tab bar shows the program's title.
- **Space tiles take the automatic avatar colors** from `shared("space.colors")`, which `drover-spaces` writes, so they stay gray until it has run once. `ICONS` names a `mods/drover-spaces/icons/` folder that isn't included. The two mods keep separate tables, so a color or logo added to one must be added to the other.
- The keyboard mods do nothing unless opened as an overlay, and `drover-prefix` draws nothing until a command wakes it, so `herdr-app check` can load them safely.
- `gpui-kit.d.ts` and `jsconfig.json` in each mod folder are generated by Herdr; a build doesn't need to write them.

## Done when

- `herdr-app check` passes for each of the fourteen `drover-*` mods and for `scratchpad`, `scratchpad-toggle`, `scratchpad-split` and `scratchpad-split-right`, and `layout.switch {name: "drover"}` shows the sidebar (top row with no logo, Spaces, Agents, footer), the 47 px tab bar, the main panes and the status bar, with no errors in `herdr-app status`.
- A tab running Claude with the title "✳ fix login" reads "fix login" in the tab bar. A tab you named keeps its name.
- Dragging the first tab past the second slides the second tab left, and releasing leaves the order swapped in `herdr-app ls`.
- ⌘⇧\\ opens the filter. Typing `is:blocked` leaves only agents that need you, and `[` offers the space names; picking one turns it into a pill. Enter then ↓ moves the outline down the list, and Esc closes the filter and returns the keyboard to the pane.
- ⌘W on a tab running an agent shows the dialog; Enter closes the tab and shows the toast, and the terminal still appears in `terminals()` as live. ⌘⇧T within 30 minutes brings the tab back at its old position with the agent still running, and its token file in `<app home>/data/tab-undo/` is gone.
- ⌘T in a space opens a tab whose shell starts in the space's folder. Closing it with ⌘W shows the tab you opened it from again, even when other tabs sit between them.
- ⌘⌥P on a tab with an agent moves it under "Pinned" in the agents list; again, it moves back.
- ⌘\\ from the filter puts the keyboard back in the terminal.
- ⌘⇧B hides the Spaces list and shows it again.
- ⌃B shows the PREFIX bar at the bottom left of the panes. Then `v` splits the pane side by side and the bar goes; ⌃B `h` moves back to the left pane; ⌃B ⌃B types `^B` at a `cat` prompt. ⌃B `?` opens Keybinds, and `/` `zoom` leaves only "prefix+z zoom pane". ⌃B `w` outlines the current space in the Spaces list, ↓ moves the outline, Enter opens that space. ⌃B `[`, `k` twice, `v`, `$`, `y` copies the line above the prompt.
- In a tab split in two, ⌃⌘← twice leaves the focused pane at a quarter of the width, and ⌃⌘= evens it out again.
- On a Herdr with `pressed_button` on mouse moves: dragging a file from Finder and holding it over an agent's row lights the row up, and after 0.6 s that agent's pane is shown. Moving off the row sooner cancels it.
- Each space row in the Spaces list has its agents under it, a blocked one above a working one above a done one above an idle one.
- ⌘⇧S in a pane running `bash -c 'printf "\e[?2004h"; stty -icanon -echo; cat -v'` opens a five-line scratchpad below it, and typing goes straight into the pad. Writing two lines to its file in `<app home>/data/scratchpad/` makes them appear in the pad. ⌘Enter then shows `^[[200~first line` / `second line^[[201~` in the pane with no Enter after it, the pad is empty, the keyboard is in the pane, and `pbpaste` gives what the clipboard held before. ⌘⇧S goes back to the pad, ⌃Z brings the text back, and Esc closes the pad with the text still in its file.
- The agents list opens with Idle folded; typing an idle agent's name in the filter shows it.
- With agents A then B visited, ⇧⌘A on B shows A first and selected; Enter goes to A, and ⇧⌘A, Enter again goes back to B.
- ⇧⌘A, typing part of an agent's name, leaves that agent at the top; Esc closes the dialog.
- The top bar shows icon-only Files and Changes buttons whose tooltips name them, and each opens its panel.
