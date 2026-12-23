import { View, div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, panes, agents, focused, machines, run, openOverlay, theme, window, shared, setShared, layout, settings, home } from "herdr";

// Space logos and colors, the same ones the drover-spaces sidebar uses.
const SPACE_ICONS = {}; // the same table as ICONS in drover-spaces
const SPACE_COLORS = {}; // a fixed color per space name, e.g. { myproject: "#eddd68" }
// The avatar color drover-spaces keeps per space id in shared "space.colors"
// (local change: upstream draws this tile gray).
const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };
function spaceFill(t, id) {
  if (!id) return null;
  const c = (shared("space.colors") ?? {})[id] ?? "ansi6";
  return c.startsWith("#") ? c : MARK[c] ?? t[c] ?? null;
}
function spaceIcon(t, name, size, id) {
  const key = (name ?? "").toLowerCase();
  if (SPACE_ICONS[key]) return image(SPACE_ICONS[key]).size(size).flex_none().rounded(Math.round(size / 4));
  const letter = (name ?? "?").replace(/[^\p{L}\p{N}]/gu, "").charAt(0).toUpperCase() || "?";
  return div().size(size).flex_none().rounded(Math.round(size / 4)).bg(SPACE_COLORS[key] ?? spaceFill(t, id) ?? t.dim)
    .flex().items_center().justify_center().text_size(Math.round(size * 0.62)).font_semibold().text_color("#ffffff").child(letter);
}

