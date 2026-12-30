import { View, div } from "gpui-kit";
import { checking, focused, layoutOptions, nextCommand, panes, props, setAgentOrder, shared, theme, window } from "herdr";
import { bar } from "./bar.js";
import { floor } from "./floor.js";
import { rooms } from "./model.js";
import { Picker } from "./picker.js";
import { FLOOR_SHOWN, goFloor, goRoom, onFloor } from "./nav.js";

const CLOCK_MS = 30000;

export default class AgentOffice extends View {
  init(_props, cx) {
    this.part = props()?.part ?? "floor";
    this.size = null;
    this.handle = cx.focus_handle();
    if (checking()) return;
    if (this.part === "picker") { this.picker = new Picker(cx, this.handle); return; }
    if (this.part === "bar") this.listen(cx);
    else cx.timer.every(CLOCK_MS, cx => { if (window()?.visible) cx.notify(); });
  }

  close() { this.picker?.close(); }

  listen(cx) {
    cx.spawn(async () => {
      for (;;) {
        const command = await nextCommand();
        if (command !== "toggle") continue;
        if (onFloor()) goRoom(); else goFloor();
      }
    });
  }

  // A toast, a key or a script moved to another pane: show it instead of leaving it behind the floor.
  followFocus(cx) {
    const pane = focused()?.pane ?? null, before = this.pane;
    if (pane) this.pane = pane;
    if (!pane || !before || before === pane || !onFloor() || layoutOptions().follow === false) return;
    // The focused pane closing also moves the focus, but nobody asked to go anywhere.
    if (panes().some(p => p.pane === before)) cx.timer.after(0, () => goRoom());
  }

  // The floor holds the keyboard, so typing there never reaches a terminal behind it.
  holdKeyboard(cx) {
    const shown = shared(FLOOR_SHOWN) ?? 0;
    if (this.shown === shown) return;
    this.shown = shown;
    cx.timer.after(0, () => { if (onFloor()) this.handle.focus(); });
  }

  render(cx) {
    const t = theme(), live = !checking();
    if (this.picker) return this.picker.render(t);
    if (this.part === "bar") {
      if (live) {
        const { fixed, temporary } = rooms();
        setAgentOrder([...fixed, ...temporary].flatMap(r => r.desks.map(d => d.address)));
        this.followFocus(cx);
      }
      return bar(t);
    }
    if (live) this.holdKeyboard(cx);
    return div().id("office").size_full().min_h(0).track_focus(this.handle)
      .on_size_change((size, cx) => { this.size = size; cx.notify(); })
      .child(div().id("office-scroll").size_full().overflow_y_scrollbar()
        .children(this.size ? [floor(t, this.size)] : []));
  }
}
