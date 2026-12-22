// ⌘D and ⌃B v: split the focused pane right, as Herdr's own split does. If that pane has
// a scratchpad open, or you're in the pad, the pad closes first (its text is
// kept; ⌘⇧S brings it back), so the split is the plain one from the pane.

import { View, div } from "gpui-kit";
import { run, props, closeOverlay, focused, panes, shared, setShared } from "herdr";

const MAP = "scratchpad-panes";
const DIRECTION = "right";

export default class ScratchpadSplit extends View {
  init() {
    const overlay = props()?.overlay;
    if (!overlay) return; // herdr-app check loads it without opening it
    closeOverlay(overlay);

    const all = panes();
    const here = all.find((p) => p.pane === focused()?.pane);
    const map = shared(MAP) ?? {};
    let pad = null;
    let pane = here;
    if (here?.mod === "scratchpad") {
      pad = here.pane;
      pane = all.find((p) => p.terminal && p.terminal === map[pad]);
    } else if (here?.terminal) {
      pad = Object.keys(map).find((id) => map[id] === here.terminal && all.some((p) => p.pane === id)) ?? null;
    }
    if (pad) {
      const { [pad]: _gone, ...rest } = map;
      setShared(MAP, rest);
      if (pane) run("pane.focus", { pane: pane.pane });
      run("pane.close", { pane: pad });
    }
    run("pane.split", pane ? { direction: DIRECTION, pane: pane.pane } : { direction: DIRECTION });
  }

  render() {
    return div();
  }
}