// What a tab is called: its name, else the title its program set (Claude's
// "✳ fix login") minus the status glyph Herdr already shows, else the program.
// A tab named just after its program ("Claude Code") goes by a title that says
// more, as in the sidebar (agentName in drover-spaces; local change).
function tabName(c, pane) {
  const title = (pane?.title ?? "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
  const prog = pane?.program?.name;
  const telling = title && title !== prog && !/^[~/]|^[A-Za-z]:\\/.test(title) && !title.includes("@") && title.toLowerCase() !== pane?.program?.key;
  if (c.named && !(c.name === prog && telling)) return c.name;
  return title || prog || "Terminal";
}

// Drag a tab: past THRESHOLD px it lifts into a ghost that follows the pointer,
// a placeholder holds its slot, and the other tabs move aside as the pointer
// crosses their middle. Release drops it there. The spaces list reads "tab.drag"
// to move it to another space.
const THRESHOLD = 4;
const GAP = 3;
const SLIDE = { duration: 160, easing: "ease-out" };

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// The terminals on the agent-wall mod's wall (victor-falcon/herdr-mods), tile by
// tile, or null while it's off. The wall takes the place of the shown tab in the
// layout without selecting another one, so the bar has to read it from there.
function wallTerminals(root) {
  const grid = find(root, "agent-wall-grid");
  if (!grid) return null;
  return (grid.children ?? []).filter(row => row.type === "row")
    .flatMap(row => (row.children ?? []).map(cell => cell.content?.terminal)).filter(Boolean);
}

const STATUS_LABEL = { blocked: "Needs you", working: "Working", done: "Done", idle: "Idle" };

export default class Tabs extends View {
  init() {
    this.pressed = null;
    this.drag = null;
    this.widths = {};
    this.panels = JSON.parse(localStorage.getItem("panels") ?? "{}");
    this.recent = []; // tab ids, the one shown most recently first
    this.shownTab = null; // { space, tab } at the last render
    this.wallAt = null; // { space, tab } at the last render with the agent wall on
    this.wallTask = null; // the wall being closed, or closed and opened again
  }

  // Like a browser: when the tab you're on closes (⌘W, its ×, its last pane or
  // shell ending), go back to the tab you were on before it in that space,
  // rather than the neighbor Herdr picks. Local addition in this fork.
  // Called from render, which Herdr runs again whenever the spaces change, so it
  // sees every tab that gets shown and every one that goes away.
  trackTabs(space) {
    if (!space) return;
    const ids = new Set(space.tabs.map((x) => x.id));
    const cur = space.tabs.find((x) => x.active)?.id ?? null;
    const prev = this.shownTab;
    if (prev && prev.space === space.id && !ids.has(prev.tab) && cur) {
      this.recent = this.recent.filter((id) => id !== prev.tab);
      const back = this.recent.find((id) => ids.has(id));
      if (back && back !== cur) {
        this.shownTab = { space: space.id, tab: back };
        run("tab.select", { id: back });
        return;
      }
    }
    if (cur && this.recent[0] !== cur) this.recent = [cur, ...this.recent.filter((id) => id !== cur)].slice(0, 200);
    this.shownTab = cur ? { space: space.id, tab: cur } : null;
  }

  // With the agent wall on, going to an agent any other way than its tile (the
  // sidebar, ⇧⌘A, ⌘], another space) focuses its pane in the tab hidden behind the
  // wall. Follow it: to its tile, or to a new wall when this one doesn't have it
  // (another space, a new agent). Going to something no wall shows, like a shell's
  // tab, closes the wall. Called from render, which Herdr runs when focus changes.
  followWall(wall, space) {
    // An overlay of its own toggles the wall, as the mod's key does.
    const toggle = () => openOverlay({ mod: "agent-wall", kind: "popup", width: 1, height: 1 });
    const start = (again) => { this.wallTask = { again, until: Date.now() + 2000 }; toggle(); };
    const prev = this.wallAt, tab = space?.tabs.find(c => c.active)?.id;
    this.wallAt = wall && space ? { space: space.id, tab } : null;
    const task = this.wallTask;
    if (task && Date.now() < task.until) {
      if (!wall && task.again) { task.again = false; task.reopened = true; toggle(); }
      else if (Boolean(wall) === Boolean(task.reopened)) this.wallTask = null;
      return;
    }
    this.wallTask = null;
    const at = focused()?.pane; // null while a tile has the keyboard
    if (!wall || !space || !at) return;
    const all = panes(), list = agents(), pane = all.find(p => p.pane === at);
    if (!pane) return;
    if (pane.terminal && wall.includes(pane.terminal)) { run("pane.focus", { terminal: pane.terminal }); return; }
    const tiles = all.filter(p => p.terminal && wall.includes(p.terminal));
    const sameSpace = tiles.some(p => space.tabs.some(c => c.id === p.tab));
    if (list.some(a => a.pane === at) || (!sameSpace && list.some(a => a.space === space.id))) { start(true); return; }
    // Not an agent. If the person went there, show it; if focus only fell back
    // to it (a tile or its tab ended), stay on the wall.
    const went = prev && (prev.space !== space.id || prev.tab !== tab) && spaces().some(s => s.tabs.some(c => c.id === prev.tab));
    if (went || !tiles.length) start(false);
    else run("pane.focus", { terminal: wall.find(address => tiles.some(p => p.terminal === address)) });
  }

  // The side panel is remembered per space: switching shows that space's choice
  // (closed if it never had one), and opening or closing it records it.
  syncPanel(space, panel, body, enabled) {
    if (!space || !panel) return;
    const now = panel.hidden ? null : body?.active ?? null;
    if (space.id !== this.space) {
      const first = this.space === undefined;
      this.space = space.id; this.pending = null;
      if (!(first && !(space.id in this.panels))) {
        const stored = this.panels[space.id] ?? null, want = enabled.includes(stored) ? stored : null;
        if (want !== now) {
          this.pending = { want, until: Date.now() + 1000 };
          if (want) { run("layout.select", { stack: "panel-body", child: want }); run("layout.show", { id: "panel" }); }
          else run("layout.hide", { id: "panel" });
          return;
        }
      }
    }
    // Until the restore lands (or something else won), the old state isn't a choice.
    if (this.pending) {
      if (this.pending.want !== now && Date.now() < this.pending.until) return;
      this.pending = null;
    }
    if (this.panels[space.id] === now) return;
    this.panels[space.id] = now;
    localStorage.setItem("panels", JSON.stringify(this.panels));
  }

  endDrag(cx) {
    if (this.drag?.lifted) setShared("tab.drag", null);
    this.drag = null;
    this.pressed = null;
    cx?.notify();
  }

  // The order to draw: the dragged tab taken out and a placeholder at its new slot.
  order(shown) {
    const d = this.drag;
    if (!d?.lifted) return shown.map(c => ({ tab: c }));
    const rest = shown.filter(c => c.id !== d.id).map(c => ({ tab: c }));
    rest.splice(Math.min(d.to, rest.length), 0, { placeholder: true });
    return rest;
  }

  // Where the dragged tab would land, from the pointer alone: the number of other
  // tabs whose middle sits left of the ghost's middle, laid out without it. Works
  // with the pointer anywhere, since it needs no hover on the tabs themselves.
  slotAt(shown) {
    const d = this.drag, mid = d.x - d.grab + d.width / 2;
    let x = d.origin, to = 0;
    for (const c of shown) {
      if (c.id === d.id) continue;
      const w = this.widths[c.id] ?? d.width;
      if (x + w / 2 < mid) to++;
      x += w + GAP;
    }
    return to;
  }

  // Follows the pointer, wherever it is once the drag started.
  track(e, cx, shown) {
    const d = this.drag;
    if (!d) return;
    // A move with no button held means it was let go somewhere nobody reported.
    if ("pressed_button" in e && e.pressed_button == null) return this.endDrag(cx);
    d.bar = e.bounds; d.x = e.position.x;
    if (!d.lifted && Math.abs(d.x - d.startX) >= THRESHOLD) {
      d.lifted = true;
      setShared("tab.drag", { id: d.id, space: d.space, name: d.name });
    }
    if (!d.lifted) return;
    if (this.windowMouse) d.to = this.slotAt(shown);
    cx.notify();
  }

  drop(cx) {
    const d = this.drag;
    if (d?.lifted && d.to !== d.from) run("tab.move", { id: d.id, index: d.to + 1 });
    this.endDrag(cx);
  }

  // Tabs stay in their real order while dragging and slide by a left offset, so
  // the move can be animated: the ones passed over shift one slot toward where
  // the dragged tab came from, and its placeholder slides by their total width.
  offset(shown, i) {
    const d = this.drag;
    if (!d?.lifted) return 0;
    const slot = w => w + GAP, { from, to } = d;
    if (i === from) {
      const [a, b] = to > from ? [from + 1, to] : [to, from - 1];
      let sum = 0;
      for (let k = a; k <= b; k++) sum += slot(this.widths[shown[k].id] ?? d.width);
      return to > from ? sum : -sum;
    }
    if (to > from && i > from && i <= to) return -slot(d.width);
    if (to < from && i >= to && i < from) return slot(d.width);
    return 0;
  }

  render() {
    const t = theme();
    const space = spaces().find(p => p.active);
    this.trackTabs(space);
    const shown = space?.tabs ?? [];
    const stop = (_e, cx) => cx.stop_propagation();
    const button = (id, label, action) => div().id(id).size(26).flex_none().flex().items_center().justify_center().rounded(6).text_color(t.dim).hover(s => s.bg(t.hover).text_color(t.foreground))
      .on_mouse_down("left", stop).on_click(action).child(label);
    const item = (c, i, floating = false) => {
      const pane = panes().find(p => p.tab === c.id && p.program?.agent) ?? panes().find(p => p.tab === c.id && !p.mod) ?? panes().find(p => p.tab === c.id);
      const program = pane?.program;
      const name = tabName(c, pane);
      return h_flex().id(`tab-${c.id}`).relative().left(floating ? 0 : this.offset(shown, i)).when(!floating && !!this.drag?.lifted, el => el.transition("left", SLIDE)).h(29).px(10).gap(7).rounded(7).items_center().flex_none().text_size(12.8)
        .border(1).border_color(c.active ? t.border : t.chrome).bg(c.active ? t.raised : t.chrome).text_color(c.active ? t.foreground : t.muted)
        .when(!this.drag?.lifted, el => el.hover(s => s.bg(t.hover)))
        .on_mouse_down("left", (e, cx) => {
          cx.stop_propagation();
          if (e.click_count === 2) { this.drag = null; run("tab.rename", { id: c.id }); return; }
          this.pressed = i;
          const b = e.bounds, width = b?.width ?? 120;
          this.widths[c.id] = width;
          let before = 0;
          for (let k = 0; k < i; k++) before += (this.widths[shown[k].id] ?? width) + GAP;
          this.drag = { id: c.id, space: space.id, name, from: i, to: i, startX: e.position.x, x: e.position.x, tabX: e.position.x,
            grab: e.local_position?.x ?? 0, width, origin: (b?.x ?? 0) - before, lifted: false };
        })
        .on_size_change(size => { this.widths[c.id] = size.width; })
        .on_mouse_move((e, cx) => {
          // Without window-wide moves: crossing a neighbour's middle in the direction of travel swaps it with the placeholder.
          this.widths[c.id] = e.bounds.width;
          const d = this.drag;
          if (this.windowMouse || !d?.lifted || c.id === d.id) return;
          const dir = e.position.x - d.tabX; d.tabX = e.position.x;
          const at = this.order(shown).findIndex(o => o.tab?.id === c.id), ph = d.to;
          const past = e.local_position.x >= e.bounds.width / 2;
          let to = ph;
          if (dir > 0 && at > ph && past) to = at;
          else if (dir < 0 && at < ph && !past) to = at;
          if (to !== ph) { d.to = to; cx.notify(); }
        })
        .on_mouse_up("left", (_e, cx) => {
          const d = this.drag;
          if (!d || d.lifted || d.id !== c.id) return; // a lifted drag is dropped by the bar
          this.endDrag(cx);
          run("tab.select", { id: c.id });
        })
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); openOverlay({ mod: "menu", kind: "popup", width: 200, props: { tab: "tab", target: { id: c.id, space: space.id } } }); })
        .when(Boolean(program?.icon), el => el.child(program.tint ? svg(program.icon).size(14).text_color(t.muted) : image(program.icon).size(14)))
        .child(div().max_w(170).truncate().child(c.zoomed ? `${name} Z` : name))
        .when(c.status === "working", el => el.child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900)))
        .when(c.status === "blocked" || c.status === "done", el => el.child(div().size(6).rounded(3).bg(t[c.status])))
        .when(c.active, el => el.child(div().id(`close-${c.id}`).text_color(t.dim).on_mouse_down("left", stop).on_click((_e, cx) => { cx.stop_propagation(); run("tab.close", { id: c.id }); }).child(svg("mods/pane/close.svg").size(12))));
    };
    const placeholder = () => div().id("tab-placeholder").relative().left(this.offset(shown, this.drag.from)).transition("left", SLIDE).h(29).flex_none().w(this.drag.width).rounded(7)
      .border(1).border_color(t.border).bg(t.hover).opacity(0.5);
    const ghost = () => {
      const d = this.drag, c = shown.find(x => x.id === d.id);
      const left = Math.max(0, Math.min(d.bar.width - d.width, d.x - d.bar.x - d.grab));
      return div().absolute().top((d.bar.height - 29) / 2).left(left).opacity(d.out ? 0.5 : 0.95).shadow_lg().rounded(7)
        .child(c ? item(c, d.from, true) : div());
    };
    const root = layout(), sidebar = find(root, "sidebar"), w = window();
    // Old saved rails and a dragged-narrow sidebar can be smaller than the window buttons.
    const lightsPadding = w?.platform === "macos" && w.titlebar === "none" && !w.fullscreen && root?.traffic_lights
      ? Math.max(10, (root.traffic_lights[0] + 64) / settings().zoom - (sidebar?.hidden ? 0 : sidebar?.size?.px ?? 0))
      : 10;
    const panel = find(root, "panel"), body = find(root, "panel-body");
    const enabled = shared("workspace.panels") ?? ["files", "changes"];
    this.syncPanel(space, panel, body, enabled);
    // Icon-only, with the name as a tooltip (local change: upstream shows icon and label).
    const panelButton = (id, label, icon) => {
      const on = panel && !panel.hidden && body?.active === id;
      return h_flex().id(`panel-${id}`).size(26).flex_none().items_center().justify_center().rounded(6)
        .bg(on ? t.selected : t.chrome).text_color(on ? t.foreground : t.muted)
        .hover(s => s.bg(t.hover).text_color(t.foreground)).on_mouse_down("left", stop)
        .tooltip(label)
        .on_click(() => {
          if (on) run("layout.hide", { id: "panel" });
          else { run("layout.select", { stack: "panel-body", child: id }); run("layout.show", { id: "panel" }); }
        }).child(svg(icon).size(15));
    };
    // With the sidebar open it already lists this space's tabs, so the bar names
    // only the one you're on: space › tab, its status, and its folder. Folded to
    // a rail or hidden, the bar goes back to being the tab strip.
    const sidebarOpen = sidebar && !sidebar.hidden && (sidebar.size?.px ?? 0) >= 160;
    const titleLine = () => {
      const c = shown.find(x => x.active);
      if (!c) return div().flex_1();
      const tabPanes = panes().filter(p => p.tab === c.id);
      // A focused scratchpad names the tab after the pane it writes to; other mod
      // panes (a file, a board) don't name it at all.
      const focusedPane = tabPanes.find(p => p.focused);
      const padOwner = focusedPane?.mod === "scratchpad"
        ? tabPanes.find(p => p.terminal && p.terminal === (shared("scratchpad-panes") ?? {})[focusedPane.pane]) : null;
      const pane = padOwner ?? (focusedPane && !focusedPane.mod ? focusedPane : null)
        ?? tabPanes.find(p => p.program?.agent) ?? tabPanes.find(p => !p.mod) ?? tabPanes[0];
      const name = tabName(c, pane), program = pane?.program;
      const h = home(), cwd = pane?.cwd ?? "";
      const folder = h && cwd.startsWith(h) ? "~" + cwd.slice(h.length) : cwd;
      const multiMachine = machines().some(m => m.name) || spaces().some(s => s.machine);
      return h_flex().id("tab-title").flex_1().min_w(0).h(29).gap(7).items_center().text_size(12.8)
        .on_mouse_down("left", (e, cx) => { cx.stop_propagation(); if (e.click_count === 2) run("tab.rename", { id: c.id }); })
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); openOverlay({ mod: "menu", kind: "popup", width: 200, props: { tab: "tab", target: { id: c.id, space: space.id } } }); })
        // With another machine about, say which one the space is on (local change).
        .when(multiMachine, el => el
          .child(svg(`mods/workspace-chrome/${space.machine ? "server" : "monitor"}.svg`).size(13).flex_none().text_color(t.dim))
          .child(div().flex_none().text_color(t.muted).child(space.machine ?? "This computer"))
          .child(div().flex_none().text_color(t.dim).child("›")))
        .child(spaceIcon(t, space.name, 15, space.id))
        .child(div().flex_none().text_color(t.muted).child(space.name))
        .child(div().flex_none().text_color(t.dim).child("\u203a"))
        .when(Boolean(program?.icon) && !/^\p{Extended_Pictographic}/u.test(name), el => el.child(program.tint ? svg(program.icon).size(14).flex_none().text_color(t.muted) : image(program.icon).size(14).flex_none()))
        .child(div().flex_none().max_w(260).truncate().text_color(t.foreground).font_medium().child(c.zoomed ? `${name} Z` : name))
        .when(c.status === "blocked", el => el.child(div().flex_none().px(6).py(1).rounded(5).text_size(11.5).bg(t.blocked).text_color(t.background).child("Needs you")))
        .when(c.status === "working", el => el.child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900)))
        .when(c.status === "done", el => el.child(div().size(6).flex_none().rounded(3).bg(t.done)))
        .when(Boolean(folder), el => el.child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(folder)));
    };
    // With the agent wall on, the bar lists the wall's agents in tile order, each
    // with its status. Click one to go to its tile. (Local addition in this fork.)
    const wall = wallTerminals(root);
    this.followWall(wall, space);
    const wallLine = () => {
      const all = panes(), list = agents(), here = focused()?.terminal;
      const tiles = wall.map(address => ({ address, agent: list.find(a => a.address === address), pane: all.find(p => p.terminal === address) }))
        .filter(x => x.pane); // one that ended has no pane left
      // The wall keeps the agents it opened with, so its space may not be the shown one.
      const owner = spaces().find(s => s.tabs.some(c => c.id === tiles[0]?.pane.tab)) ?? space;
      const chip = ({ address, agent, pane }) => {
        const tab = owner?.tabs.find(c => c.id === pane.tab);
        // Agents sharing a tab would all get its name: call those by their own.
        const alone = list.filter(a => a.tab === pane.tab).length < 2;
        const name = pane.name || tabName(alone && tab ? tab : { named: false }, pane);
        const on = address === here, status = agent?.status, program = pane.program;
        return h_flex().id(`wall-${address}`).h(29).px(10).gap(7).rounded(7).items_center().flex_none().text_size(12.8)
          .border(1).border_color(on ? t.border : t.chrome).bg(on ? t.raised : t.chrome).text_color(on ? t.foreground : t.muted)
          .hover(s => s.bg(t.hover)).tooltip(status ? `${name}: ${STATUS_LABEL[status]}` : name)
          .on_mouse_down("left", stop).on_click(() => run("pane.focus", { terminal: address }))
          .when(Boolean(program?.icon), el => el.child(program.tint ? svg(program.icon).size(14).flex_none().text_color(t.muted) : image(program.icon).size(14).flex_none()))
          .child(div().max_w(170).truncate().child(name))
          .when(status === "blocked", el => el.child(div().flex_none().px(6).py(1).rounded(5).text_size(11.5).bg(t.blocked).text_color(t.background).child(STATUS_LABEL.blocked)))
          .when(status === "working", el => el.child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900)))
          .when(status === "done", el => el.child(div().size(6).flex_none().rounded(3).bg(t.done)))
          .when(status === "idle", el => el.child(div().size(7).flex_none().rounded(4).border(1.5).border_color(t.idle ?? t.dim)));
      };
      return h_flex().id("wall-title").flex_1().min_w(0).h_full().gap(7).items_center().text_size(12.8)
        .when(Boolean(owner), el => el
          .child(spaceIcon(t, owner.name, 15, owner.id))
          .child(div().flex_none().text_color(t.muted).child(owner.name))
          .child(div().flex_none().text_color(t.dim).child("\u203a")))
        .child(h_flex().id("wall-scroll").flex_1().min_w(0).h_full().items_center().gap(GAP).overflow_x_scrollbar().children(tiles.map(chip)));
    };
    const bar = h_flex();
    this.windowMouse = typeof bar.on_window_mouse_move === "function";
    return bar.size_full().min_w(0).px(10).pl(lightsPadding).gap(3).items_center().bg(t.chrome).border_b(1).border_color(t.border)
      .relative()
      .when(!!this.drag?.lifted, el => el.cursor_grabbing())
      // The fork reports moves and releases anywhere in the window, so the drag keeps
      // following a pointer that wandered off the bar. The stock app only reports
      // them over the bar; there, any press after a release outside ends the drag.
      .when(this.windowMouse, el => el
        .on_window_mouse_move((e, cx) => this.track(e, cx, shown))
        .on_window_mouse_up("left", (_e, cx) => { if (this.drag?.lifted) this.drop(cx); }))
      .when(!this.windowMouse, el => el
        .on_mouse_move((e, cx) => this.track(e, cx, shown))
        .on_mouse_up("left", (_e, cx) => this.drop(cx)))
      .on_hover((hovered, cx) => {
        const d = this.drag;
        if (!d) return;
        if (!d.lifted && !hovered && !this.windowMouse) return this.endDrag(cx);
        d.out = !hovered; cx.notify();
      })
      .on_mouse_down("left", (_e, cx) => { if (this.drag) this.endDrag(cx); })
      .on_mouse_down_out((_e, cx) => { if (this.drag) this.endDrag(cx); })
      .on_scroll_wheel(e => { if (!wall && Math.abs(e.delta.y) >= 1) run(e.delta.y > 0 ? "tab.prev" : "tab.next"); })
      .when(!!wall, el => el.child(wallLine()))
      .when(!wall && sidebarOpen, el => el.child(titleLine()))
      .when(!wall && !sidebarOpen, el => el.child(h_flex().id("tab-scroll").flex_1().min_w(0).h_full().items_center().gap(GAP).overflow_x_scrollbar().children(shown.map((c, i) => this.drag?.lifted && c.id === this.drag.id ? placeholder() : item(c, i)))))
      .when(!!this.drag?.lifted && !!this.drag.bar, el => el.child(ghost()))
      .child(button("tab-new", "+", () => openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 })))
      .when(enabled.includes("files"), el => el.child(panelButton("files", "Files", "mods/drover-chrome/files.svg")))
      .when(enabled.includes("changes"), el => el.child(panelButton("changes", "Changes", "mods/drover-chrome/git-compare.svg")))
      .when(w?.buttons, el => el.child(button("minimize", w.platform === "windows" ? svg("mods/drover-tabs/win-min.svg").size(16) : "−", () => run("window.minimize")))
        .child(button("maximize", w.platform === "windows" ? svg(`mods/drover-tabs/${w.maximized ? "win-restore" : "win-max"}.svg`).size(16) : "□", () => run("window.maximize")))
        .child(button("close-window", w.platform === "windows" ? svg("mods/drover-tabs/win-close.svg").size(16) : svg("mods/pane/close.svg").size(13), () => run("window.close"))));
  }
}
