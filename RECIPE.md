# Agent Office

把 Herdr 变成一间办公室。总览页上，一个组（space）是一个房间，一个 agent 是一个工位：显示器按状态亮不同的颜色，坐在前面的是这个 agent 的图标。扫一眼就知道谁在工作、谁已完成、谁空闲、谁在等你。点工位进入它的终端，再按一次快捷键回到总览。界面文字是中文。

![Agent Office](preview.png)

（预览图里的工位标题已打码，实际会显示标题文字。）

## What you see

颜色全部取自当前主题，不写死。尺寸是缩放前的 px。

**顶栏**，高 44，底部 1px 边框，可以拖动窗口。macOS 非全屏时左边留 78 给红绿灯，其他情况留 12。从左到右：

- `Office` 按钮，带办公楼图标，回到总览。
- 在房间里时：`›`、组名（远程组写成 `机器 / 组名`）、这个组的标签页、新标签按钮。标签高 28，最宽 220。
- 四个状态的计数，顺序是 需要你、已完成、工作中、空闲；数量为 0 时变淡。
- 设置按钮。

**总览**，四周留白 20，各部分间隔 22，可以滚动：

1. config 有误时，最上面是一个 `blocked` 色边框的框，逐条列出问题。
2. 机器栏：本机和每台远程机器各一个高 30 的标签，写着 agent 数量或连接状态，已连接的带 `+`。最后是「添加远程机器」。
3. 「固定组」和「临时组」两节，标题后面是数量，临时组标题旁有 `+`。

**房间卡片**，最窄 400，按窗口宽度自动分列，间隔 14，圆角 12，内边距 12。标题 14px 半粗体，后面是 `2 个 agent · 1 个终端`，一个都没有时写「未开工」。右边是加 agent、重命名（只有临时组有）和图钉按钮。远程组多一个机器标签。

**工位卡片**，最窄 170，间隔 10，圆角 9。从上到下：56×34 的显示器、桌面、直径 32 的 agent 图标、标题 12.5px、备注 11px（agent 报告的消息，没有就用 git 分支）、状态和持续时间、子 agent 的状态点。

**没有 agent 的房间**：高 120 的虚线框，写着 `在 <目录> 开工`，下面是「启动 claude」按钮（名字取自配置）和一个打开选择器的箭头。

**agent 选择器**：250×400 的弹窗，先列已安装的 agent，再列最多 3 个未安装的（变淡，不能点）。

**房间页**：当前标签页的真实终端，分屏之间 1px，每个分屏有高 32 的标题栏。

## How it behaves

| 状态 | 文字 | 显示器 | 卡片 |
|---|---|---|---|
| `blocked` | 需要你 | `!` | 边框和底色染上状态色 |
| `done` | 已完成 | `✓` | 边框和底色染上状态色 |
| `working` | 工作中 | 三条明暗循环的线 | 普通，状态前有转圈图标 |
| `idle` | 空闲 | `z z` | 普通，标题变淡，状态前是空心圆 |
| 还没报告状态 | 启动中 | `…` | 普通 |

**点击**

- 工位：进入房间并聚焦它的终端。组名：进入这个组。
- 子 agent 的点：预览它的终端，不离开总览。
- 「启动」：用配置启动，人留在总览，工位自己出现。
- `+` 和箭头：打开选择器。点一行或按 `1`–`9` 启动；勾选「记为这个组的默认」会写回配置。
- 图钉：在固定组和临时组之间切换，写回 layout 文件。没有命名过的 space 固定时会先命名。
- 离线或未添加的机器：打开机器设置。

**按键**

- `⌘⇧H` 或 `⌘B`：在总览和房间之间切换。
- 总览有键盘焦点时，`⌘W`、`⌘⇧W`、`⌘D`、`⌘⇧D` 不起作用，免得误关看不见的终端。

**切换焦点**：在总览时，如果通知或快捷键把焦点移到另一个分屏，会自动进入房间。这一项可以关。分屏关闭引起的焦点变化不算。

