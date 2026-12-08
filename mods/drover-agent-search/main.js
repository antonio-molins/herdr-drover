// cmd-shift-a: search every open agent, in every space and on every machine, like
// Chrome's tab search. Type to filter (agent, space, machine or program; words
// AND'd), up/down to move, Enter or click to go there, Esc to leave. With nothing
// typed, the agent you were on before comes first (shared "agents.recent", kept
// by drover-agents), so cmd-shift-a then Enter goes back to it. Then the rest in
// the Spaces panel's order: needs you, working, done, idle, the latest visited
// first in each; the one you're on last. Typing puts agents whose name matches on top.
// Local addition to Drover, not part of the upstream repo.

import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, ScrollHandle } from "gpui-base";
import { agents, panes, spaces, run, theme, shared, props, closeOverlay } from "herdr";

const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };
const RANK = { blocked: 4, working: 3, done: 2, idle: 1 };

// The agent's name as the Drover lists show it (same rule as drover-spaces).
const clean = (s) => (s ?? "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
function agentName(a, tab, ps) {
  const mine = ps.filter((p) => p.tab === a.tab && p.terminal);
  const l = mine.find((p) => p.program?.agent) ?? mine.find((p) => p.focused) ?? mine[0];
  const prog = l?.program?.name;
  const live = clean(l?.title);
  const telling = live && live !== prog && !/^[~/]|^[A-Za-z]:\\/.test(live) && !live.includes("@") && live.toLowerCase() !== l?.program?.key;
  const name = tab ? ((tab.name === prog || !tab.named) && telling ? live : tab.name) : a.title || prog || "";
  return /^\d+$/.test(name) ? a.program?.name || name : name;
}

function duration(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

// "fl mo" finds "Financial model": every letter, in order.
function fuzzy(word, text) {
  let i = 0;
  for (const ch of text) if (ch === word[i]) i++;
  return i === word.length;
}

export default class AgentSearch extends View {
  init(_props, cx) {
    this.query = "";
    this.at = 0;
    this.list = [];
    this.scroll = ScrollHandle.new();
    this.handle = cx.focus_handle();
    this.input = InputState.new({ placeholder: "Search agents in every space and machine…" });
    this.input.on("change", (_e, cx) => {
      this.query = this.input.value();
      this.at = 0;
      this.scroll.scroll_to_item(0);
      cx.notify();
    });
    this.input.on("submit", () => this.go(this.list[this.at]));
    this.input.focus();
    cx.timer.after(600, () => this.input.focus());
  }

  close() {
    const overlay = props()?.overlay;
    if (overlay) closeOverlay(overlay);
  }

  go(r) {
    if (!r) return;
    this.close();
    run("pane.focus", { pane: r.a.pane });
  }

  rows() {
    const sp = spaces(), ps = panes();
    const colors = shared("space.colors") ?? {};
    const all = agents().map((a) => {
      const s = sp.find((x) => x.id === a.space);
      const tab = (s?.tabs ?? []).find((c) => c.id === a.tab);
      const machine = s?.machine ?? (a.address.includes("/") ? a.address.split("/")[0] : null);
      const c = colors[a.space] ?? "ansi6";
      return {
        a,
        name: agentName(a, tab, ps),
        space: a.space_name || s?.name || "",
        machine,
        fill: c.startsWith("#") ? c : MARK[c] ?? null,
        rank: RANK[a.status] ?? 0,
      };
    });
    const words = this.query.toLowerCase().split(/\s+/).filter(Boolean);
    // Buckets (needs you, working, done, idle); in each, the latest visited first
    // (shared "agents.recent"), then never-visited ones by their last status change.
    const recent = shared("agents.recent") ?? [];
    const visit = new Map(recent.map((x, i) => [x, i]));
    const seen = (r) => visit.get(r.a.address) ?? Infinity;
    const byBucket = (x, y) => y.rank - x.rank || (seen(x) - seen(y) || 0) || (y.a.since ?? 0) - (x.a.since ?? 0) || y.a.seq - x.a.seq;
    if (!words.length) {
      // Like Chrome: the agent you were on before comes first, so cmd-shift-a, Enter
      // goes back (and again flips back). Then everything else by bucket; the one
      // you're on last.
      const here = all.find((r) => r.a.focused);
      const prev = recent.map((x) => all.find((r) => r.a.address === x)).find((r) => r && r !== here);
      const rest = all.filter((r) => r !== here && r !== prev).sort(byBucket);
      return [prev, ...rest, here].filter(Boolean);
    }
    const hay = (r) => [r.name, r.space, r.machine ?? "this computer", r.a.program?.name ?? ""].join(" ").toLowerCase();
    const score = (r) => {
      const name = r.name.toLowerCase();
      if (words.every((w) => name.includes(w))) return name.startsWith(words[0]) ? 3 : 2;
      return 1;
    };
    return all
      .filter((r) => { const h = hay(r); return words.every((w) => h.includes(w) || fuzzy(w, r.name.toLowerCase())); })
      .map((r) => ({ ...r, score: score(r) }))
      .sort((x, y) => y.score - x.score || byBucket(x, y));
  }

  mark(t, a) {
    if (a.status === "working") return svg("mods/workspace-chrome/spinner.svg").size(12).mx(1).flex_none().text_color(t.working).spin(900);
    if (a.status === "blocked") return div().flex_none().px(6).h(18).rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).flex().items_center().child("Needs you");
    if (a.status === "done") return div().size(7).mx(3).flex_none().rounded(4).bg(t.done);
    return div().size(7).mx(3).flex_none().rounded(4).border(1.5).border_color(t.idle ?? t.dim);
  }

  render() {
    const t = theme();
    const now = Date.now();
    this.list = this.rows();
    this.at = Math.max(0, Math.min(this.at, this.list.length - 1));
    const move = (d) => {
      if (!this.list.length) return;
      this.at = (this.at + d + this.list.length) % this.list.length;
      this.scroll.scroll_to_item(this.at);
    };

    const row = (r, i) => {
      const on = i === this.at;
      const p = r.a.program;
      const letter = (r.space.replace(/[^\p{L}\p{N}]/gu, "").charAt(0) || "?").toUpperCase();
      const idle = r.a.status === "idle" && !r.a.focused;
      return h_flex()
        .id(`as-${r.a.address}`)
        .h(34)
        .flex_none()
        .px(10)
        .gap(10)
        .items_center()
        .rounded(8)
        .cursor_pointer()
        .when(on, (el) => el.bg(t.selected))
        .when(!on, (el) => el.hover((s) => s.bg(t.hover)))
        .on_click(() => this.go(r))
        .child(div().size(18).flex_none().rounded(5).bg(r.fill ?? t.dim).flex().items_center().justify_center()
          .text_size(10.5).font_bold().text_color("#ffffff").child(letter))
        .child(p?.icon ? (p.tint ? svg(p.icon).size(14).flex_none().text_color(t.foreground) : image(p.icon).w(14).h(14).flex_none()) : div().size(14).flex_none())
        .child(div().flex_1().min_w(0).truncate().text_color(idle ? t.muted : t.foreground).when(r.a.focused, (d) => d.font_semibold()).child(r.name))
        .child(div().flex_none().max_w(160).truncate().text_size(11.5).text_color(t.dim)
          .child(r.machine ? `${r.space} · ${r.machine}` : r.space))
        .when(Boolean(r.a.since), (el) => el.child(div().flex_none().w(28).text_right().text_size(11).text_color(t.dim).child(duration(now - r.a.since))))
        .child(h_flex().w(64).flex_none().justify_end().child(this.mark(t, r.a)));
    };

    return v_flex()
      .id("agent-search")
      .track_focus(this.handle)
      .w_full()
      .p(16)
      .gap(10)
      .bg(t.popover)
      .text_size(13)
      .on_key_down((e, cx) => {
        const k = e.key;
        if (k === "escape") return this.close();
        if (k === "down" || (k === "n" && e.modifiers.control)) move(1);
        else if (k === "up" || (k === "p" && e.modifiers.control)) move(-1);
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .child(h_flex().items_center()
        .child(div().flex_1().text_size(15).font_semibold().text_color(t.foreground).child("Search agents"))
        .child(div().text_size(11).text_color(t.dim).child(`${this.list.length} ${this.list.length === 1 ? "agent" : "agents"}`)))
      .child(h_flex().h(36).flex_none().px(10).gap(8).items_center().rounded(9).border_1().border_color(t.accent).bg(t.background)
        .child(svg("mods/workspace-chrome/search.svg").size(15).text_color(t.dim))
        .child(Input.new(this.input).flex_1().h_full().text_size(12.8).text_color(t.foreground)))
      .child(this.list.length
        // As tall as its rows up to about 13 of them, so the dialog stays centered.
        ? v_flex().id("as-list").max_h(446).overflow_y_scrollbar().track_scroll(this.scroll)
          .children(this.list.map(row))
        : div().px(10).py(8).text_color(t.dim).child(this.query ? "No agents match." : "No agents running."));
  }
}
