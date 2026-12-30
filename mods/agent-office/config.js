// The office's configuration lives in the layout file: `config` in the props of the block "office-bar"
// (layouts/agent-office.json). Pinning a group writes it there too, so there is one place to look.
import { appHome, layout, notify, readTextFile, shared, writeTextFile } from "herdr";

const BLOCK = "office-bar";
const FALLBACK = { folder: "~", agent: ["claude"], args: [], env: {}, task: null };

export const findNode = (node, id) => node?.id === id ? node
  : (node?.children ?? []).reduce((hit, child) => hit ?? findNode(child, id), null);

const isObject = v => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const isText = v => typeof v === "string" && v.trim() !== "";
const CHECKS = {
  folder: [isText, "要是非空文字"],
  agent: [v => Array.isArray(v) && v.length > 0 && v.every(isText), '要写成数组，如 ["claude"]'],
  args: [v => Array.isArray(v) && v.every(isText), '要写成数组，每个参数一项，如 ["--model", "opus"]'],
  env: [v => isObject(v) && Object.entries(v).every(([name, value]) => /^[A-Za-z_]\w*$/.test(name) && typeof value === "string"),
    '要写成 {"名字": "文字"}'],
  task: [v => v === null || isText(v), "要是文字或 null"],
};

// The valid launch fields of `raw`; what's wrong goes to `problems` and falls back.
function launch(raw, where, problems) {
  return Object.fromEntries(Object.entries(CHECKS).flatMap(([key, [valid, rule]]) => {
    if (raw?.[key] === undefined) return [];
    if (valid(raw[key])) return [[key, raw[key]]];
    problems.push(`${where}.${key} ${rule}`);
    return [];
  }));
}

function parse(raw) {
  const problems = [], source = isObject(raw) ? raw : {};
  if (!isObject(raw)) problems.push("config 要是一个对象");
  const defaults = { ...FALLBACK, ...launch(source.defaults, "defaults", problems) };
  const machines = Object.fromEntries(Object.entries(isObject(source.machines) ? source.machines : {})
    .map(([name, value]) => [name, launch(value, `machines.${name}`, problems)]));
  if (source.groups !== undefined && !Array.isArray(source.groups)) problems.push("groups 要是数组");
  const seen = new Set();
  const groups = (Array.isArray(source.groups) ? source.groups : []).flatMap((group, i) => {
    const where = `groups[${i}]`, machine = group?.machine ?? null, key = JSON.stringify([group?.name, machine]);
    if (!isText(group?.name)) { problems.push(`${where}.name 不能为空`); return []; }
    if (machine !== null && !isText(machine)) { problems.push(`${where}.machine 要是机器名或 null`); return []; }
    if (seen.has(key)) { problems.push(`${where} 和前面的组重复`); return []; }
    seen.add(key);
    return [{ name: group.name, machine, ...launch(group, where, problems) }];
  });
  return { defaults, machines, groups, problems };
}

export const config = () => parse(findNode(layout(), BLOCK)?.content?.props?.config);

// Most specific wins: the group, then its machine, then the defaults. Only env adds up across them.
export function launchFor(group, machine) {
  const { defaults, machines } = config();
  const layers = [defaults, machines[machine] ?? {}, group ?? {}];
  return { ...Object.assign({}, ...layers), env: Object.assign({}, ...layers.map(layer => layer.env)) };
}

// Picking another agent keeps the folder, env and task, but not the arguments: those were written for the configured one.
export function planFor(group, machine, picked) {
  const plan = launchFor(group, machine);
  return !picked || picked[0] === plan.agent[0] ? plan : { ...plan, agent: picked, args: [] };
}

// What a launch runs: env first, so it reaches the agent on any machine, then the program and its arguments.
export function commandOf({ agent, args, env }) {
  const pairs = Object.entries(env).map(([name, value]) => `${name}=${value}`);
  return [...(pairs.length ? ["env", ...pairs] : []), ...agent, ...args];
}

const edit = (node, id, change) => node.id === id ? change(node)
  : node.children ? { ...node, children: node.children.map(child => edit(child, id, change)) } : node;

async function changeGroups(change) {
  const file = `${appHome()}/layouts/${shared("layout")}.json`;
  try {
    const before = await readTextFile(file);
    if (before === null) throw new Error(`找不到 ${file}`);
    const after = edit(JSON.parse(before), BLOCK, node => {
      const props = node.content.props, groups = props.config?.groups ?? [];
      return { ...node, content: { ...node.content, props: { ...props, config: { ...props.config, groups: change(groups) } } } };
    });
    await writeTextFile(file, `${JSON.stringify(after, null, 2)}\n`, before);
  } catch (error) {
    notify({ title: "没能保存固定组", body: String(error?.message ?? error), level: "error" });
  }
}

const same = (a, b) => a.name === b.name && (a.machine ?? null) === (b.machine ?? null);
export const pinGroup = group => changeGroups(groups => [...groups.filter(g => !same(g, group)), group]);
export function setGroupAgent(group, agent) {
  if (launchFor(group, group.machine).agent[0] === agent[0]) return Promise.resolve();
  return changeGroups(groups => groups.map(g => same(g, group) ? { ...g, agent, args: [] } : g));
}
export const unpinGroup = group => changeGroups(groups => groups.filter(g => !same(g, group)));
