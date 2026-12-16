# KnoMi × Meko — ContextCon Benchmark Report (Track 8: Do More with Fewer Tokens)

- **Mode**: `offline-deterministic-trace`
- **Runs per group**: `12` (24 total runs across lesson-plan, ppt-creation, scenario-explain)
- **Baseline Total Tokens**: `141488` (Cost `$0.283`, Avg Latency `455ms`, Recall `0.833`)
- **Meko Shared Total Tokens**: `11588` (Saved `94.5%`, Cost `$0.0232`, Avg Latency `163ms`, Recall `1`)

## Per-Assistant Breakdown

| Assistant Preset | Runs | Baseline Avg Tokens | Meko Avg Tokens | Token Reduction | Cross-Agent Handoffs |
| --- | ---: | ---: | ---: | ---: | ---: |
| `lesson-plan` | 4 | 11794 | 969 | 91.8% | 3 |
| `ppt-creation` | 4 | 11792 | 967 | 91.8% | 3 |
| `scenario-explain` | 4 | 11787 | 962 | 91.8% | 3 |
