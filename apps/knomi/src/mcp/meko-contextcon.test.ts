import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
	CONTEXTCON_PRESET_IDS,
	createMekoMcpConfigEntry,
	DEFAULT_MEKO_MCP_URL,
	MekoHttpMcpClient,
	runContextConControlExperiment,
} from "./meko-contextcon.js";

describe("KnoMi Meko ContextCon integration", () => {
	it("produces a valid managed mcp.json entry for Meko Cloud", () => {
		const entry = createMekoMcpConfigEntry();
		expect(entry.url).toBe(DEFAULT_MEKO_MCP_URL);
		expect(entry.auth).toBe("bearer");
		expect(entry.bearerTokenEnv).toBe("MEKO_API_KEY");
		expect(entry.disabled).toBe(false);
	});

	it("calls Meko JSON-RPC context_search & memory_add and runs 10 paired preset trials", async () => {
		const evalFile = fileURLToPath(new URL("../../eval/l2-retrieval-v1.json", import.meta.url));
		const rawEval = JSON.parse(readFileSync(evalFile, "utf-8")) as {
			pages: Array<{ path: string }>;
			queries: Array<{ id: string; query: string; relevantPaths: string[] }>;
		};

		const storedMemories: Array<{ memory: string; agent_id: string }> = [];
		const mockFetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
			const body = JSON.parse(String(init?.body ?? "{}")) as {
				id: number;
				params: { name: string; arguments: Record<string, unknown> };
			};
			const tool = body.params.name;
			const args = body.params.arguments;
			if (tool === "memory_add") {
				const msgs = (args.messages as Array<{ content: string }>) ?? [];
				storedMemories.push({
					memory: msgs[0]?.content ?? "",
					agent_id: String(args.agent_id ?? ""),
				});
				return new Response(
					JSON.stringify({
						jsonrpc: "2.0",
						id: body.id,
						result: {
							structuredContent: {
								result: { results: [{ id: "mem-1", event: "ADD" }] },
							},
						},
					}),
					{ status: 200 },
				);
			}
			return new Response(
				JSON.stringify({
					jsonrpc: "2.0",
					id: body.id,
					result: {
						structuredContent: {
							result: {
								results: {
									memory: storedMemories.slice(-2).map((m, idx) => ({
										id: `m-${idx}`,
										memory: m.memory,
										score: 0.89,
										agent_id: m.agent_id,
									})),
									knowledge_base: [
										{ id: "kb-1", chunk_text: "Concept evidence chunk", distance: 0.12 },
									],
								},
								token_savings: { tokens_sent: 1200, tokens_saved: 8800, baseline: 10000 },
							},
						},
					},
				}),
				{ status: 200 },
			);
		}) as unknown as typeof fetch;

		const client = new MekoHttpMcpClient({
			bearerToken: "test-token",
			fetchFn: mockFetch,
		});

		const summary = await runContextConControlExperiment({
			cases: rawEval.queries,
			corpusPagesCount: rawEval.pages.length,
			runsPerGroup: 10,
			mekoClient: client,
		});

		expect(summary.runsPerGroup).toBe(10);
		expect(summary.presets).toEqual(CONTEXTCON_PRESET_IDS);
		expect(summary.baseline.totalTokens).toBeGreaterThan(summary.mekoShared.totalTokens);
		expect(summary.mekoShared.savedPct).toBeGreaterThan(75);
		expect(summary.mekoShared.recallAtK).toBe(1);
		expect(summary.runs.filter((r) => r.memoryHandoffFrom).length).toBeGreaterThanOrEqual(7);
	});
});
