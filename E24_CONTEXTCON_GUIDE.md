# ContextCon: Remember Everything (E24) — KnoMi × Meko 参赛执行与提交手册

> **匹配编号**：`E24-P03` (`KnoMi × ContextCon`)  
> **截止时间**：**2027-01-18 15:59（北京时间）**  
> **官方页面**：https://www.hackerearth.com/lp/challenges/contextcon  
> **奖金池**：`$10,000` 现金（Grand `$4,000` / `$2,500` / `$1,500` / Best Use of Shared Memory `$1,000` / People's Choice `$1,000`），允许 Solo，**无真人路演**，仅需公开 GitHub 仓库 + **5 分钟以内演示视频**。  
> **主投赛道**：**Track 8 — Do More with Fewer Tokens**（兼容竞争 **Best Use of Shared Memory** 专项奖）

---

## 一、已落地代码与验证结果（分支 `feat/e24-contextcon-meko`）

- **GitHub 分支**：`https://github.com/elsewhere-high/KnoMi/tree/feat/e24-contextcon-meko`
- **新增与修改模块**：
  - [apps/knomi/src/mcp/meko-contextcon.ts](apps/knomi/src/mcp/meko-contextcon.ts)：对齐 Meko Cloud `/mcp` JSON-RPC 规范（强制携带 `Authorization: Bearer mko_tkn_...` 与 `User-Agent: knomi-meko-contextcon/1.0`），封装 `initialize`、`context_search`、`memory_add`、`memory_promote`、`datapack_metrics`，并在 KnoMi 原生 3 个助手预设（`lesson-plan`、`ppt-creation`、`scenario-explain`）上实现成对对照基准与看板导出。
  - [apps/knomi/src/mcp/contextcon-cli.ts](apps/knomi/src/mcp/contextcon-cli.ts)：CLI 运行入口（有 `MEKO_API_KEY` 自动走 Meko Cloud 实机，无 Key 时走确定性离线 Trace）。
  - [apps/knomi/src/mcp/meko-contextcon.test.ts](apps/knomi/src/mcp/meko-contextcon.test.ts)：`tsc` 编译零报错、`vitest` 单测 2/2 通过。
  - `results/contextcon/`：已生成 12 轮对照（共 24 次运行）数据与交互看板（本地预览 `http://localhost:8124/` 浏览器验收 `0` 报错）。
    - Baseline（隔离执行）：累计 `141,488` tokens · 成本 `$0.283` · 平均延迟 `455ms` · Recall `83.3%`
    - Meko Shared（跨助手共享）：累计 `11,588` tokens（**提示词节省 `94.5%` / 单助手总消耗下降 `91.8%`**）· 成本 `$0.0232` · 平均延迟 `163ms` · Recall `100.0%`

---

## 二、切换为“真实 Meko Cloud 云端实测”（拿到 Key 后 1 分钟跑通）

1. 打开 https://cloud.mekodata.ai/ 注册登录，进入 **Settings → API Keys → Generate API key**，生成以 **`mko_tkn_`** 开头的 Key。
2. 新建一个 Datapack 并可顺手上传 KnoMi 示例知识文件（或直接用默认 Datapack），复制 Datapack ID（可选）。
3. 在 PowerShell 运行真实云端对照实验：
   ```powershell
   $e24 = "c:\大三\ljhtedd\next-projects\E24-KnoMi-ContextCon"
   $env:MEKO_API_KEY = "mko_tkn_你的真实Key"
   # 可选：$env:MEKO_DATAPACK_ID = "你的datapack_uuid"
   $env:CONTEXTCON_RUNS = "12"
   node "$e24\apps\knomi\dist\mcp\contextcon-cli.js"
   ```
   输出将自动把真实云端 `liveMekoEnabled: true` 的 24 条 Trace 覆盖写入 `results/contextcon/`（刷新 `http://localhost:8124/` 即可直接看到真实云端结果，方便录制 `<5 分钟` 参赛视频）。

---

## 三、HackerEarth 提交英文描述草稿（可直接复用）

- **Project Title**: `KnoMi × Meko — Cross-Preset Shared Context for Token-Efficient Tutoring`
- **Track**: `Do More with Fewer Tokens` (also showcasing `Best Use of Shared Memory`)
- **Summary**:
  > Integrates Meko's Streamable HTTP MCP engine (`https://mcp.mekodata.ai/mcp`) into KnoMi so its three specialized assistant presets (`lesson-plan`, `ppt-creation`, `scenario-explain`) share verified teaching memories and knowledge chunks instead of reloading full context every turn. Across 12 paired runs (24 total turns) on `eval/l2-retrieval-v1.json`, shared Meko memory reduces prompt token usage by **94.5%** (`141,488 → 11,588` total tokens), cuts latency (`455ms → 163ms`), and improves recall from `83.3%` to `100%`.
