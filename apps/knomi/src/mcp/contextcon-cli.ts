/**
 * Standalone CLI runner to execute the KnoMi x Meko 3-preset >=10-run paired
 * benchmark and emit `results/contextcon/{benchmark.json,decision_traces.jsonl,report.md,index.html}`.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
	exportContextConArtifacts,
	MekoHttpMcpClient,
	runContextConControlExperiment,
} from "./meko-contextcon.js";

async function main() {
	const evalPath = fileURLToPath(
		new URL("../../eval/l2-retrieval-v1.json", import.meta.url),
	);
	const rawEval = JSON.parse(readFileSync(evalPath, "utf-8")) as {
		pages: Array<{ path: string; title: string; body: string }>;
		queries: Array<{ id: string; query: string; relevantPaths: string[] }>;
	};

	const apiKey = (process.env.MEKO_API_KEY ?? "").trim();
	let mekoClient: MekoHttpMcpClient | undefined;
	let liveMekoEnabled = false;

	if (apiKey) {
		mekoClient = new MekoHttpMcpClient({
			bearerToken: apiKey,
			url: process.env.MEKO_MCP_URL,
			datapackId: process.env.MEKO_DATAPACK_ID,
		});
		await mekoClient.initialize();
		const seedConvId = await mekoClient.createConversation({
			agentId: "knomi-kb-seed",
			title: "KnoMi Curriculum Knowledge Seed",
		});
		for (const page of rawEval.pages.slice(0, 4)) {
			await mekoClient.addMemory({
				text: `${page.title}: ${page.body}`,
				agentId: "knomi-kb-seed",
				conversationId: seedConvId,
				metadata: { path: page.path, source: "l2-retrieval-v1" },
			});
		}
		liveMekoEnabled = true;
	}

	const summary = await runContextConControlExperiment({
		cases: rawEval.queries,
		corpusPagesCount: rawEval.pages.length,
		runsPerGroup: Number(process.env.CONTEXTCON_RUNS || 12),
		mekoClient,
		liveMekoEnabled,
	});

	const outDir = resolve(
		fileURLToPath(new URL("../../../../results/contextcon", import.meta.url)),
	);
	const exported = exportContextConArtifacts(summary, outDir);
	console.log(
		JSON.stringify(
			{
				liveMekoEnabled: summary.liveMekoEnabled,
				runsPerGroup: summary.runsPerGroup,
				baseline: summary.baseline,
				mekoShared: summary.mekoShared,
				perPresetStats: summary.perPresetStats,
				exportedFiles: exported.files,
			},
			null,
			2,
		),
	);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
