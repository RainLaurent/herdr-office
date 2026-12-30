// One agent at a desk: a monitor lit by its status, the program's icon as the person in front of it.
import { div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { run } from "herdr";
import { age } from "./model.js";
import { openAgent } from "./nav.js";

export const LABELS = { blocked: "需要你", done: "已完成", working: "工作中", idle: "空闲" };
const GLYPHS = { blocked: "!", done: "✓", working: "", idle: "z z" };
export const statusColor = (t, status) => t[status] ?? t.dim;

export function statusMark(t, status, size = 8) {
  const color = statusColor(t, status);
  if (status === "working") return svg("mods/workspace-chrome/spinner.svg").size(size + 3).flex_none().text_color(color).spin(900);
  const dot = div().size(size).flex_none().rounded_full();
  return status === "idle" || !status ? dot.border(1.5).border_color(color) : dot.bg(color);
}

export const face = (t, program) => !program?.icon ? null
  : program.tint ? svg(program.icon).size(17).text_color(t.foreground) : image(program.icon).size(17);

function screen(t, status) {
  const color = statusColor(t, status);
  const typing = [22, 30, 16].map((width, i) =>
    div().h(3).w(width).rounded(2).bg(color).loop("opacity", { from: 0.25, to: 1, period: 1000 + i * 300 }));
  return v_flex().w(56).h(34).p(6).gap(4).rounded(5).border(1.5).border_color(color).bg(color + "1f")
    .when(status === "working", el => el.children(typing))
    .when(status !== "working", el => el.items_center().justify_center()
      .child(div().text_size(status === "idle" ? 11 : 15).font_semibold().text_color(color).child(GLYPHS[status] ?? "…")));
}

function art(t, desk) {
  return div().relative().h(74).w_full().flex_none()
    .child(v_flex().size_full().items_center()
      .child(screen(t, desk.status))
      .child(div().w(8).h(6).bg(t.input))
      .child(div().w(112).h(5).rounded(2).bg(t.input)))
    .child(h_flex().absolute().left(0).right(0).bottom(0).justify_center()
      .child(h_flex().size(32).items_center().justify_center().rounded_full()
        .bg(t.surface).border(1.5).border_color(desk.status === "idle" ? t.border : statusColor(t, desk.status))
        .children([face(t, desk.program)].filter(Boolean))));
}

function helperRow(t, desk) {
  return h_flex().w_full().gap(4).items_center().justify_center().flex_wrap()
    .child(div().text_size(11).text_color(t.dim).child("子 agent"))
    .children(desk.helpers.map(h => h_flex().id(`helper-${h.address}`).size(18).items_center().justify_center().rounded(5)
      .hover(s => s.bg(t.selected)).cursor_pointer().tooltip(`${h.name || h.address} · ${LABELS[h.status] ?? h.status}`)
      .on_click((_e, cx) => { cx.stop_propagation(); run("terminal.peek", { terminal: h.address }); })
      .child(statusMark(t, h.status, 7))));
}

export function deskCard(t, desk, width, { compact, helpers }) {
  const color = statusColor(t, desk.status), urgent = desk.status === "blocked" || desk.status === "done";
  const time = age(desk.since);
  return v_flex().id(`desk-${desk.address}`).w(width).p(10).gap(5).items_center().rounded(9)
    .border(1).border_color(urgent ? color + "80" : t.border).bg(urgent ? color + "14" : t.background)
    .hover(s => s.border_color(t.accent)).cursor_pointer().tooltip(`打开 ${desk.title}`)
    .on_click(() => openAgent(desk.address))
    .when(!compact, el => el.child(art(t, desk)))
    .child(div().w_full().truncate().text_center().text_size(12.5).font_medium()
      .text_color(desk.status === "idle" ? t.muted : t.foreground).child(desk.title))
    .when(Boolean(desk.note), el => el.child(div().w_full().truncate().text_center().text_size(11).text_color(t.dim).child(desk.note)))
    .child(h_flex().gap(6).items_center().text_size(11.5).text_color(color)
      .child(statusMark(t, desk.status))
      .child(`${LABELS[desk.status] ?? "启动中"}${time ? ` · ${time}` : ""}`))
    .when(helpers && desk.helpers.length > 0, el => el.child(helperRow(t, desk)));
}
