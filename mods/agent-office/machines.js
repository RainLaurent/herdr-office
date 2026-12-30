// This computer and the ones reached over ssh (`hc machine ls`).
import { exec, home, machines } from "herdr";

export const LOCAL_NAME = "本机";
export const MACHINE_STATES = { ready: "已连接", loading: "连接中", unavailable: "离线", missing: "未添加" };

export const machineState = name => name === null ? "ready"
  : machines().find(m => m.name === name)?.layout ?? "missing";

// "~" and relative folders start at that machine's own home.
export async function resolveFolder(folder, machine) {
  if (folder.startsWith("/") || /^[A-Za-z]:[\\/]/.test(folder)) return folder;
  const rest = folder.replace(/^~\/?/, "");
  const base = machine ? await remoteHome(machine) : home();
  return rest ? `${base}/${rest}` : base;
}

async function remoteHome(machine) {
  const result = await exec("sh", ["-c", 'printf %s "$HOME"'], { on: machine });
  if (result.code !== 0 || !result.stdout) throw new Error(result.stderr.trim() || `读不到 ${machine} 的主目录`);
  return result.stdout;
}
