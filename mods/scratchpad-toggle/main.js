// Cmd+Shift+S: the focused pane's scratchpad. Opens it below the pane, five
// lines tall, and focuses it; focuses it if it's already open; closes it if
// it's the pane you're in. Opened as a 1px popup because a key can only open
// a mod by name; it acts in init and closes itself.

import { View, div } from "gpui-kit";
import { run, props, closeOverlay, focused, panes, shared, setShared } from "herdr";

const MAP = "scratchpad-panes";
const FIT = "scratchpad-fit";

export default class ScratchpadToggle extends View {
  init(_props, cx) {
    const overlay = props()?.overlay;
    if (!overlay) return; // herdr-app check loads it without opening it

    const f = focused();
    const before = panes();
    const live = new Set(before.map((p) => p.pane));
    // Forget pads that are gone.
    const map = Object.fromEntries(Object.entries(shared(MAP) ?? {}).filter(([id]) => live.has(id)));
    const here = before.find((p) => p.pane === f?.pane);
    if (!here) { closeOverlay(overlay); return setShared(MAP, map); }

    // In a pad: close it (its close() saves) and go back to its pane.
    if (here.mod === "scratchpad") {
      const terminal = map[here.pane];
      delete map[here.pane];
      setShared(MAP, map);
      closeOverlay(overlay);
      if (terminal && before.some((p) => p.terminal === terminal)) run("pane.focus", { terminal });
      run("pane.close", { pane: here.pane });
      return;
    }
    if (!here.terminal) { closeOverlay(overlay); return setShared(MAP, map); }

    // A pad for this terminal already open: focus it.
    const open = Object.keys(map).find((id) => map[id] === here.terminal);
    if (open) {
      setShared(MAP, map);
      closeOverlay(overlay);
      run("pane.focus", { pane: open });
      run("scratchpad.grab");
      return;
    }

    // Otherwise open one below this pane. The new pane shows up in panes() a
    // moment later, so wait for it (up to ~1s) before sizing it; the popup
    // stays open until then because closing it would cancel the wait.
    setShared(MAP, map);
    run("pane.split", { direction: "down", pane: here.pane, mod: "scratchpad", props: { terminal: here.terminal } });
    let tries = 0;
    const settle = (cx) => {
      const added = panes().find((p) => !live.has(p.pane) && p.mod === "scratchpad");
      if (!added && ++tries < 20) return cx.timer.after(50, settle);
      closeOverlay(overlay);
      if (added) {
        setShared(MAP, { ...(shared(MAP) ?? {}), [added.pane]: here.terminal });
        // The pad sizes itself to five lines once it has drawn (see FIT there).
        setShared(FIT, [...(shared(FIT) ?? []), added.pane]);
        run("pane.focus", { pane: added.pane });
        run("scratchpad.grab");
      }
    };
    cx.timer.after(50, settle);
  }

  render() {
    return div();
  }
}
