// ctrl-b: console Herdr's prefix key, in the app, with console Herdr's look.
// Press ctrl-b and a one-line bar comes up at the bottom of the panes, as in
// console Herdr 0.9.5:
//
//   PREFIX   esc cancel  ctrl+b send prefix  w workspace nav  ? keybinds
//
// then one key does one thing (v split, - split below, c tab, hjkl move, ...).
// w, r and [ enter NAVIGATE, RESIZE and COPY mode, each with its own bar, and ?
// opens the keybinds panel. ctrl-b again sends ctrl-b to the program.
// Local addition to Drover, not part of the upstream repo.
//
// It runs as a floating block over the work area (layouts/drover.json), which
// draws nothing until ctrl-b. keys.json: "layout:drover" { "ctrl-b":
// "drover-prefix.prefix" } wakes it, and "mod:drover-prefix" { "ctrl-b":
// "drover-prefix.send" } makes a second ctrl-b send the key. The keybinds panel
// is the same mod opened as a dialog with props { view: "keys" }.

import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  run, exec, props, closeOverlay, openOverlay, focused, panes, spaces, agents,
  terminals, terminalRows, theme, notify, nextCommand, settings, shared, setShared,
} from "herdr";

const DIRS = { h: "left", j: "down", k: "up", l: "right", left: "left", down: "down", up: "up", right: "right" };
const MODS = ["shift", "control", "alt", "platform", "function"];
const LINE = 20;
const KEYS_SHOWN = 22;
const MONO = () => settings()?.font || "JetBrains Mono";

// The Spaces list's navigate cursor lives in shared state, so drover-spaces draws it.
const navId = () => shared("spaces.nav") ?? null;
const setNav = (id) => setShared("spaces.nav", id);

// Console Herdr's mode bars, word for word.
const BARS = {
  prefix: ["PREFIX", [["esc", "cancel"], ["ctrl+b", "send prefix"], ["w", "workspace nav"], ["?", "keybinds"]]],
  navigate: ["NAVIGATE", [["esc", "back"], ["↑/↓", "workspace"], ["tab", "pane"], ["?", "keybinds"]]],
  resize: ["RESIZE", [["h/l", "width"], ["j/k", "height"], ["esc", "done"]]],
  copy: ["COPY", [["h/j/k/l w/b/e { }", "move"], ["/ ?", "search"], ["n/N", "repeat"], ["v/space", "select"], ["y/enter", "copy"], ["q/esc", "exit"]]],
};

// Console Herdr's keybinds panel (prefix+?): its bound entries, in its order.
const KEYBINDS = [
  ["global", [
    ["ctrl+b", "prefix mode"], ["prefix+?", "keybinds"], ["prefix+s", "settings"], ["prefix+q", "detach"],
    ["prefix+shift+r", "reload config"], ["prefix+o", "open notification target"],
  ]],
  ["navigation", [
    ["esc", "back"], ["up / down", "workspace list"], ["h / j / k / l / left / right", "move focus"],
    ["tab / shift+tab", "cycle pane"], ["enter", "open workspace"], ["1..9", "switch workspace"],
  ]],
  ["workspaces / tabs", [
    ["prefix+w", "workspace navigation"], ["prefix+g", "session navigator"], ["prefix+shift+n", "new workspace"],
    ["prefix+shift+g", "new worktree"], ["prefix+shift+w", "rename workspace"], ["prefix+shift+d", "close workspace"],
    ["prefix+c", "new tab"], ["prefix+shift+t", "rename tab"], ["prefix+p", "previous tab"], ["prefix+n", "next tab"],
    ["prefix+1..9", "switch tab 1-9"], ["prefix+shift+x", "close tab"],
  ]],
  ["panes", [
    ["prefix+v", "split vertical"], ["prefix+-", "split horizontal"], ["prefix+x", "close pane"],
    ["prefix+shift+p", "rename pane"], ["prefix+e", "edit scrollback"], ["prefix+[", "copy mode"],
    ["prefix+z", "zoom pane"], ["prefix+r", "resize mode"], ["prefix+b", "toggle sidebar"],
    ["prefix+h", "focus pane left"], ["prefix+j", "focus pane down"], ["prefix+k", "focus pane up"],
    ["prefix+l", "focus pane right"], ["prefix+tab", "cycle pane next"], ["prefix+shift+tab", "cycle pane previous"],
  ]],
];

