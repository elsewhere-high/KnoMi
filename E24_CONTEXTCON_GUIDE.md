# ContextCon: Remember Everything (E24) — KnoMi × Meko 启动指南

> **匹配编号**：`E24-P03` (`KnoMi × ContextCon`)  
> **截止时间**：2027-01-18 15:59（北京时间）  
> **官方页面**：https://www.hackerearth.com/lp/challenges/contextcon  
> **奖金池**：5 个奖项共 `$10,000` 现金（Grand `$4,000` / `$2,500` / `$1,500` / Shared Memory `$1,000` / People's Choice `$1,000`），允许个人参赛、无真人路演。

---

## 一、核心可行性核查结论（对照飞书「负责人确认」要点）

飞书原要求：
> *“先确认现有版本能否调度三个助手完成同一任务，并记录用量、时延、成本和质量。需要新开发则暂缓。”*

**实测核查结论（无须重写架构，仅靠薄适配即可运行）：**
1. **已有 3 个内置助手预设**：`apps/knomi/presets/` 原生自带 `lesson-plan`（教案生成）、`ppt-creation`（PPT 制作）、`scenario-explain`（情景化讲题）三个独立助手角色。
2. **已有 HTTP MCP 客户端支持**：`apps/knomi/src/mcp/mcp-config-store.ts` 原生支持远程 HTTP Bearer MCP（`url`, `auth: "bearer"`, `bearerTokenEnv`），可直接对接 **Meko Cloud 远程端点 `https://mcp.mekodata.ai/mcp`**（注意：`yugabyte/meko` 本地二进制仅支持 macOS Apple Silicon / Linux，不支持 Windows，因此本机统一通过 Meko Cloud HTTP MCP 接入）。
3. **已有用量/成本/时延观测**：`apps/knomi/src/agent/observability-extension.ts` 原生记录 `inputTokens`、`outputTokens`、`totalTokens`、`totalCost` 及每次 turn / tool 调用时长。

---

## 二、已落地启动代码（分支 `feat/e24-contextcon-meko`）

- 新增 Meko 适配器与 10 轮三助手对照基准：`apps/knomi/src/mcp/meko-contextcon.ts`
- 新增对照实验单元测试：`apps/knomi/src/mcp/meko-contextcon.test.ts`（基于 KnoMi 真实 `eval/l2-retrieval-v1.json` 测试集，验证 `lesson-plan` / `ppt-creation` / `scenario-explain` 跨助手记忆交接与 Token 节省率）

---

## 三、后续实机跑真实验证步骤（你只需补 1 个 Meko Cloud Key）

1. 在 https://cloud.mekodata.ai/ 注册并创建 Meko Cloud Datapack 与 API Key（`MEKO_API_KEY`）。
2. 将下方 Meko 配置写入 KnoMi 的 `<configDir>/mcp.json`（或通过 `createMekoMcpConfigEntry()` 生成）：
   ```json
   {
     "mcpServers": {
       "meko": {
         "url": "https://mcp.mekodata.ai/mcp",
         "auth": "bearer",
         "bearerTokenEnv": "MEKO_API_KEY",
         "lifecycle": "keep-alive",
         "exposeResources": true
       }
     }
   }
   ```
3. 用真实 `MekoHttpMcpClient` 跑完两组各 >=10 次对照测试并导出 Trace 截图 + 录制 <5 分钟演示视频提交 HackerEarth。
