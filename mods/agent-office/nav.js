// Moving between the office floor (overview) and a room (the shown space's terminals), and starting work.
import { layout, notify, run, setShared, spaces } from "herdr";
import { commandOf, findNode, planFor } from "./config.js";
import { resolveFolder } from "./machines.js";

const STACK = "office-view", FLOOR = "office-floor", ROOM = "office-room";
export const FLOOR_SHOWN = "agent-office.floorShown";

export const onFloor = () => findNode(layout(), STACK)?.active !== ROOM;

export function goFloor() {
  run("layout.select", { stack: STACK, child: FLOOR });
  setShared(FLOOR_SHOWN, Date.now());
}
export const goRoom = () => run("layout.select", { stack: STACK, child: ROOM });
export function openAgent(address) {
  goRoom();
  run("pane.focus", { terminal: address });
}
export function openSpace(id) {
  goRoom();
  run("space.select", { id });
}

// New work starts in the background: the person stays on the floor and sees the desk fill.
async function start({ name, machine, group, space }, picked) {
  const plan = planFor(group, machine, picked), { folder, task } = plan;
  const work = { argv: commandOf(plan), focus: false, ...(task ? { task } : {}) };
  try {
    // A temporary group goes on where it is; a fixed one always starts in its own folder.
    const place = space && !group ? {} : { folder: await resolveFolder(folder, machine) };
    if (space) run("tab.new", { space: space.id, ...work, ...place });
    else run("space.new", { name, machine: machine ?? "", ...work, ...place });
  } catch (error) {
    notify({ title: `${name} 没能启动`, body: String(error?.message ?? error), level: "error" });
  }
}
// `picked`: an agent's command from the picker, instead of the configured one.
export const startAgent = (room, picked) => start(room, picked);
export function newTemporary(machine = null, picked = undefined) {
  const names = new Set(spaces().map(s => s.name));
  const number = Array.from({ length: names.size + 1 }, (_, i) => i + 1).find(n => !names.has(`临时组 ${n}`));
  return start({ name: `临时组 ${number}`, machine, group: null, space: null }, picked);
}
