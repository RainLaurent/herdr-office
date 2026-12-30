// The overview: machines, then fixed groups (shown even when empty), then temporary ones.
import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { layoutOptions, machines, run, settings } from "herdr";
import { commandOf, config, launchFor, pinGroup, unpinGroup } from "./config.js";
import { deskCard } from "./desk.js";
import { LOCAL_NAME, MACHINE_STATES, machineState } from "./machines.js";
import { rooms } from "./model.js";
import { openSpace, startAgent } from "./nav.js";
import { pickForRoom, pickForTemporary } from "./picker.js";

const PAD = 20, GAP = 14, ROOM_MIN = 400, ROOM_PAD = 12, DESK_GAP = 10, DESK_MIN = 170;

const columns = (width, min, gap) => Math.max(1, Math.floor((width + gap) / (min + gap)));
const share = (width, count, gap) => Math.floor((width - gap * (count - 1)) / count);
const glyph = (name, size) => svg(`mods/agent-office/icons/${name}.svg`).size(size).flex_none();

function iconButton(t, id, icon, label, action, color = t.dim) {
  return h_flex().id(id).size(24).flex_none().items_center().justify_center().rounded(6).text_color(color)
    .hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer().tooltip(label)
    .on_click((_e, cx) => { cx.stop_propagation(); action(); })
    .child(glyph(icon, 14));
}

function togglePin(room) {
  if (room.group) { unpinGroup(room.group); return; }
  // An unnamed space is called after its folder and would drift away from the pinned name.
  if (!room.space.named) run("space.rename", { id: room.space.id, name: room.name });
  pinGroup({ name: room.name, machine: room.machine, ...(room.space.folder ? { folder: room.space.folder } : {}) });
}

const stateColor = (t, state) => state === "ready" ? t.muted : state === "loading" ? t.working : t.blocked;

function machineTag(t, room) {
  const state = machineState(room.machine), color = stateColor(t, state);
  return h_flex().h(20).px(7).gap(5).flex_none().items_center().rounded(6).bg(t.hover).text_size(11).text_color(color)
    .child(glyph("server", 11)).child(state === "ready" ? room.machine : `${room.machine} · ${MACHINE_STATES[state]}`);
}

function roomHead(t, room) {
  const { space, desks, shells } = room, live = machineState(room.machine) === "ready";
  const facts = [desks.length && `${desks.length} 个 agent`, shells.length && `${shells.length} 个终端`].filter(Boolean).join(" · ");
  return h_flex().w_full().h(26).gap(8).items_center()
    .child(div().id(`room-name-${room.id}`).min_w(0).truncate().text_size(14).font_semibold().text_color(t.foreground)
      .when(Boolean(space), el => el.cursor_pointer().hover(s => s.text_color(t.accent)).tooltip("进入这个组").on_click(() => openSpace(space.id)))
      .child(room.name))
    .when(room.machine !== null, el => el.child(machineTag(t, room)))
    .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.dim).child(facts || "未开工"))
    .when(Boolean(space) && live, el => el
      .child(iconButton(t, `room-add-${room.id}`, "plus", "加一个 agent", () => pickForRoom(room)))
      // A fixed group is matched by its name, so only temporary ones are renamed here.
      .when(!room.group, e => e.child(iconButton(t, `room-rename-${room.id}`, "pencil", "重命名", () => run("space.rename", { id: space.id })))))
    .when(Boolean(space), el => el.child(iconButton(t, `room-pin-${room.id}`, "pin", room.group ? "改为临时组" : "设为固定组",
      () => togglePin(room), room.group ? t.accent : t.dim)));
}

function emptyRoom(t, room) {
  const state = machineState(room.machine), ready = state === "ready", plan = launchFor(room.group, room.machine);
  const label = !ready ? `${room.machine} ${MACHINE_STATES[state]}` : room.space ? "这里还没有 agent" : `在 ${plan.folder} 开工`;
  const [text, action] = ready ? [`启动 ${plan.agent[0]}`, () => startAgent(room)]
    : state === "missing" ? ["添加机器", addMachine] : ["查看机器", showMachines];
  return v_flex().w_full().h(120).gap(10).items_center().justify_center().rounded(9).border(1).border_dashed().border_color(t.border)
    .child(div().max_w_full().px(10).truncate().text_size(12).text_color(t.dim).child(label))
    .child(h_flex().gap(4).items_center().child(h_flex().id(`start-${room.id}`).h(28).px(12).items_center().rounded(7).bg(t.solid).text_color(t.solid_foreground)
      .text_size(12).font_medium().cursor_pointer().hover(s => s.opacity(0.85))
      .tooltip(ready ? commandOf(plan).join(" ") : text).on_click(action).child(text))
      .when(ready, el => el.child(h_flex().id(`pick-${room.id}`).size(28).items_center().justify_center().rounded(7).border(1).border_color(t.border).text_color(t.muted)
        .cursor_pointer().hover(s => s.bg(t.hover).text_color(t.foreground)).tooltip("选择 agent").on_click(() => pickForRoom(room)).child(glyph("chevron", 14)))));
}

