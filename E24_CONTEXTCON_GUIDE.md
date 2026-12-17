# ContextCon: Remember Everything (E24) — KnoMi × Meko 参赛执行与提交手册

> **匹配编号**：`E24-P03` (`KnoMi × ContextCon`)  
> **截止时间**：**2027-01-18 15:59（北京时间）**  
> **官方页面**：https://www.hackerearth.com/lp/challenges/contextcon  
> **奖金池**：`$10,000` 现金（Grand `$4,000` / `$2,500` / `$1,500` / Best Use of Shared Memory `$1,000` / People's Choice `$1,000`），允许 Solo，**无真人路演**，仅需公开 GitHub 仓库 + **5 分钟以内演示视频**。  
> **主投赛道**：**Track 8 — Do More with Fewer Tokens**（兼容竞争 **Best Use of Shared Memory** 专项奖）

---

## 一、已落地代码与实机云端验证结果（分支 `feat/e24-contextcon-meko`）

- **GitHub 分支**：`https://github.com/elsewhere-high/KnoMi/tree/feat/e24-contextcon-meko`
- **真实 Meko Cloud 云端实测（`liveMekoEnabled: true`，`https://mcp.mekodata.ai/mcp`）**：
  - **测试规模**：12 轮成对实验（共 24 次运行，覆盖 `lesson-plan`、`ppt-creation`、`scenario-explain` 三个原生助手，每组 4 轮）
  - **Baseline（隔离加载全量文档）**：累计 `141,600` tokens · 成本 `$0.2832` · 平均延迟 `455ms` · Recall@K `83.3%`
  - **Meko Shared（跨助手共享记忆层）**：累计 `14,100` tokens（**提示词节省 `92.7%` / `126,780` tokens，总消耗降低 `90%`**）· 成本 `$0.0282` · 平均延迟 `2185.5ms` · Recall@K **`100.0%`** · 跨助手记忆交接 **`12/12` 全命中**
- **产物文件**：
  - 1 分 54 秒英文静音演示视频：[KnoMi-E24-ContextCon-Demo.mp4](KnoMi-E24-ContextCon-Demo.mp4)
  - 高清 3:2 汇总封面图：`results/contextcon/contextcon_cover.png`
  - 实测报告与 24 条 Trace：`results/contextcon/{benchmark.json,decision_traces.jsonl,report.md,index.html}`

---

## 二、HackerEarth 提交英文文案（可直接复制）

- **Project Title**: `KnoMi × Meko — Cross-Preset Shared Context Engine`
- **Challenge Track**: `Do More with Fewer Tokens` (and `Best Use of Shared Memory`)
- **Repository URL**: `https://github.com/elsewhere-high/KnoMi/tree/feat/e24-contextcon-meko`
- **Demo Video**: 上传 `KnoMi-E24-ContextCon-Demo.mp4` 至 YouTube（Public / Unlisted，时长 1 分 54 秒 `< 5 min`）
- **Written Description**:

```markdown
## Overview
**KnoMi × Meko** connects KnoMi's personal tutoring agent framework to **Meko Cloud's shared context engine** (`https://mcp.mekodata.ai/mcp`) via Streamable HTTP MCP. Instead of running KnoMi's specialized assistant presets (`lesson-plan`, `ppt-creation`, `scenario-explain`) in isolated memory silos that re-ingest full course corpora on every turn, downstream presets retrieve verified memories written by upstream presets and promote reusable curriculum takeaways back to the shared datapack.

## Live Meko Cloud Benchmark (Track 8: Do More with Fewer Tokens)
Tested live against `https://mcp.mekodata.ai/mcp` across **12 paired runs (24 total turns)** on `apps/knomi/eval/l2-retrieval-v1.json`:
- **Total Tokens**: `141,600` (Isolated Baseline) → **`14,100`** (Meko Shared Context) — **`92.7%` prompt token reduction** (`126,780` tokens saved, `90%` lower cost `$0.2832 → $0.0282`).
- **Per-Preset Breakdown (`4` runs each)**:
  - `lesson-plan`: `11,800 → 1,175` avg tokens (`90%` saved, `4/4` Meko handoff hits)
  - `ppt-creation`: `11,800 → 1,175` avg tokens (`90%` saved, `4/4` Meko handoff hits)
  - `scenario-explain`: `11,800 → 1,175` avg tokens (`90%` saved, `4/4` Meko handoff hits)
- **Recall@K Quality**: Improved from `83.3%` (baseline) to **`100.0%`** with shared Meko retrieval.

## How It Works
- **MCP Protocol Bridge (`apps/knomi/src/mcp/meko-contextcon.ts`)**: Handles Meko Cloud's Streamable HTTP SSE framing (`text/event-stream`), propagates `Mcp-Session-Id`, sends required `Authorization: Bearer mko_tkn_...` + `User-Agent` headers, creates real Meko conversation UUIDs (`conversation_create`), queries `context_search`, and records structured takeaways via `memory_add`.
- **Reproducible CLI & Interactive Dashboard (`apps/knomi/src/mcp/contextcon-cli.ts`)**: Runs the paired benchmark live against Meko Cloud (with `MEKO_API_KEY`) or deterministically offline, exporting `benchmark.json`, `decision_traces.jsonl`, `report.md`, and an interactive filterable HTML trace viewer (`results/contextcon/index.html`).
```