export default class Prefix extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.mode = null; // null | prefix | navigate | resize | copy | keys
    this.had = false; // the bar has had the keyboard since its mode began
    this.moving = null; // { from: pane } while a navigate-mode move between panes lands
    if (props()?.view === "keys") return this.initKeys(cx);
    if (props()?.overlay) return closeOverlay(props().overlay); // opened some other way: nothing to show
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        if (c === "prefix") this.enter("prefix");
        else if (c === "send") this.sendPrefix();
        // Each mode on its own, for a key of your own (console Herdr lets you bind them too).
        else if (c === "navigate") { this.enter("prefix"); this.startNavigate(); }
        else if (c === "copy") { this.enter("prefix"); this.startCopy(cx); }
        else if (c === "resize") this.enter("resize");
        else if (c === "keys") this.keybinds();
        cx.notify();
      }
    });
  }

  // Run from render, which Herdr repeats whenever focus moves: leave the mode
  // once the keyboard has gone elsewhere (a click on a pane, say), as console
  // Herdr does. Until the bar has had the keyboard, it asks for it again.
  checkKeyboard() {
    if (!this.mode) return;
    const pane = focused()?.pane ?? null;
    if (this.handle.is_focused()) {
      this.had = true;
      if (this.moving && pane !== this.moving.from) {
        this.moving = null; // the move landed and the keyboard is back here
        if (this.target && pane) Object.assign(this.target, { pane, terminal: focused()?.terminal ?? null });
      }
      return;
    }
    if (this.moving || !this.had) {
      if (this.moving && pane !== this.moving.from && this.target && pane) Object.assign(this.target, { pane, terminal: focused()?.terminal ?? null });
      this.moving = null;
      return this.handle.focus();
    }
    this.drop();
  }

  // End the mode where the keyboard already is (no pane.focus, unlike leave).
  drop() {
    if (this.mode === "navigate") setNav(null);
    this.clearCopy();
    this.mode = null;
    this.moving = null;
  }

  // --- modes -------------------------------------------------------------

  enter(mode) {
    const f = focused();
    if (navId()) setNav(null);
    if (!this.mode) {
      this.target = { pane: f?.pane ?? null, terminal: f?.terminal ?? null, space: f?.space ?? null, tab: f?.tab ?? null };
      this.had = false;
    }
    this.mode = mode;
    this.handle.focus();
  }

  // Back to the pane; a command run after this acts on it.
  leave() {
    const t = this.target ?? {};
    this.mode = null;
    if (navId()) setNav(null);
    if (t.pane) run("pane.focus", { pane: t.pane });
    else if (t.terminal) run("pane.focus", { terminal: t.terminal });
  }

  then(name, args = {}) {
    this.leave();
    run(name, args);
  }

  sendPrefix() {
    const terminal = this.target?.terminal ?? focused()?.terminal;
    this.leave();
    if (terminal) run("terminal.send_key", { keys: "ctrl-b", terminal });
  }

  // --- prefix ------------------------------------------------------------

  cyclePane(d) {
    const f = focused();
    const tab = f?.tab ?? this.target?.tab;
    const mine = panes().filter((p) => p.tab === tab);
    if (mine.length < 2) return;
    const cur = this.target?.pane ?? f?.pane;
    const i = Math.max(0, mine.findIndex((p) => p.pane === cur));
    const next = mine[(i + d + mine.length) % mine.length];
    run("pane.focus", { pane: next.pane });
    if (this.target) Object.assign(this.target, { pane: next.pane, terminal: next.terminal });
  }

  // The agent that needs you (latest first), else the latest one that finished.
  openNotificationTarget() {
    const all = agents().filter((a) => !a.focused);
    const latest = (s) => all.filter((a) => a.status === s).sort((x, y) => (y.since ?? 0) - (x.since ?? 0))[0];
    const a = latest("blocked") ?? latest("done");
    if (!a) {
      this.leave();
      return notify({ title: "No agent needs you", level: "info", timeout: 1500 });
    }
    this.mode = null;
    run("pane.focus", { pane: a.pane });
  }

  // The pane's screen and history in $EDITOR, in a new pane below that closes,
  // and deletes the file, when the editor quits.
  async editScrollback() {
    const t = this.target ?? {};
    this.leave();
    if (!t.terminal || !t.pane) return;
    const machine = spaces().find((s) => s.id === t.space)?.machine ?? null;
    // On another machine, hc there knows the terminal without the machine prefix.
    const term = machine && t.terminal.startsWith(machine + "/") ? t.terminal.slice(machine.length + 1) : t.terminal;
    const script = 'd=${TMPDIR:-/tmp}; f=$(mktemp "${d%/}/herdr-scrollback.XXXXXX") && hc read "$1" --lines 100000 > "$f" && printf %s "$f"';
    const r = await exec("sh", ["-c", script, "sh", term], { on: machine }).catch((e) => ({ code: 1, stderr: String(e) }));
    const file = r.stdout?.trim();
    if (r.code !== 0 || !file) {
      return notify({ title: "Couldn't read the pane's history", body: r.stderr || "", level: "error", timeout: 4000 });
    }
    run("pane.split", { direction: "down", pane: t.pane, argv: ["sh", "-c", '${EDITOR:-vi} "$1"; rm -f "$1"', "sh", file] });
  }

  keybinds() {
    this.leave();
    openOverlay({ mod: "drover-prefix", kind: "dialog", width: 760, props: { view: "keys" } });
  }

  prefixKey(e, ch, cx) {
    const ks = e.keystroke;
    if (ks === "tab" || ks === "shift-tab") { this.cyclePane(ks === "tab" ? 1 : -1); this.mode = null; return; }
    if (ch && /^[1-9]$/.test(ch)) return this.then("tab.select", { index: Number(ch) });
    const t = this.target ?? {};
    switch (ch) {
      case "?": return this.keybinds();
      case "s": return this.then("app.settings");
      case "q": return this.then("window.minimize"); // detach: the agents keep running
      case "R":
        this.leave();
        return notify({ title: "Config reloaded", body: "Herdr reloads keys, layouts and mods as they change.", level: "info", timeout: 2000 });
      case "o": return this.openNotificationTarget();
      case "w": return this.startNavigate();
      case "g": return this.then("mod.open", { name: "drover-agent-search" });
      case "N": return this.then("space.new");
      case "G":
        this.leave();
        if (t.space) openOverlay({ mod: "worktree", kind: "dialog", width: 460, height: 280, props: { space: t.space, folder: panes().find((p) => p.pane === t.pane)?.cwd, action: "new" } });
        return;
      case "W": return this.then("space.rename", t.space ? { id: t.space } : {});
      case "D": return this.then("space.close", t.space ? { id: t.space } : {});
      case "c": return this.then("mod.open", { name: "drover-new-tab" });
      case "T": return this.then("tab.rename", t.tab ? { id: t.tab } : {});
      case "p": return this.then("tab.prev");
      case "n": return this.then("tab.next");
      case "X": return this.then("mod.open", { name: "drover-close-tab" });
      case "v": return this.then("mod.open", { name: "scratchpad-split-right" }); // closes a scratchpad first
      case "-": return this.then("mod.open", { name: "scratchpad-split" }); // closes a scratchpad first
      case "x": return this.then("pane.close");
      case "P": return this.then("pane.rename");
      case "e": return this.editScrollback();
      case "[": return this.startCopy(cx);
      case "z": return this.then("pane.zoom");
      case "r": this.mode = "resize"; return;
      case "b": return this.then("layout.toggle", { id: "sidebar" });
      case "h": case "j": case "k": case "l": return this.then("pane.go", { direction: DIRS[ch] });
    }
    if (!MODS.includes(e.key)) this.leave(); // anything else cancels, as in console Herdr
  }

  // --- navigate: a cursor in the Spaces list ------------------------------

  startNavigate() {
    this.mode = "navigate";
    const sp = spaces();
    const cur = sp.find((s) => s.id === this.target?.space) ?? sp.find((s) => s.active) ?? sp[0];
    setNav(cur?.id ?? null);
  }

  navigateKey(e, ch, cx) {
    const from = this.target?.pane ?? null;
    const sp = spaces();
    const at = Math.max(0, sp.findIndex((s) => s.id === navId()));
    const done = () => { setNav(null); this.mode = null; };
    if (e.key === "escape") { setNav(null); return this.leave(); }
    if (e.key === "up" || e.key === "down") {
      if (sp.length) setNav(sp[(at + (e.key === "up" ? -1 : 1) + sp.length) % sp.length].id);
      return;
    }
    if (e.key === "enter") {
      const id = navId();
      done();
      return id ? run("space.select", { id }) : this.leave();
    }
    if (ch && /^[1-9]$/.test(ch)) { done(); return run("space.select", { index: Number(ch) }); }
    if (ch === "?") { setNav(null); return this.keybinds(); }
    if (e.keystroke === "tab" || e.keystroke === "shift-tab") {
      this.cyclePane(e.keystroke === "tab" ? 1 : -1);
      return this.keepKeyboard(from);
    }
    const dir = DIRS[ch] ?? DIRS[e.key];
    if (dir) {
      run("pane.go", { direction: dir });
      return this.keepKeyboard(from);
    }
  }

  // Navigate mode moves between panes, which takes the keyboard there. Take it
  // back now; if the move lands later, the next render takes it back (moving).
  keepKeyboard(from) {
    this.moving = { from };
    this.handle.focus();
  }

  // --- resize ------------------------------------------------------------

  resizeKey(e, ch) {
    if (e.key === "escape" || e.key === "enter" || ch === "q") return this.leave();
    const dir = DIRS[ch] ?? DIRS[e.key];
    if (dir) run("pane.resize", { direction: dir, px: 40, ...(this.target?.pane ? { pane: this.target.pane } : {}) });
  }

  // --- copy: a cursor drawn as a one-cell selection, vi keys -------------

  startCopy(cx) {
    const term = this.target?.terminal;
    if (!term) return this.leave();
    this.mode = "copy";
    this.copy = { term, pos: null, anchor: null, search: null, last: null, rows: new Map() };
    run("terminal.select", { terminal: term, at: "cursor" });
    this.placeCursor();
  }

  // The copy cursor starts where the terminal's cursor is: the selection made at
  // it. Read now, or by the render the new selection brings.
  placeCursor() {
    const c = this.copy;
    if (!c || c.pos) return;
    const sel = terminals().find((x) => x.address === c.term)?.selection;
    if (!sel) return;
    c.pos = sel.end;
    this.show();
  }

  total() {
    return terminalRows(this.copy.term, 0, 0)?.total ?? 0;
  }

  // One row as a string, one character per column (a wide one fills two).
  line(r) {
    const c = this.copy.rows;
    if (!c.has(r)) {
      const from = Math.floor(r / 128) * 128;
      const got = terminalRows(this.copy.term, from, 128);
      (got?.rows ?? []).forEach((row, i) => {
        let s = "";
        for (const cell of row.cells) s += (cell.text || " ").repeat(cell.wide ? 2 : 1);
        c.set(from + i, { s, wrapped: row.wrapped });
      });
      if (!c.has(r)) c.set(r, { s: "", wrapped: false });
    }
    return c.get(r);
  }

  show() {
    const { term, pos, anchor } = this.copy;
    if (pos) run("terminal.select", { terminal: term, at: anchor ?? pos, to: pos });
  }

  clearCopy() {
    if (!this.copy) return;
    run("terminal.clear_selection", { terminal: this.copy.term });
    run("terminal.scroll", { terminal: this.copy.term, to: "bottom" });
    this.copy = null;
  }

  exitCopy() {
    this.clearCopy();
    this.leave();
  }

  // vi word classes: 0 blank, 1 word, 2 punctuation.
  cls(ch) {
    if (!ch || /\s/.test(ch)) return 0;
    return /[\p{L}\p{N}_]/u.test(ch) ? 1 : 2;
  }
  charAt(p) {
    return this.line(p.row).s[p.col] ?? " ";
  }
  // One cell on, through every row as one stream; a row's end counts as a blank.
  step(p, d) {
    const len = (r) => this.line(r).s.length;
    let { row, col } = p;
    col += d;
    if (col > len(row)) { if (row + 1 >= this.total()) return null; row++; col = 0; }
    else if (col < 0) { if (row === 0) return null; row--; col = len(row); }
    return { row, col };
  }
  word(p, kind) {
    let q = p;
    if (kind === "w") {
      const c0 = this.cls(this.charAt(q));
      while (c0 && q && this.cls(this.charAt(q)) === c0) q = this.step(q, 1);
      while (q && !this.cls(this.charAt(q))) q = this.step(q, 1);
      return q ?? p;
    }
    const d = kind === "e" ? 1 : -1;
    q = this.step(q, d);
    while (q && !this.cls(this.charAt(q))) q = this.step(q, d);
    if (!q) return p;
    const c = this.cls(this.charAt(q));
    for (;;) { const n = this.step(q, d); if (!n || this.cls(this.charAt(n)) !== c) break; q = n; }
    return q;
  }
  // vi { and }: past this paragraph to the next blank line.
  paragraph(p, d) {
    const total = this.total();
    const blank = (r) => !this.line(r).s.trim();
    let r = p.row + d;
    while (r > 0 && r < total - 1 && blank(r)) r += d;
    while (r > 0 && r < total - 1 && !blank(r)) r += d;
    return { row: Math.max(0, Math.min(total - 1, r)), col: 0 };
  }

  // Search the history for q from p in direction d, wrapping once. Smart case.
  find(q, p, d) {
    const total = this.total();
    if (!q || !total) return null;
    const fold = q === q.toLowerCase();
    const hay = (r) => (fold ? this.line(r).s.toLowerCase() : this.line(r).s);
    for (let k = 0; k <= total; k++) {
      const r = (((p.row + d * k) % total) + total) % total;
      const s = hay(r);
      let at;
      if (d > 0) at = s.indexOf(q, k === 0 ? p.col + 1 : 0);
      else at = k === 0 ? (p.col > 0 ? s.lastIndexOf(q, p.col - 1) : -1) : s.lastIndexOf(q);
      if (at >= 0) return { row: r, col: at };
    }
    return null;
  }

  copyText(cx) {
    const { pos, anchor } = this.copy;
    if (!anchor) return 0;
    const [a, b] = anchor.row < pos.row || (anchor.row === pos.row && anchor.col <= pos.col) ? [anchor, pos] : [pos, anchor];
    let out = "";
    for (let r = a.row; r <= b.row; r++) {
      const { s, wrapped } = this.line(r);
      const piece = s.slice(r === a.row ? a.col : 0, r === b.row ? b.col + 1 : s.length);
      out += r === b.row ? piece.replace(/\s+$/, "") : wrapped ? piece : piece.replace(/\s+$/, "") + "\n";
    }
    cx.write_to_clipboard(out);
    return b.row - a.row + 1;
  }

  copyKey(e, ch, cx) {
    const c = this.copy;
    if (!c) return;
    if (!c.pos) return e.key === "escape" || ch === "q" ? this.exitCopy() : undefined; // no cursor yet
    if (c.search) { // typing a search
      if (e.key === "escape") c.search = null;
      else if (e.key === "enter") {
        c.last = { q: c.search.q, d: c.search.d };
        c.search = null;
        const hit = this.find(c.last.q, c.pos, c.last.d);
        if (hit) { c.pos = hit; this.show(); } else if (c.last.q) notify({ title: `Not found: ${c.last.q}`, level: "info", timeout: 1500 });
      } else if (e.key === "backspace") c.search.q = c.search.q.slice(0, -1);
      else if (e.keystroke === "ctrl-u") c.search.q = "";
      else if (ch) c.search.q += ch;
      return;
    }
    if (e.key === "escape" || ch === "q") return this.exitCopy();
    if (e.key === "enter" || ch === "y") {
      const n = this.copyText(cx);
      this.exitCopy();
      if (n) notify({ title: n === 1 ? "Copied" : `Copied ${n} lines`, level: "success", timeout: 1200 });
      return;
    }
    if (ch === "v" || ch === " ") { c.anchor = c.anchor ? null : { ...c.pos }; return this.show(); }
    if (ch === "/" || ch === "?") { c.search = { q: "", d: ch === "/" ? 1 : -1 }; return; }

    const total = this.total();
    const page = panes().find((p) => p.terminal === c.term)?.scroll?.len ?? 24;
    let { row, col } = c.pos;
    const dir = DIRS[ch] ?? DIRS[e.key];
    if (dir === "left") col--;
    else if (dir === "right") col++;
    else if (dir === "up") row--;
    else if (dir === "down") row++;
    else if (ch === "w" || ch === "b" || ch === "e") ({ row, col } = this.word(c.pos, ch));
    else if (ch === "{" || ch === "}") ({ row, col } = this.paragraph(c.pos, ch === "{" ? -1 : 1));
    else if (ch === "0") col = 0;
    else if (ch === "^") col = Math.max(0, this.line(row).s.search(/\S/));
    else if (ch === "$") col = Math.max(0, this.line(row).s.replace(/\s+$/, "").length - 1);
    else if (ch === "g") { row = 0; col = 0; }
    else if (ch === "G") { row = total - 1; col = 0; }
    else if (e.key === "pageup") row -= page;
    else if (e.key === "pagedown") row += page;
    else if (e.keystroke === "ctrl-u") row -= Math.floor(page / 2);
    else if (e.keystroke === "ctrl-d") row += Math.floor(page / 2);
    else if (ch === "n" || ch === "N") {
      if (!c.last?.q) return;
      const hit = this.find(c.last.q, c.pos, ch === "n" ? c.last.d : -c.last.d);
      if (!hit) return notify({ title: `Not found: ${c.last.q}`, level: "info", timeout: 1500 });
      ({ row, col } = hit);
    } else return;
    row = Math.max(0, Math.min(total - 1, row));
    col = Math.max(0, Math.min(Math.max(1, this.line(row).s.length) - 1, col));
    c.pos = { row, col };
    this.show();
  }

  // --- keys --------------------------------------------------------------

  key(e, cx) {
    this.moving = null; // a key here means the last move, if any, has settled
    if (e.keystroke === "ctrl-b") return; // arrives as the "send" command (keys.json)
    const ch = e.modifiers?.control || e.modifiers?.platform ? null : e.key_char;
    if (this.mode === "prefix") return e.key === "escape" ? this.leave() : this.prefixKey(e, ch, cx);
    if (this.mode === "navigate") return this.navigateKey(e, ch, cx);
    if (this.mode === "resize") return this.resizeKey(e, ch);
    if (this.mode === "copy") return this.copyKey(e, ch, cx);
  }

  // --- the keybinds panel (a dialog) ---------------------------------------

  initKeys(cx) {
    this.mode = "keys";
    this.filter = null; // null: not filtering
    this.top = 0;
    this.handle.focus();
  }

  keysRows() {
    const q = (this.filter ?? "").toLowerCase();
    const out = [];
    for (const [group, rows] of KEYBINDS) {
      const hit = rows.filter(([k, what]) => !q || k.toLowerCase().includes(q) || what.toLowerCase().includes(q));
      if (!hit.length) continue;
      if (out.length) out.push({ gap: true });
      out.push({ group });
      for (const [k, what] of hit) out.push({ k, what });
    }
    return out;
  }

  keysKey(e) {
    const close = () => props()?.overlay && closeOverlay(props().overlay);
    const max = Math.max(0, this.keysRows().length - KEYS_SHOWN);
    const move = (d) => { this.top = Math.max(0, Math.min(max, this.top + d)); };
    const ch = e.modifiers?.control || e.modifiers?.platform ? null : e.key_char;
    if (this.filter !== null) {
      if (e.key === "escape") { this.filter = null; this.top = 0; }
      else if (e.key === "enter") close();
      else if (e.key === "backspace") { this.filter = this.filter.slice(0, -1); this.top = 0; }
      else if (e.keystroke === "ctrl-u") { this.filter = ""; this.top = 0; }
      else if (e.key === "up" || e.key === "down") move(e.key === "up" ? -1 : 1);
      else if (ch) { this.filter += ch; this.top = 0; }
      return;
    }
    if (e.key === "escape" || e.key === "enter" || ch === "q") return close();
    if (ch === "/") { this.filter = ""; return; }
    if (ch === "j" || e.key === "down") move(1);
    else if (ch === "k" || e.key === "up") move(-1);
    else if (e.key === "pagedown") move(KEYS_SHOWN);
    else if (e.key === "pageup") move(-KEYS_SHOWN);
  }

  renderKeys(t) {
    // The dialog takes the keyboard when it opens; ask again until it has it.
    if (this.handle.is_focused()) this.had = true;
    else if (!this.had) this.handle.focus();
    const rows = this.keysRows();
    this.top = Math.min(this.top, Math.max(0, rows.length - KEYS_SHOWN));
    const shown = rows.slice(this.top, this.top + KEYS_SHOWN);
    const line = (el) => el.h(LINE).flex_none().items_center();
    const tall = LINE * KEYS_SHOWN;
    return v_flex()
      .id("drover-keybinds")
      .track_focus(this.handle)
      .on_key_down((e, cx) => { this.keysKey(e); cx.stop_propagation(); cx.notify(); })
      .w_full()
      .px(10)
      .py(8)
      .bg(t.popover)
      .font_family(MONO())
      .text_size(13)
      .text_color(t.foreground)
      .child(line(h_flex()).child(div().flex_1().font_semibold().child("keybinds"))
        .child(div().px(16).bg(t.accent).text_color(t.accent_foreground || t.background).child("esc close")))
      .child(line(h_flex()).px(8).text_color(t.dim)
        .child(this.filter === null ? "/ press / to filter by command or shortcut" : `/ ${this.filter}▏`))
      .child(div().h(LINE))
      .child(h_flex().items_start().h(tall)
        .child(v_flex().flex_1().px(8).children(shown.map((r) =>
          r.gap ? line(div())
          : r.group ? line(h_flex()).text_color(t.accent).child(r.group)
          : line(h_flex()).child(div().w(270).flex_none().text_color(t.ansi5 || t.accent).child(r.k)).child(div().child(r.what)))))
        .when(rows.length > KEYS_SHOWN, (el) => el.child(v_flex().w(4).h(tall).flex_none()
          .child(div().h(tall * (this.top / rows.length)))
          .child(div().w(4).h(tall * (KEYS_SHOWN / rows.length)).bg(t.dim)))))
      .child(div().h(LINE))
      .child(line(h_flex()).px(8).text_color(t.dim)
        .child(rows.length ? "search / · scroll j/k/↑↓/pgup/pgdn · close esc/enter" : "no matches · esc clears the filter"));
  }

  // --- render ------------------------------------------------------------

  render() {
    const t = theme();
    if (this.mode === "keys") return this.renderKeys(t);
    this.checkKeyboard();
    this.placeCursor();
    const root = div().id("drover-prefix").track_focus(this.handle)
      .on_key_down((e, cx) => { this.key(e, cx); cx.stop_propagation(); cx.notify(); })
      // A click anywhere else ends the mode, as in console Herdr; the click puts the keyboard where it lands.
      .on_mouse_down_out((_e, cx) => { if (this.mode) { this.drop(); cx.notify(); } });
    if (!this.mode) return root; // nothing drawn: the floating block hides
    const [label, hints] = BARS[this.mode];
    const c = this.copy;
    const tail = this.mode === "copy" && c?.search
      ? [h_flex().child(div().font_bold().text_color(t.accent).child(c.search.d > 0 ? "/" : "?")).child(div().child(`${c.search.q}▏`))]
      : hints.map(([k, what]) => h_flex().gap(8).child(div().font_bold().text_color(t.accent).child(k)).child(div().text_color(t.dim).child(what)));
    return root.child(h_flex()
      .h(LINE)
      .gap(16)
      .items_center()
      .font_family(MONO())
      .text_size(13)
      .text_color(t.foreground)
      .child(div().px(8).bg(t.accent).font_bold().text_color(t.accent_foreground || t.background).child(label))
      .when(this.mode === "copy" && Boolean(c?.anchor), (el) => el.child(div().text_color(t.accent).child("selecting")))
      .children(tail));
  }
}
