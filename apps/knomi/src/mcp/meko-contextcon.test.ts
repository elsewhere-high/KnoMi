import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
	CONTEXTCON_PRESET_IDS,
	createMekoMcpConfigEntry,
	DEFAULT_MEKO_MCP_URL,
	exportContextConArtifacts,
	MEKO_CLIENT_USER_AGENT,
	MekoHttpMcpClient,
	runContextConControlExperiment,
} from "./meko-contextcon.js";

describe("KnoMi Meko ContextCon integration", () => {
	it("produces a valid managed mcp.json entry with required Meko headers", () => {
		const entry = createMekoMcpConfigEntry();
		expect(entry.url).toBe(DEFAULT_MEKO_MCP_URL);
		expect(entry.auth).toBe("bearer");
		expect(entry.bearerTokenEnv).toBe("MEKO_API_KEY");
		expect(entry.headers?.["User-Agent"]).toBe(MEKO_CLIENT_USER_AGENT);
		expect(entry.disabled).toBe(false);
	});

	it("runs >=10 paired preset trials over mocked Meko HTTP MCP and exports dashboard artifacts", async () => {
		const evalFile = fileURLToPath(
			new URL("../../eval/l2-retrieval-v1.json", import.meta.url),
		);
		const rawEval = JSON.parse(readFileSync(evalFile, "utf-8")) as {
			pages: Array<{ path: string }>;
			queries: Array<{ id: string; query: string; relevantPaths: string[] }>;
		};

		const storedMemories: Array<{ memory: string; agent_id: string }> = [];
		const seenHeaders: Array<Record<string, string>> = [];
		const seenConversationIds: string[] = [];
		const mockFetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
			seenHeaders.push((init?.headers as Record<string, string>) ?? {});
			const body = JSON.parse(String(init?.body ?? "{}")) as {
				id: number;
				params: { name: string; arguments: Record<string, unknown> };
			};
			const tool = body.params.name;
			const args = body.params.arguments;
			if (tool === "conversation_create") {
				return new Response(
					JSON.stringify({
						jsonrpc: "2.0",
						id: body.id,
						result: {
							structuredContent: {
								result: { id: "550e8400-e29b-41d4-a716-446655440000" },
							},
						},
					}),
					{ status: 200 },
				);
			}
			if (typeof args.conversation_id === "string") {
				seenConversationIds.push(args.conversation_id);
			}
			if (tool === "memory_add") {
				expect(typeof args.text).toBe("string");
				expect(typeof args.metadata).toBe("string");
				storedMemories.push({
					memory: String(args.text ?? ""),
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
										{
											id: "kb-1",
											chunk_text: "Concept evidence chunk",
											distance: 0.12,
										},
									],
								},
								token_savings: {
									tokens_sent: 1200,
									tokens_saved: 8800,
									baseline: 10000,
								},
							},
						},
					},
				}),
				{ status: 200 },
			);
		}) as unknown as typeof fetch;

		const client = new MekoHttpMcpClient({
			bearerToken: "mko_tkn_test",
			fetchFn: mockFetch,
		});

		const summary = await runContextConControlExperiment({
			cases: rawEval.queries,
			corpusPagesCount: rawEval.pages.length,
			runsPerGroup: 10,
			mekoClient: client,
		});

		expect(seenHeaders[0]?.Authorization).toBe("Bearer mko_tkn_test");
		expect(seenHeaders[0]?.["User-Agent"]).toBe(MEKO_CLIENT_USER_AGENT);
		expect(seenConversationIds.every((id) => /^[0-9a-f-]{32,36}$/i.test(id))).toBe(true);
		expect(summary.runsPerGroup).toBe(10);
		expect(summary.presets).toEqual(CONTEXTCON_PRESET_IDS);
		expect(summary.perPresetStats.length).toBe(3);
		expect(summary.baseline.totalTokens).toBeGreaterThan(
			summary.mekoShared.totalTokens,
		);
		expect(summary.mekoShared.savedPct).toBeGreaterThan(75);
		expect(summary.mekoShared.recallAtK).toBe(1);
		expect(
			summary.runs.filter((r) => r.memoryHandoffFrom).length,
		).toBeGreaterThanOrEqual(7);

		const outDir = join(tmpdir(), `contextcon-test-${Date.now()}`);
		mkdirSync(outDir, { recursive: true });
		try {
			const exported = exportContextConArtifacts(summary, outDir);
			expect(exported.files).toHaveLength(4);
			for (const file of exported.files) {
				expect(existsSync(file)).toBe(true);
			}
			const html = readFileSync(join(outDir, "index.html"), "utf-8");
			expect(html).toContain("data-contextcon-dashboard=\"true\"");
		} finally {
			rmSync(outDir, { recursive: true, force: true });
		}
	});

	it("parses text/event-stream SSE responses and propagates Mcp-Session-Id", async () => {
		const seenSessionIds: Array<string | undefined> = [];
		const sseFetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
			const h = (init?.headers as Record<string, string>) ?? {};
			seenSessionIds.push(h["Mcp-Session-Id"]);
			const body = JSON.parse(String(init?.body ?? "{}")) as {
				id: number;
				method: string;
			};
			if (body.method === "initialize") {
				return new Response(
					`event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id: body.id, result: { protocolVersion: "2025-03-26" } })}\n\n`,
					{
						status: 200,
						headers: {
							"Content-Type": "text/event-stream",
							"Mcp-Session-Id": "sess-123",
						},
					},
				);
			}
			return new Response(
				`event: message\ndata: ${JSON.stringify({
					jsonrpc: "2.0",
					id: body.id,
					result: { content: [{ type: "text", text: JSON.stringify({ ok: true }) }] },
				})}\n\n`,
				{
					status: 200,
					headers: { "Content-Type": "text/event-stream" },
				},
			);
		}) as unknown as typeof fetch;

		const client = new MekoHttpMcpClient({
			bearerToken: "mko_tkn_test",
			fetchFn: sseFetch,
		});
		await client.initialize();
		const res = await client.datapackMetrics();
		expect(res).toEqual({ ok: true });
		expect(seenSessionIds).toEqual([undefined, "sess-123"]);
	});
});
