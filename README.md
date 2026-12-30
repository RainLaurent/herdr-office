# Agent Office

一个 [Herdr](https://herdr.dev) 桌面 app 的 layout：总览页上，一个组是一个房间，一个 agent 是一个工位，能直接看到谁在工作、谁已完成、谁空闲、谁需要你。点工位进入它的终端。

![Agent Office 总览](preview.png)

- **固定组和临时组**：固定组没开工时也会显示；临时组可以随时设为固定。
- **选择 agent**：从 Herdr 支持且已安装的 agent 里选，可以记为组的默认。
- **远程机器**：总览顶部显示本机和远程机器，可以在任意一台上开组。
- **设置**：终端字号、工位样式、是否显示空闲 agent 和子 agent、分屏间距等。

## 安装

如果已有同名的 layout 或 mod，先备份，下面的命令会覆盖它们。

```bash
git clone https://github.com/RainLaurent/herdr-office
cd herdr-office
mkdir -p ~/.config/herdr-app/layouts ~/.config/herdr-app/mods
cp layouts/agent-office.json ~/.config/herdr-app/layouts/
cp -R mods/agent-office ~/.config/herdr-app/mods/
herdr-app do layout.switch '{"name":"agent-office"}'
```

快捷键要手动合并：把 `keys.json` 里的两个小节加进 `~/.config/herdr-app/keys.json`，不要整个覆盖。`⌘⇧H` 或 `⌘B` 在总览和房间之间切换。

## 配置

启动配置在 `layouts/agent-office.json` 里 `office-bar` 的 `config`：

| 字段 | 作用 |
|---|---|
| `defaults` | 所有组的默认值 |
| `machines` | 按机器名覆盖默认值 |
| `groups` | 固定组，每组有 `name` 和 `machine`（`null` 是本机），也能覆盖下面的字段 |

可用的启动字段：

| 字段 | 例子 |
|---|---|
| `folder` | `"~/code/my-project"` |
| `agent` | `["claude"]` |
| `args` | `["--model", "opus"]` |
| `env` | `{"NAME": "value"}` |
| `task` | 启动时交给 agent 的任务，或 `null` |

优先级是组 > 机器 > 默认值，`env` 会合并。仓库里的三个固定组是示例，`folder` 都是 `~`，请改成自己的目录。

## 权限

这个 mod 会启动你选的 agent，在远程机器上运行 `sh` 读取主目录，并在固定或取消固定组、修改组的默认 agent 时改写 layout 文件。

想让 agent 从头做一份，见 [RECIPE.md](RECIPE.md)。
