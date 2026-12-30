// Herdr's live data as office rooms: one space is one group, one agent is one desk.
import { agents, panes, spaces, terminals } from "herdr";
import { config } from "./config.js";

export const STATUSES = ["blocked", "done", "working", "idle"];

// Agents put a spinner or status glyph before their title.
const clean = s => (s ?? "").replace(/^[^\p{L}\p{N}\p{Ps}\p{Pi}~/]+/u, "").trim();

function titleOf(pane, tab) {
  if (pane.name) return pane.name;
  const title = clean(pane.title);
  const telling = title && title !== pane.terminal && title !== pane.program?.name;
  return telling ? title : tab?.named ? tab.name : pane.program?.name ?? "Agent";
}

// Sub-agents have no pane of their own: they sit with the desk that started them.
function helpersByDesk(deskAddresses) {
  const live = terminals().filter(t => t.state === "live");
  const parents = new Map(live.map(t => [t.address, t.parent]));
  const deskOf = address => {
    const seen = new Set();
    let at = parents.get(address);
    while (at && !seen.has(at)) {
      if (deskAddresses.has(at)) return at;
      seen.add(at);
      at = parents.get(at);
    }
    return null;
  };
  return live.filter(t => t.status && !deskAddresses.has(t.address)).reduce((map, t) => {
    const desk = deskOf(t.address);
    return desk ? new Map([...map, [desk, [...(map.get(desk) ?? []), t]]]) : map;
  }, new Map());
}

export function rooms() {
  const reported = new Map(agents().map(a => [a.address, a]));
  const reports = new Map(terminals().map(t => [t.address, t.report]));
  const all = panes().filter(p => p.terminal);
  const isDesk = p => reported.has(p.terminal) || p.program?.agent;
  const helpers = helpersByDesk(new Set(all.filter(isDesk).map(p => p.terminal)));

  const list = spaces().map(space => {
    const tabs = new Map(space.tabs.map(t => [t.id, t]));
    const mine = all.filter(p => tabs.has(p.tab));
    const desks = mine.filter(isDesk).map(p => {
      const title = titleOf(p, tabs.get(p.tab)), agent = reported.get(p.terminal);
      const message = clean(reports.get(p.terminal)?.msg);
      return {
        address: p.terminal, tab: p.tab, title, program: p.program,
        note: message && message !== title ? message : p.branch ?? "",
        // null: the agent is running but hasn't reported a status yet.
        status: agent?.status ?? null, since: agent?.since ?? null,
        focused: p.focused, helpers: helpers.get(p.terminal) ?? [],
      };
    });
    return { id: space.id, name: space.name, machine: space.machine ?? null, space, desks, shells: mine.filter(p => !isDesk(p)) };
  });

  const fixed = config().groups.map(group => {
    const room = list.find(r => r.name === group.name && r.machine === group.machine);
    const empty = { id: `empty-${group.machine ?? ""}/${group.name}`, name: group.name, machine: group.machine, space: null, desks: [], shells: [] };
    return { ...(room ?? empty), group };
  });
  const taken = new Set(fixed.map(r => r.id));
  return { fixed, temporary: list.filter(r => !taken.has(r.id)) };
}

export const countStatuses = desks => Object.fromEntries(
  STATUSES.map(status => [status, desks.filter(d => d.status === status).length]));

export function age(since) {
  if (!since) return "";
  const minutes = Math.floor((Date.now() - since) / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} 小时` : `${Math.floor(hours / 24)} 天`;
}
