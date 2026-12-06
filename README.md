# 墨斗面板 · DeepSeek Harness 插件

在 DeepSeek Harness 的右侧栏里读墨斗（MoDou）上的小说：按选中范围写批注、让 Agent 陪你读、和书里的角色对话。人和 Agent 的批注写进墨斗的同一张表，刷新后互相可见。

> English summary: a DSH sidebar panel that reads MoDou novels and shares paragraph-level annotations with the agent. See [README.en.md](README.en.md).

## 能力

- **毛玻璃界面**：跟随墨斗官网的玻璃拟态风格（半透明面板 + 背景模糊 + 品牌渐变），并按宿主的深浅色主题自动切换。
- **三层界面**：书架（响应式卡片网格）→ 小说详情（封面 hero + 基础信息 + 章节列表）→ 阅读（纸面正文 + 批注 + 底部聊天框）。
- **按选中范围批注**：在正文里选中任意一句或半句，松手即可写批注。锚点是「段落序号 + 段内起止偏移 + 选中原文」，正文被改后会提示「锚点可能失效」，不会静默错位。
- **打开章节自动陪读**：打开一章时自动请 Agent 读一遍，给三句话判断（最抓人 / 最该修 / 下一章风险），并把「读后总评」写回批注。表头可关闭。
- **批注一键问 AI**：每条批注都有「问 AI」，把原文、批注、章节信息拼成指令送进会话。
- **角色高亮与设定**：从墨斗读取角色设定，正文里的角色名高亮显示，悬停展开性格、关系、定位、成长轨迹。
- **和角色对话**：设定卡里直接提问，Agent 以该角色的口吻回答。
- **底部聊天框**：阅读时不用切窗口，直接在面板底部和 Agent 说话（Enter 发送，Shift+Enter 换行）；面板保留本地发送记录，AI 的回复在中间对话里。
- **只读 / 读写两档密钥**：只读密钥能看能聊，写不了批注。

## 环境要求

- DeepSeek Harness 0.2.x（Web 或桌面客户端均可）
- 一个墨斗账号，以及一把在「个人中心 → Agent 接入」生成的密钥

## 安装

### 方式一：插件面板（推荐）

1. 打开 DSH 的「插件」页；
2. 选择「添加插件 / 从本地安装」，选中本目录（含 `package.json` 的那一层）；
3. 启用后刷新页面。

### 方式二：命令行 / Agent

对 DSH 说：

> 把 `F:\path\to\dsh-modou-plugin` 这个插件包装上

它会调用 `plugin_manager install_bundle` 完成安装。

> **插件装在哪个 profile，就只出现在哪个 profile。** 网页端（`web`）和桌面客户端（`desktop`）是两个 profile，各装一次才行——这是「换了客户端插件不见了」最常见的原因。

## 第一次配置

1. 墨斗网页 →「个人中心 → Agent 接入」→ 新建一把**读写**密钥，复制 `md_...`。
2. 打开 DSH 左侧栏底部的「墨斗」按钮（在设置一带），右栏出现面板。
3. 填入：
   - 地址：`http://127.0.0.1:3000/api/mcp`（线上换成你的域名，例如 `https://你的域名/api/mcp`）
   - 密钥：刚才那串
4. 保存后能看到作品列表 → 点作品 → 点章节。

配置存在浏览器 localStorage（`modou-panel:config:v1`），换浏览器要重填。

## 让 Agent 也能写批注（可选）

面板单独就能用；要让 Agent 读完后把结论写回批注，需要给它接上墨斗的 MCP 服务：

1. 打开本目录的 `cordis.patch.yml`；
2. 取消文件末尾 `modou-mcp` 那几行的注释；
3. 把 `PASTE_YOUR_KEY_HERE` 换成你的密钥，按需改 `url`；
4. 重启 DSH。

之后 Agent 会多出 `mcp__modou__get_chapter_paragraphs`、`mcp__modou__list_comments`、`mcp__modou__add_comment`、`mcp__modou__resolve_comment`、`mcp__modou__get_novel_characters` 等工具。

## 工作原理

- 面板本身是一个 **MCP 客户端**，直接调墨斗的 `/api/mcp`，和 Claude Code、Codex 走同一条通道。
- 批注、章节、角色设定都存在墨斗；插件不持久化业务数据。
- 「陪读」「问 AI」「和角色对话」都是把一段指令送进当前会话，由会话里的 Agent 去读、去想、去调用工具。插件只负责呈现。

## 目录结构

```
dsh-modou-plugin/
  package.json          # DSH bundle 清单（client 入口、patch、图标、语言）
  cordis.patch.yml      # 插入面板行；可选插入 modou-mcp 行
  index.js              # Host 侧：本版为空（能力都在浏览器端）
  client.js             # 面板 UI 与全部交互（React，无构建步骤）
  locale/zh.json        # 插件名与描述（中文）
  locale/en.json        # 插件名与描述（英文）
  icon.svg              # 插件图标
  docs/DETAIL.md        # 插件详情页文档
```

## 常见问题

**换了客户端，插件没了？**
插件按 profile 安装。网页端和桌面端各装一次。

**左侧栏没有「墨斗」按钮？**
确认插件已启用，并刷新页面；按钮在左栏底部、设置按钮附近。

**点开面板一片空白 / 报错？**
先检查地址是否以 `/api/mcp` 结尾、密钥是否有效；只读密钥可以浏览但不能写批注。

**自动陪读没反应？**
它依赖当前有一个会话。没有会话时不会发出指令；配置了 MCP 之后 Agent 才会把总评写回批注，否则回复只出现在中间对话里。

**角色名没高亮？**
只认精确姓名（长度 ≥ 2），别名、代称（「他」「师父」）不识别。

## 已知限制

- 面板在右侧栏，宿主的会话固定在中间：做不到「左操作右聊天」，只能左右镜像，可把右栏拖宽或全屏。
- 批注 v1 只对作品主人可见。
- 角色对话走的是主会话的角色扮演指令，不是独立的角色会话通道。
- 自动陪读会消耗 token，可在表头关闭。

## 开发

无构建步骤：`client.js` 是原生 ESM，由 DSH 的模块加载器直接加载。

```bash
# 改完 client.js 后重启 DSH（链接式安装下刷新页面可能仍读旧模块）
```

发布到 npm 前需要把 `package.json` 的 `name` 换成你自己的 scope，并同步修改 `client.js` 里 `window.__ModuleLoader__.load({ id: ... })` 的 id（两者必须一致）。

## 许可

[MIT](LICENSE)