function roomCard(t, room, width, look) {
  const inner = width - ROOM_PAD * 2 - 2;
  const deskWidth = share(inner, columns(inner, DESK_MIN, DESK_GAP), DESK_GAP);
  const desks = look.idle ? room.desks : room.desks.filter(d => d.status !== "idle"), hidden = room.desks.length - desks.length;
  return v_flex().w(width).p(ROOM_PAD).gap(10).rounded(12).bg(t.surface).border(1).border_color(t.border)
    .child(roomHead(t, room))
    .when(desks.length > 0, el => el.child(h_flex().w_full().items_start().flex_wrap().gap(DESK_GAP)
      .children(desks.map(d => deskCard(t, d, deskWidth, look)))))
    .when(room.desks.length === 0, el => el.child(emptyRoom(t, room)))
    .when(hidden > 0, el => el.child(div().text_size(11.5).text_color(t.dim).child(`${hidden} 个空闲 agent 已隐藏`)));
}

function section(t, title, list, width, look, action) {
  const roomWidth = share(width, columns(width, ROOM_MIN, GAP), GAP);
  return v_flex().w_full().gap(10)
    .child(h_flex().h(26).gap(8).items_center().text_size(12.5).font_medium().text_color(t.muted)
      .child(title).child(div().text_color(t.dim).child(String(list.length))).children([action].filter(Boolean)))
    .child(h_flex().w_full().items_start().flex_wrap().gap(GAP).children(list.map(r => roomCard(t, r, roomWidth, look))));
}

const addMachine = () => run("mod.open", { name: "machine-add" });
const showMachines = () => run("app.settings", { section: "machines" });

function machineChip(t, name, list) {
  const state = machineState(name), id = name ?? "local", ready = state === "ready";
  const count = list.filter(r => r.machine === name).reduce((sum, r) => sum + r.desks.length, 0);
  return h_flex().id(`machine-${id}`).h(30).pl(10).pr(ready ? 3 : 10).gap(7).items_center().rounded(8).border(1).border_color(t.border).bg(t.surface)
    .text_size(12).text_color(t.foreground)
    .when(!ready, el => el.cursor_pointer().hover(s => s.border_color(t.accent)).tooltip("查看机器").on_click(showMachines))
    .child(glyph(name ? "server" : "monitor", 13).text_color(stateColor(t, state)))
    .child(name ?? LOCAL_NAME)
    .child(div().text_color(ready ? t.dim : stateColor(t, state)).child(ready ? `${count} 个 agent` : MACHINE_STATES[state]))
    .when(ready, el => el.child(iconButton(t, `machine-new-${id}`, "plus", `在${name ?? LOCAL_NAME}新建临时组`, () => pickForTemporary(name))));
}

function machineRow(t, list) {
  const names = machines().map(m => m.name).filter(Boolean);
  return h_flex().w_full().gap(8).items_center().flex_wrap()
    .children([null, ...names].map(name => machineChip(t, name, list)))
    .child(h_flex().id("machine-add").h(30).px(10).gap(6).items_center().rounded(8).text_size(12).text_color(t.muted)
      .hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer().on_click(addMachine)
      .child(glyph("plus", 13)).child("添加远程机器"));
}

const problemBox = (t, problems) => v_flex().w_full().p(12).gap(4).rounded(9).border(1).border_color(t.blocked).text_size(12).text_color(t.foreground)
  .child(div().font_medium().text_color(t.blocked).child("layout 里的 config 有误，出错的项用了默认值"))
  .children(problems.map(p => div().child(p)));

export function floor(t, size) {
  const { fixed, temporary } = rooms(), options = layoutOptions(), { problems } = config();
  const look = { compact: options.desks === "compact", idle: options.idle !== false, helpers: options.helpers !== false };
  // Sizes arrive in window px; the px written here follow the zoom.
  const width = size.width / (settings().zoom ?? 1) - PAD * 2;
  const add = iconButton(t, "new-temporary", "plus", "新建临时组", () => pickForTemporary());
  return v_flex().w_full().p(PAD).gap(22)
    .when(problems.length > 0, el => el.child(problemBox(t, problems)))
    .when(options.machines !== false, el => el.child(machineRow(t, [...fixed, ...temporary])))
    .child(section(t, "固定组", fixed, width, look))
    .child(section(t, "临时组", temporary, width, look, add));
}
