import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Renderer } from "@openuidev/react-lang";
import type { CustomRendererProps } from "streamdown";
import { knomiOpenUiLibrary } from "../openui/practice-library.js";

/**
 * Renders fenced ```openui / ```openui-lang blocks emitted inside assistant
 * Markdown messages using `@openuidev/react-lang`.
 */
export function OpenUiArtifactRenderer({ code, isIncomplete }: CustomRendererProps) {
	const { t } = useTranslation();
	const [showSource, setShowSource] = useState(false);
	const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
	const [lastAction, setLastAction] = useState<string | null>(null);

	const effectiveCode = useMemo(() => {
		if (!selectedLabel) return code;
		const escaped = selectedLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
		return code.replace(
			new RegExp(`(PracticeOption\\("${escaped}"[^\\n]*?),\\s*false`, "g"),
			"$1, true",
		);
	}, [code, selectedLabel]);

	const handleAction = useCallback((event: { type?: string; params?: Record<string, unknown>; humanFriendlyMessage?: string }) => {
		if (event.type === "toggle_source") {
			setShowSource((prev) => !prev);
			return;
		}
		if (event.type === "select_option" && typeof event.params?.label === "string") {
			const label = event.params.label;
			setSelectedLabel(label);
			setLastAction(`${t("question.answered", "已选择")}: ${label}`);
			return;
		}
		if (event.type === "submit") {
			setLastAction(
				selectedLabel
					? `${t("question.submit", "提交")}: ${selectedLabel}`
					: event.humanFriendlyMessage || t("question.submit", "提交"),
			);
			return;
		}
		const msg =
			(typeof event.params?.prompt === "string" && event.params.prompt) ||
			(typeof event.params?.label === "string" && event.params.label) ||
			event.humanFriendlyMessage ||
			event.type ||
			null;
		if (msg) setLastAction(msg);
	}, [selectedLabel, t]);

	return (
		<div
			data-knomi-content-block="openui"
			className="knomi-markdown-content-block knomi-markdown-content-block--artifact"
		>
			<div className="knomi-markdown-content-header">
				<span className="knomi-markdown-content-title">
					{t("markdown.openuiLabel", "OpenUI 交互卡片")}
				</span>
				<button
					type="button"
					className="text-xs text-[var(--knomi-text-subtle)] hover:text-[var(--knomi-text-muted)]"
					onClick={() => setShowSource((prev) => !prev)}
				>
					{showSource ? t("question.hideOpenuiSource", "隐藏 OpenUI") : t("question.showOpenuiSource", "查看 OpenUI")}
				</button>
			</div>
			<div className="knomi-markdown-artifact-content p-3">
				<Renderer
					response={effectiveCode}
					library={knomiOpenUiLibrary}
					isStreaming={Boolean(isIncomplete)}
					onAction={handleAction}
				/>
				{lastAction ? (
					<div className="mt-2 rounded-md border border-[var(--knomi-border)] bg-[var(--knomi-surface-muted)] px-2.5 py-1.5 text-xs text-[var(--knomi-text-muted)]">
						{lastAction}
					</div>
				) : null}
				{showSource ? (
					<pre className="mt-2 overflow-x-auto rounded-md border border-[var(--knomi-border)] bg-[var(--knomi-surface-muted)] p-2.5 font-mono text-xs text-[var(--knomi-text)]">
						{effectiveCode}
					</pre>
				) : null}
			</div>
		</div>
	);
}
