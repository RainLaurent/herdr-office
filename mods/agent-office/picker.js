// The popup that picks which agent to start: the ones Herdr knows, asked of the machine they'd run on.
import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, knownAgents, openOverlay, props, setShared } from "herdr";
import { launchFor, setGroupAgent } from "./config.js";
import { face } from "./desk.js";
import { FLOOR_SHOWN, newTemporary, startAgent } from "./nav.js";

const WIDTH = 250, HEIGHT = 400, MISSING_SHOWN = 3;

// Overlay props are plain data, so the room goes along without its live parts.
const open = target => openOverlay({ mod: "agent-office", kind: "popup", width: WIDTH, height: HEIGHT, props: { part: "picker", target } });
export const pickForRoom = room => open({ name: room.name, machine: room.machine, group: room.group ?? null, space: room.space ? { id: room.space.id } : null });
export const pickForTemporary = (machine = null) => open({ temporary: true, machine });

export class Picker {
  constructor(cx, handle) {
    this.handle = handle;
    this.agents = null;
    this.error = null;
    this.remember = false;
    this.target = props().target;
    cx.timer.after(0, () => handle.focus());
    cx.spawn(async cx => {
      try { this.agents = await knownAgents({ on: this.target.machine }); }
      catch (error) { this.error = String(error?.message ?? error); }
      cx.notify();
    });
  }

  // The floor takes the keyboard back, however the popup closed.
  close() { setShared(FLOOR_SHOWN, Date.now()); }

  // Closing the popup cancels what it still has pending, so it closes last.
  async start(agent) {
    if (this.starting) return;
    this.starting = true;
    const { temporary, machine, group } = this.target, { overlay } = props();
    await (temporary ? newTemporary(machine, agent.run) : startAgent(this.target, agent.run));
    if (this.remember && group) await setGroupAgent(group, agent.run);
    closeOverlay(overlay);
  }

  row(t, agent, index, isDefault) {
    const hint = !agent.installed ? "未安装" : isDefault ? "默认" : index < 9 ? String(index + 1) : "";
    return h_flex().id(`pick-${agent.key}`).w_full().h(32).px(9).gap(9).flex_none().items_center().rounded(7).text_color(t.foreground)
      .when(!agent.installed, el => el.opacity(0.45))
      .when(agent.installed, el => el.cursor_pointer().hover(s => s.bg(t.hover)).on_click(() => this.start(agent)))
      .child(h_flex().size(18).flex_none().items_center().justify_center().children([face(t, agent)].filter(Boolean)))
      .child(div().flex_1().min_w(0).truncate().child(agent.name))
      .child(div().flex_none().text_size(11).text_color(t.dim).child(hint));
  }

  rememberRow(t) {
    return h_flex().id("pick-remember").w_full().h(32).px(9).gap(9).flex_none().items_center().rounded(7).text_color(t.muted)
      .cursor_pointer().hover(s => s.bg(t.hover)).on_click((_e, cx) => { this.remember = !this.remember; cx.notify(); })
      .child(h_flex().size(15).flex_none().items_center().justify_center().rounded(4).border(1.5).border_color(this.remember ? t.accent : t.dim)
        .children(this.remember ? [svg("mods/agent-office/icons/check.svg").size(11).text_color(t.accent)] : []))
      .child("记为这个组的默认");
  }

  render(t) {
    const { group, machine, name, temporary } = this.target, chosen = launchFor(group, machine).agent[0];
    const known = this.agents ?? [], installed = known.filter(a => a.installed);
    const rows = [...installed, ...known.filter(a => !a.installed).slice(0, MISSING_SHOWN)];
    const note = this.error ? `查不到已安装的 agent：${this.error}` : !this.agents ? "正在检查已安装的 agent…" : installed.length ? null : "没有找到已安装的 agent";
    return v_flex().id("picker").size_full().p(6).gap(1).bg(t.popover).text_size(13).track_focus(this.handle)
      .on_key_down(e => {
        const agent = /^[1-9]$/.test(e.key) ? installed[Number(e.key) - 1] : null;
        if (agent) this.start(agent);
      })
      .child(div().w_full().px(9).py(5).flex_none().truncate().text_size(11.5).text_color(t.dim)
        .child(`${temporary ? "新建临时组" : name}${machine ? ` · ${machine}` : ""}，启动哪个？`))
      .child(v_flex().id("picker-list").w_full().flex_1().min_h(0).overflow_y_scrollbar()
        .children(rows.map((a, i) => this.row(t, a, i, a.run[0] === chosen)))
        .children(note ? [div().px(9).py(6).text_size(12).text_color(this.error ? t.blocked : t.dim).child(note)] : []))
      .when(Boolean(group), el => el.child(div().w_full().h(1).my(4).flex_none().bg(t.border)).child(this.rememberRow(t)));
  }
}
