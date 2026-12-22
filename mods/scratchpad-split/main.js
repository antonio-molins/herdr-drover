// Cmd+Shift+D (and ⌃B -): split the focused pane down. When that pane has a
// scratchpad below it, the new pane goes below the pad instead, so the pad stays
// right under the pane it writes to; the pane and the new one then get even
// sizes and the pad refits to five lines. Without a pad it's a plain split.

import { View, div } from "gpui-kit";
import { run, props, closeOverlay, focused, panes, shared, setShared } from "herdr";

const MAP = "scratchpad-panes";
const FIT = "scratchpad-fit";

export default class ScratchpadSplit extends View {
  init(_props, cx) {
    const overlay = props()?.overlay;
    if (!overlay) return; // herdr-app check loads it without opening it

    const f = focused();
    const before = panes();
    const here = before.find((p) => p.pane === f?.pane);
    const map = shared(MAP) ?? {};
    const pad = here?.terminal
      ? Object.keys(map).find((id) => map[id] === here.terminal && before.some((p) => p.pane === id && p.mod === "scratchpad"))
      : null;
    if (!pad) {
      closeOverlay(overlay);
      run("pane.split", { direction: "down" });
      return;
    }

    const live = new Set(before.map((p) => p.pane));
    run("pane.split", { direction: "down", pane: pad });
    let tries = 0;
    const settle = (cx) => {
      const added = panes().find((p) => !live.has(p.pane));
      if (!added && ++tries < 20) return cx.timer.after(50, settle);
      closeOverlay(overlay);
      if (!added) return;
      run("layout.resize", { id: here.pane, weight: 1 });
      run("layout.resize", { id: added.pane, weight: 1 });
      setShared(FIT, [...(shared(FIT) ?? []), pad]);
      run("pane.focus", { pane: added.pane });
    };
    cx.timer.after(50, settle);
  }

  render() {
    return div();
  }
}
