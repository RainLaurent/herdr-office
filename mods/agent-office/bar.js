// The top bar: where you are, the shown room's tabs, and how everyone is doing.
import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { run, spaces, window } from "herdr";
import { LABELS, statusColor, statusMark } from "./desk.js";
import { countStatuses, rooms, STATUSES } from "./model.js";
import { goFloor, onFloor } from "./nav.js";

const LIGHTS = 78;
const hold = el => el.on_mouse_down("left", (_e, cx) => cx.stop_propagation());

function tabs(t, space, desks) {
  const label = tab => tab.named ? tab.name : desks.find(d => d.tab === tab.id)?.title ?? tab.name;
  return h_flex().id("office-tabs").flex_1().min_w(0).gap(4).items_center().overflow_x_scroll()
    .children(space.tabs.map(tab => hold(h_flex().id(`office-tab-${tab.id}`)).h(28).px(10).gap(7).flex_none().max_w(220).items_center().rounded(7)
      .text_size(12.5).text_color(tab.active ? t.foreground : t.muted).bg(tab.active ? t.selected : t.chrome)
      .hover(s => s.bg(t.hover)).cursor_pointer().on_click(() => run("tab.select", { id: tab.id }))
      .when(Boolean(tab.status), el => el.child(statusMark(t, tab.status, 7)))
      .child(div().min_w(0).truncate().child(label(tab)))))
    .child(hold(h_flex().id("office-tab-new")).size(26).flex_none().items_center().justify_center().rounded(7).text_color(t.dim)
      .hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer().tooltip("新标签").on_click(() => run("tab.new", { space: space.id }))
      .child(svg("mods/agent-office/icons/plus.svg").size(14)));
}

function counts(t, desks) {
  const by = countStatuses(desks);
  return h_flex().flex_none().gap(14).items_center().text_size(12).children(STATUSES.map(status =>
    h_flex().gap(6).items_center().opacity(by[status] ? 1 : 0.45).text_color(status === "idle" ? t.muted : statusColor(t, status))
      .child(div().size(7).rounded_full().bg(statusColor(t, status))).child(`${LABELS[status]} ${by[status]}`)));
}

export function bar(t) {
  const { fixed, temporary } = rooms();
  const desks = [...fixed, ...temporary].flatMap(r => r.desks);
  const floorShown = onFloor(), space = spaces().find(s => s.active);
  const w = window(), left = w?.platform === "macos" && !w.fullscreen ? LIGHTS : 12;
  return h_flex().size_full().pl(left).pr(16).gap(10).items_center().border_b(1).border_color(t.border)
    .child(hold(h_flex().id("office-home")).h(28).px(9).gap(7).flex_none().items_center().rounded(7)
      .text_size(13).font_semibold().text_color(floorShown ? t.foreground : t.muted)
      .hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer().tooltip("总览 (⌘⇧H)").on_click(goFloor)
      .child(svg("mods/agent-office/icons/office.svg").size(15)).child("Office"))
    .when(!floorShown && Boolean(space), el => el
      .child(div().flex_none().text_color(t.dim).child("›"))
      .child(div().flex_none().max_w(240).truncate().text_size(13).font_medium().text_color(t.foreground)
        .child(space.machine ? `${space.machine} / ${space.name}` : space.name))
      .child(tabs(t, space, desks)))
    .when(floorShown || !space, el => el.child(div().flex_1()))
    .child(counts(t, desks))
    .child(hold(h_flex().id("office-settings")).size(26).flex_none().items_center().justify_center().rounded(7).text_color(t.dim)
      .hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer().tooltip("设置").on_click(() => run("app.settings", { section: "look" }))
      .child(svg("mods/agent-office/icons/settings.svg").size(15)));
}