**设置项**：终端字号、工位样式（标准 / 紧凑）、显示空闲 agent、显示子 agent、显示机器栏、自动进入房间、分屏间距。

## Built from

```
root (column)
├── office-bar    block 44px   agent-office {part: "bar", config}
└── office-view   stack
    ├── office-floor  block    agent-office {part: "floor"}
    └── office-room   block    tab: "active"，标题栏用 sheet-pane
```

**`agent-office` mod**，用 `part` 区分角色：`bar` 是顶栏，`floor` 是总览，`picker` 是弹窗。

| 文件 | 内容 |
|---|---|
| `main.js` | 入口、键盘焦点、切换命令 |
| `model.js` | 把 space、分屏、终端整理成房间和工位 |
| `config.js` | 读取、校验、合并、写回配置 |
| `nav.js` | 在总览和房间之间移动，启动 agent |
| `machines.js` | 机器状态，解析远程目录 |
| `floor.js` `desk.js` `bar.js` `picker.js` | 各部分的界面 |

**用到的自带 mod**：`sheet-pane`（分屏标题栏）、`machine-add`（添加机器）、`workspace-chrome`（只用它的 `spinner.svg`）。

**用到的 `herdr` 函数**：`agents` `panes` `spaces` `terminals` `machines` `knownAgents` `layout` `layoutOptions` `focused` `window` `settings` `theme` `props` `shared` `setShared` `setAgentOrder` `nextCommand` `openOverlay` `closeOverlay` `notify` `readTextFile` `writeTextFile` `exec` `run` `home` `appHome` `checking`。

**用到的命令**：`layout.select` `space.new` `space.select` `space.rename` `tab.new` `tab.select` `pane.focus` `terminal.peek` `mod.open` `app.settings`。

**运行的程序**：选中的 agent；有环境变量时前面加 `env`；远程机器上用 `sh -c 'printf %s "$HOME"'` 读主目录。mod 自己不发网络请求。

**配置**在 `office-bar` 的 `props.config`：`defaults`、`machines`、`groups`。启动字段是 `folder` `agent` `args` `env` `task`，优先级是组 > 机器 > 默认值，只有 `env` 会合并。

**图标**：`mods/agent-office/icons/` 下的单色 SVG。agent 图标由 Herdr 提供。

## Watch out

- **总览要自己拿住键盘焦点。** 否则在总览打字会进到后面看不见的终端里。弹窗关闭后也要还给总览。
- **选择器要最后才关。** 弹窗一关，它没做完的事就取消了，所以先启动、再保存默认、最后关闭。
- **固定组靠组名加机器匹配 space。** 改了 space 的名字就对不上了，所以固定组没有重命名按钮。
- **没有命名的 space 会跟着目录改名**，固定之前要先命名。
- **尺寸回调给的是窗口 px**，算列数前要除以 `settings().zoom`。
- **弹窗的 props 只能是普通数据**，不能把整个 space 对象传进去。
- **子 agent 没有自己的分屏**，要沿着终端的 `parent` 往上找到所属工位，并防止循环。
- **选了别的 agent 就不要沿用 `args`**，那是写给原来那个 agent 的。
- **`~` 要按目标机器的主目录解析**，远程机器和本机不一样。
- 写回配置时改的是当前 layout 的文件，block 的 id 必须是 `office-bar`。
- 快捷键按 macOS 写，其他系统要自己换。

## Done when

- `herdr-app check mods/agent-office` 通过。
- 配置里的固定组没开工时也显示，点「启动」后人留在总览，工位出现。
- agent 的状态变化时，工位的颜色、文字和顶栏计数一起变。
- 点工位进入对应的终端，`⌘⇧H` 能回到总览。
- 在总览打字、按 `⌘W`，后面的终端不受影响。
- 选择器能启动另一个已安装的 agent；勾选「记为这个组的默认」后，按钮上的名字跟着变。
- 点图钉后，房间在两节之间移动，layout 文件里的 `groups` 跟着变。
- 把 `folder` 改成数字，总览顶部出现错误提示，其余照常工作。
