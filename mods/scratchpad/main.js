// A scratchpad for one terminal pane: write a prompt here, then Cmd+Enter drops
// it into that pane's agent without pressing Enter. Opened below its pane by
// the scratchpad-toggle mod (Cmd+Shift+S), with props {terminal}.
//
// The text is a plain file, data/scratchpad/<terminal>.txt under the app home,
// saved as you type. The pad watches it, so an agent writing that file makes
// its text appear here (unless you have unsaved typing, which wins).
//
// shared("scratchpad-panes") maps each pad's pane id to its terminal, so the
// toggle and the pad itself can find one from the other.

import { View, div } from "gpui-kit";
import { v_flex, h_flex, Textarea, TextareaState } from "gpui-base";
import {
  appHome, checking, exec, focused, home, nextCommand, panes, props,
  readTextFile, run, settings, shared, setShared, theme, watchFolder, writeTextFile,
} from "herdr";

const MAP = "scratchpad-panes";
const FIT = "scratchpad-fit";
const ROWS = 5;   // the pad opens this many lines tall
const PAD = 6;
const BAR = 22;

function safe(id) {
  return String(id).replace(/[^A-Za-z0-9._-]/g, "_");
}

export default class Scratchpad extends View {
  init(_props, cx) {
    this.terminal = props()?.terminal ?? null;
    this.dir = `${appHome()}/data/scratchpad`;
    this.file = this.terminal ? `${this.dir}/${safe(this.terminal)}.txt` : null;
    this.saved = null;       // what the file holds, as far as we know
    this.loaded = false;
    this.hasFocus = false;
    this.lastWiped = null;   // brought back by Ctrl+Z
    this.flash = null;
    this.flashGen = 0;
    this.saveGen = 0;

    this.area = TextareaState.new({ placeholder: "Write a prompt…  Cmd+Enter drops it into the pane above, without sending" });
    this.area.set_soft_wrap(true);
    this.area.set_rows(ROWS);
    this.area.on("change", (_e, cx) => {
      if (this.loaded && this.area.value() !== this.saved) this.scheduleSave(cx);
    });
    this.area.on("submit", (e, cx) => {
      if (e?.secondary) this.emit(cx);
    });
    this.area.on("focus", (_e, cx) => { this.hasFocus = true; this.register(); cx.notify(); });
    this.area.on("blur", (_e, cx) => { this.hasFocus = false; this.keepCursor(); this.saveNow(cx); cx.notify(); });

    if (!this.file) return;
    cx.spawn(async (cx) => {
      if (!checking()) await exec("mkdir", ["-p", this.dir]);
      const text = await readTextFile(this.file);
      this.saved = text;
      this.area.set_value(text ?? "");
      this.loaded = true;
      cx.notify();
      if (checking()) return;
      // Watch the folder by its real path: file events don't come through a
      // symlink (macOS /tmp is one), and an app home can sit behind one.
      const real = (await exec("/bin/pwd", ["-P"], { cwd: this.dir })).stdout.trim() || this.dir;
      await this.reloadFromDisk();
      for (;;) {
        await watchFolder(real);
        await this.reloadFromDisk();
        cx.notify();
      }
    });

    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        if (c === "focus") {
          // Sent to this copy alone when focus lands on its pane (pane.go, a
          // popup over it closing): the textarea takes the keyboard.
          this.grab(cx);
        } else if (c === "grab") {
          // Sent to every pad by the toggle: only the focused one acts.
          if (this.isMine(focused()?.pane)) this.grab(cx);
        } else if (this.isMine(focused()?.pane)) {
          if (c === "emit") this.emit(cx);
          else if (c === "close") this.close_(cx);
          else if (c === "undo") this.undo(cx);
          else if (c === "kill") this.killLine(cx);
        }
        cx.notify();
      }
    });
  }

  // Give the textarea the keyboard, now and again after 600 ms: Herdr keeps
  // settling pane focus for a moment and can take it back (its own prompt
  // mod does the same).
  grab(cx) {
    this.area.focus();
    // Back where you left the cursor, or at the end of the text.
    const len = this.area.value().length;
    const r = this.cursor ?? { start: len, end: len };
    this.area.set_selected_range({ start: Math.min(r.start, len), end: Math.min(r.end, len) });
    if (cx?.timer) cx.timer.after(600, () => this.area.focus());
  }

  // Called on every render: when this pad's pane has just become the focused
  // pane (opened, toggled to, clicked, pane.go), take the keyboard once.
  // It runs during render, where text state can't change, so the actual focus
  // and blur happen in a timer task right after.
  followFocus(cx) {
    const mine = this.isMine(focused()?.pane);
    if (mine && !this.paneWasFocused) cx.timer.after(0, (cx) => this.grab(cx));
    // Focus went to another pane while the textarea kept the keyboard: hand it back.
    if (!mine && this.hasFocus) cx.timer.after(0, () => { if (this.hasFocus) this.area.blur(); });
    this.paneWasFocused = mine;
  }

  // The cursor is kept in localStorage, which copies with the same props (the
  // same terminal) share and which outlives the pane: closing the pad and
  // opening it again puts the cursor back. null means "at the end".
  get cursor() {
    try { return JSON.parse(localStorage.getItem("cursor") ?? "null"); } catch { return null; }
  }

  setCursor(range) {
    try { localStorage.setItem("cursor", JSON.stringify(range)); } catch { /* no storage: cursor goes to the end */ }
  }

  keepCursor() {
    try { this.setCursor(this.area.selected_range()); } catch { /* state already released */ }
  }

  // ---- which pane is this copy ------------------------------------------

  myPane() {
    const live = panes();
    const map = shared(MAP) ?? {};
    const mapped = Object.keys(map).find((id) => map[id] === this.terminal && live.some((p) => p.pane === id && p.mod === "scratchpad"));
    if (mapped) return mapped;
    const f = focused();
    const p = live.find((p) => p.pane === f?.pane);
    return p?.mod === "scratchpad" && !Object.prototype.hasOwnProperty.call(map, p.pane) ? p.pane : null;
  }

  isMine(pane) {
    return !!pane && pane === this.myPane();
  }

  register() {
    const pane = this.myPane();
    if (!pane || !this.terminal) return;
    const map = shared(MAP) ?? {};
    if (map[pane] !== this.terminal) setShared(MAP, { ...map, [pane]: this.terminal });
  }

  owner() {
    return panes().find((p) => p.terminal === this.terminal) ?? null;
  }

  // ---- saving and reloading ---------------------------------------------

  scheduleSave(cx) {
    const gen = ++this.saveGen;
    cx.timer.after(400, (cx) => { if (gen === this.saveGen) this.saveNow(cx); });
  }

  saveNow(cx) {
    if (!this.loaded || !this.file) return;
    const text = this.area.value();
    if (text === (this.saved ?? "")) return; // nothing typed (no file counts as empty)
    cx.spawn(async () => this.write(text));
  }

  async write(text) {
    const before = this.saved;
    try {
      await writeTextFile(this.file, text, before);
    } catch (_stale) {
      // The file changed under us (an agent wrote it). If the pad still shows
      // what it last loaded, take the file's text; if you typed since, typing wins.
      const disk = await readTextFile(this.file);
      if (this.area.value() === (before ?? "")) {
        this.saved = disk;
        this.area.set_value(disk ?? "");
        this.setCursor(null);
        return;
      }
      await writeTextFile(this.file, text, disk);
    }
    this.saved = text;
  }

  async reloadFromDisk() {
    const disk = await readTextFile(this.file);
    if (disk === null || disk === this.saved) return;
    const unsaved = this.area.value() !== (this.saved ?? "");
    this.saved = disk;
    if (!unsaved) { this.area.set_value(disk); this.setCursor(null); }
  }

  // ---- actions ------------------------------------------------------------

  say(cx, text) {
    this.flash = text;
    const gen = ++this.flashGen;
    cx.notify();
    cx.timer.after(3000, (cx) => { if (gen === this.flashGen) { this.flash = null; cx.notify(); } });
  }

  emit(cx) {
    // Trailing line breaks and spaces are dropped: the Cmd+Enter that sends can
    // also reach the textarea as a new line, and the agent would get it too.
    const text = this.area.value().replace(/\s+$/, "");
    if (!text.trim()) return;
    const owner = this.owner();
    if (!owner) return this.say(cx, "its pane is gone");
    const clip = `${home()}/Library/Caches/herdr-scratchpad-clip.plist`;
    const script = `${appHome()}/mods/scratchpad/clip.jxa`;
    this.lastWiped = text;
    this.area.set_value("");
    this.saveNow(cx);
    cx.spawn(async (cx) => {
      const r = await exec("osascript", ["-l", "JavaScript", script, "put", clip, text]);
      if (r.code !== 0) {
        this.area.set_value(text);
        return this.say(cx, `couldn't send: ${r.stderr.trim() || "clipboard error"}`);
      }
      // Give the keyboard back first, or the textarea keeps it and Enter
      // lands here instead of in the agent's prompt.
      this.area.blur();
      run("pane.focus", { terminal: this.terminal });
      run("terminal.paste");
      cx.timer.after(700, () => { exec("osascript", ["-l", "JavaScript", script, "restore", clip]); });
    });
  }

  // Ctrl+K: delete to the end of the line (the line break itself when already
  // there), or the selection if there is one, as in a shell or a Mac text field.
  killLine(cx) {
    const text = this.area.value();
    const { start, end } = this.area.selected_range();
    let to = end;
    if (start === end) {
      const nl = text.indexOf("\n", start);
      to = nl === -1 ? text.length : nl === start ? start + 1 : nl;
    }
    if (to === start) return;
    this.area.set_value(text.slice(0, start) + text.slice(to));
    this.area.set_selected_range({ start, end: start });
    this.saveNow(cx);
  }

  undo(cx) {
    if (this.lastWiped === null) return;
    const now = this.area.value();
    this.area.set_value(now ? `${this.lastWiped}\n${now}` : this.lastWiped);
    this.lastWiped = null;
    this.saveNow(cx);
  }

  close_(cx) {
    const pane = this.myPane();
    this.keepCursor();
    this.saveNow(cx);
    this.area.blur();
    const owner = this.owner();
    if (owner) run("pane.focus", { pane: owner.pane });
    if (pane) {
      const map = { ...(shared(MAP) ?? {}) };
      delete map[pane];
      setShared(MAP, map);
      run("pane.close", { pane });
    }
  }

  // When the pad's pane is gone (its program exited, or it was closed), the pad
  // closes too; its text stays on disk. Only once the pane has been seen, so a
  // restart that brings terminals back late doesn't close it, and only if the
  // pane is still missing half a second later.
  followOwner(cx) {
    if (this.owner()) { this.ownerSeen = true; return; }
    if (!this.ownerSeen || this.orphanCheck) return;
    this.orphanCheck = true;
    cx.timer.after(500, () => {
      this.orphanCheck = false;
      if (this.owner()) return;
      const pane = this.myPane();
      if (!pane) return;
      const map = { ...(shared(MAP) ?? {}) };
      delete map[pane];
      setShared(MAP, map);
      run("pane.close", { pane });
    });
  }

  async close() {
    if (this.loaded) this.keepCursor(); // closed by ⌘⇧S, which closes the pane directly
    const text = this.area?.value();
    if (this.loaded && this.file && text !== undefined && text !== (this.saved ?? "")) await this.write(text);
  }

  // ---- view ---------------------------------------------------------------

  // A pad the toggle just opened is listed in shared(FIT): until it's sized,
  // the textarea shows at its natural five rows, and the pane is shrunk or
  // grown by the difference so the pad opens five lines tall.
  needsFit() {
    const pane = this.myPane();
    return !!pane && (shared(FIT) ?? []).includes(pane);
  }

  tryFit(cx) {
    if (!this.rootH || !this.textH || !this.needsFit()) return;
    const pane = this.myPane();
    const delta = Math.round(this.rootH - (this.textH + PAD * 2 + BAR));
    // Each request to fit (opening, or a split below the pad) gets three tries.
    if (!this.fitting) { this.fitting = true; this.fitTries = 0; }
    this.fitTries += 1;
    if (Math.abs(delta) > 2 && this.fitTries <= 3) {
      // pane.resize moves the named side's border outward. Move the border the
      // pad shares with its pane above, whatever sits below the pad: down from
      // that pane to shrink the pad, up from the pad to grow it.
      const owner = this.owner();
      if (delta > 0 && owner) run("pane.resize", { pane: owner.pane, direction: "down", px: delta });
      else if (delta > 0) run("pane.resize", { pane, direction: "down", px: delta });
      else run("pane.resize", { pane, direction: "up", px: -delta });
      return;
    }
    this.fitting = false;
    setShared(FIT, (shared(FIT) ?? []).filter((p) => p !== pane));
    cx.notify();
  }

  render(cx) {
    if (this.loaded) this.followFocus(cx);
    this.followOwner(cx);
    const t = theme();
    const s = settings();
    const owner = this.owner();
    const who = owner?.app ?? owner?.name ?? (owner?.title !== this.terminal ? owner?.title : null);
    const target = owner ? `→ ${who ? `${who}·` : ""}${this.terminal}` : "its pane is gone";
    const hint = this.lastWiped !== null ? "Cmd+Enter send · Ctrl+Z undo · Esc close" : "Cmd+Enter send · Esc close";
    const fitting = this.needsFit();
    const text = Textarea.new(this.area).text_size(s.font_size ?? 13).font_family(s.font_family ?? "Menlo");
    return v_flex().id("root").size_full().bg(t.background).text_color(t.foreground)
      .on_size_change((size, cx) => { this.rootH = size.height; this.tryFit(cx); })
      .child(
        div().flex_1().min_h(0).p(PAD).child(fitting
          ? v_flex().id("measure").w_full().flex_none()
              .on_size_change((size, cx) => { this.textH = size.height; this.tryFit(cx); })
              .child(text.w_full())
          : text.size_full()))
      .child(
        h_flex().flex_none().h(BAR).px(10).gap(12).justify_between().text_size(11)
          .bg(t.chrome).text_color(t.muted)
          .child(div().text_color(owner ? t.muted : t.blocked).child(this.flash ?? target))
          .child(div().text_color(t.dim).child(hint)));
  }
}
