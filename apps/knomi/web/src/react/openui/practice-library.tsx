import { Check, Code2, Sparkles } from "lucide-react";
import { createLibrary, defineComponent, useRenderNode, useTriggerAction } from "@openuidev/react-lang";
import { z } from "zod/v4";
import type { PendingQuestion, QuestionAnswer, QuestionData } from "../../types/chat.js";
import { normalizeMarkdownMath } from "../../utils/markdown-math.js";
import { OptionRow } from "../chat/AnsweredQuestionCard.js";

/**
 * KnoMi OpenUI Component Library (`@openuidev/react-lang`).
 *
 * Powers both:
 * 1. Interactive practice / quiz cards (`QuestionDialog`) compiled into
 *    declarative OpenUI Lang and rendered via `<Renderer>`.
 * 2. Streamed `openui` / `openui-lang` fenced blocks emitted directly by an LLM
 *    inside KnoMi's Markdown conversation flow.
 */

const PracticeTab = defineComponent({
	name: "PracticeTab",
	description: "A single tab button representing one question in a multi-step practice card.",
	props: z.object({
		header: z.string().describe("Short label shown on the tab"),
		index: z.number().describe("Zero-based tab index"),
		active: z.boolean().describe("Whether this tab is currently active"),
		answered: z.boolean().describe("Whether the user has already answered this tab"),
	}),
	component: ({ props }) => {
		const triggerAction = useTriggerAction();
		return (
			<button
				type="button"
				className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
					props.active
						? "bg-[var(--knomi-accent-soft)] text-[var(--knomi-accent)]"
						: "bg-[var(--knomi-surface-muted)] text-[var(--knomi-text-muted)] hover:bg-[var(--knomi-surface-muted)]"
				}`}
				onClick={() =>
					void triggerAction(`Switch to tab ${props.header}`, undefined, {
						type: "select_tab",
						params: { index: props.index },
					})
				}
			>
				{props.header}
				{props.answered ? <Check size={12} strokeWidth={2.5} aria-hidden="true" /> : null}
			</button>
		);
	},
});

const PracticeTabs = defineComponent({
	name: "PracticeTabs",
	description: "Horizontal tab bar for switching across multiple practice questions.",
	props: z.object({
		tabs: z.array(PracticeTab.ref).describe("List of PracticeTab elements"),
	}),
	component: ({ props }) => {
		const renderNode = useRenderNode();
		if (!props.tabs || props.tabs.length <= 1) return null;
		return (
			<div className="mb-3 flex flex-wrap gap-1">
				{props.tabs.map((tab, i) => (
					<span key={i}>{renderNode(tab)}</span>
				))}
			</div>
		);
	},
});

const PracticePrompt = defineComponent({
	name: "PracticePrompt",
	description: "Markdown and math-capable question prompt text.",
	props: z.object({
		text: z.string().describe("Question prompt in Markdown/LaTeX"),
	}),
	component: ({ props }) => (
		<markdown-block
			className="text-sm font-medium text-[var(--knomi-text)]"
			content={normalizeMarkdownMath(props.text)}
		/>
	),
});

const PracticeOption = defineComponent({
	name: "PracticeOption",
	description: "Selectable single- or multi-choice option row inside a practice card.",
	props: z.object({
		label: z.string().describe("Option label"),
		description: z.string().default("").describe("Optional explanation or hint"),
		selected: z.boolean().default(false).describe("Whether this option is selected"),
		multi: z.boolean().default(false).describe("Whether multi-select is active"),
		index: z.number().default(0).describe("Zero-based option index"),
	}),
	component: ({ props }) => {
		const triggerAction = useTriggerAction();
		return (
			<OptionRow
				label={props.label}
				description={props.description}
				selected={props.selected}
				multi={props.multi}
				onSelect={() =>
					void triggerAction(`Select ${props.label}`, undefined, {
						type: "select_option",
						params: { label: props.label, index: props.index },
					})
				}
				onFocus={() =>
					void triggerAction(`Focus ${props.label}`, undefined, {
						type: "focus_option",
						params: { index: props.index },
					})
				}
			/>
		);
	},
});

const PracticeCustomInput = defineComponent({
	name: "PracticeCustomInput",
	description: "Free-form text answer field for custom responses.",
	props: z.object({
		value: z.string().default("").describe("Current draft text"),
		placeholder: z.string().default("Type something…").describe("Placeholder text"),
		disabled: z.boolean().default(false).describe("Disabled when an option answer takes precedence"),
	}),
	component: ({ props }) => {
		const triggerAction = useTriggerAction();
		return (
			<div className="flex flex-col gap-1 pt-1">
				<input
					type="text"
					className={`min-w-0 flex-1 rounded-md border px-2.5 py-1.5 text-[13px] focus-visible:outline-none focus-visible:shadow-[var(--knomi-ring)] ${
						props.disabled
							? "cursor-not-allowed border-[var(--knomi-border)] bg-[var(--knomi-surface-muted)] text-[var(--knomi-text-subtle)]"
							: "border-[var(--knomi-border)] bg-[var(--knomi-surface)] text-[var(--knomi-text)] focus-visible:border-[var(--knomi-focus-border)]"
					}`}
					placeholder={props.placeholder}
					value={props.value}
					disabled={props.disabled}
					onChange={(e) =>
						void triggerAction("Update custom answer", undefined, {
							type: "custom_draft",
							params: { text: e.target.value },
						})
					}
				/>
			</div>
		);
	},
});

const PracticeOptionList = defineComponent({
	name: "PracticeOptionList",
	description: "Container of PracticeOption choices, custom answer input, and optional side-by-side preview pane.",
	props: z.object({
		options: z.array(PracticeOption.ref).describe("PracticeOption items"),
		customInput: z.optional(PracticeCustomInput.ref).describe("Optional custom text input"),
		preview: z.string().optional().describe("Optional side-by-side preview code or explanation"),
	}),
	component: ({ props }) => {
		const renderNode = useRenderNode();
		const hasPreview = Boolean(props.preview);
		return (
			<div className={hasPreview ? "flex gap-3" : ""}>
				<div className={`space-y-1.5 ${hasPreview ? "w-1/2" : ""}`}>
					{(props.options ?? []).map((opt, i) => (
						<div key={i}>{renderNode(opt)}</div>
					))}
					{props.customInput ? renderNode(props.customInput) : null}
				</div>
				{hasPreview ? (
					<div className="w-1/2 rounded-md border border-[var(--knomi-border)] bg-[var(--knomi-surface-muted)] p-3">
						<pre className="whitespace-pre-wrap font-mono text-xs text-[var(--knomi-text)]">{props.preview}</pre>
					</div>
				) : null}
			</div>
		);
	},
});

const StudyCallout = defineComponent({
	name: "StudyCallout",
	description: "Compact study tip, concept check, or feedback callout box inside a practice card.",
	props: z.object({
		title: z.string().describe("Short callout title"),
		body: z.string().describe("Body explanation in Markdown/plain text"),
		tone: z.enum(["info", "tip", "warning"]).default("info").describe("Visual emphasis tone"),
	}),
	component: ({ props }) => {
		const toneClass =
			props.tone === "warning"
				? "border-amber-400/50 bg-amber-500/10 text-[var(--knomi-text)]"
				: props.tone === "tip"
					? "border-emerald-400/50 bg-emerald-500/10 text-[var(--knomi-text)]"
					: "border-[var(--knomi-border)] bg-[var(--knomi-surface-muted)] text-[var(--knomi-text)]";
		return (
			<div className={`rounded-md border px-3 py-2 text-xs ${toneClass}`}>
				<div className="font-semibold">{props.title}</div>
				<div className="mt-0.5 text-[var(--knomi-text-muted)]">{props.body}</div>
			</div>
		);
	},
});

const ActionPill = defineComponent({
	name: "ActionPill",
	description: "Clickable follow-up prompt button that sends a message or triggers an action.",
	props: z.object({
		label: z.string().describe("Button text"),
		prompt: z.string().describe("Prompt or payload sent when clicked"),
	}),
	component: ({ props }) => {
		const triggerAction = useTriggerAction();
		return (
			<button
				type="button"
				className="inline-flex items-center gap-1 rounded-full border border-[var(--knomi-accent-soft)] bg-[var(--knomi-surface-muted)] px-3 py-1 text-xs font-medium text-[var(--knomi-text)] transition-colors hover:border-[var(--knomi-accent)] hover:bg-[var(--knomi-accent-soft)] hover:text-[var(--knomi-accent)]"
				onClick={() =>
					void triggerAction(props.prompt, undefined, {
						type: "send_prompt",
						params: { prompt: props.prompt },
					})
				}
			>
				{props.label}
			</button>
		);
	},
});

const PracticeCard = defineComponent({
	name: "PracticeCard",
	description: "Root interactive learning and practice card rendered inside KnoMi conversations.",
	props: z.object({
		badge: z.string().optional().describe("Small header badge label (e.g. OpenUI)"),
		progress: z.string().optional().describe("Step indicator such as '1 / 3'"),
		children: z
			.array(
				z.union([
					PracticeTabs.ref,
					PracticePrompt.ref,
					PracticeOptionList.ref,
					StudyCallout.ref,
					ActionPill.ref,
				]),
			)
			.describe("Ordered child elements inside the practice card"),
		dismissLabel: z.string().optional().describe("Secondary link text to continue via free chat"),
		submitLabel: z.string().optional().describe("Primary action button label"),
		canSubmit: z.boolean().default(true).describe("Whether the primary submit button is enabled"),
		sourceToggleLabel: z.string().optional().describe("Optional toggle label to inspect OpenUI source"),
	}),
	component: ({ props }) => {
		const renderNode = useRenderNode();
		const triggerAction = useTriggerAction();
		return (
			<div data-openui-practice-card="true" className="space-y-3">
				{props.badge || props.sourceToggleLabel ? (
					<div className="flex items-center justify-between gap-2">
						{props.badge ? (
							<span className="inline-flex items-center gap-1 rounded-full bg-[var(--knomi-accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--knomi-accent)]">
								<Sparkles size={11} aria-hidden="true" />
								{props.badge}
							</span>
						) : (
							<span />
						)}
						{props.sourceToggleLabel ? (
							<button
								type="button"
								className="inline-flex items-center gap-1 text-[11px] text-[var(--knomi-text-subtle)] hover:text-[var(--knomi-text-muted)]"
								onClick={() =>
									void triggerAction("Toggle OpenUI source", undefined, {
										type: "toggle_source",
										params: {},
									})
								}
							>
								<Code2 size={12} aria-hidden="true" />
								{props.sourceToggleLabel}
							</button>
						) : null}
					</div>
				) : null}

				{(props.children ?? []).map((child, i) => (
					<div key={i}>{renderNode(child)}</div>
				))}

				{props.dismissLabel || props.submitLabel ? (
					<div className="mt-3 flex items-center justify-between gap-2 pt-0.5">
						<div>
							{props.dismissLabel ? (
								<button
									type="button"
									className="text-xs text-[var(--knomi-text-subtle)] underline hover:text-[var(--knomi-text-muted)]"
									onClick={() =>
										void triggerAction(props.dismissLabel ?? "Dismiss", undefined, {
											type: "dismiss",
											params: {},
										})
									}
								>
									{props.dismissLabel}
								</button>
							) : null}
						</div>

						<div className="flex items-center gap-2">
							{props.progress ? (
								<span className="text-xs text-[var(--knomi-text-subtle)]">{props.progress}</span>
							) : null}
							{props.submitLabel ? (
								<button
									type="button"
									className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
										props.canSubmit
											? "knomi-primary-button"
											: "cursor-not-allowed bg-[var(--knomi-surface-muted)] text-[var(--knomi-text-subtle)]"
									}`}
									disabled={!props.canSubmit}
									onClick={() =>
										void triggerAction(props.submitLabel ?? "Submit", undefined, {
											type: "submit",
											params: {},
										})
									}
								>
									{props.submitLabel}
								</button>
							) : null}
						</div>
					</div>
				) : null}
			</div>
		);
	},
});

export const knomiOpenUiLibrary = createLibrary({
	root: "PracticeCard",
	components: [
		PracticeCard,
		PracticeTabs,
		PracticeTab,
		PracticePrompt,
		PracticeOptionList,
		PracticeOption,
		PracticeCustomInput,
		StudyCallout,
		ActionPill,
	],
});

export const KNOMI_OPENUI_SYSTEM_PROMPT = knomiOpenUiLibrary.prompt({
	preamble: "You are KnoMi, a personal learning assistant that responds with interactive OpenUI practice cards.",
	additionalRules: [
		"Use PracticeCard as the root element for interactive quizzes, concept checks, and quick-review actions.",
		"Keep option labels concise and actionable so the learner can click instead of typing long text.",
	],
	examples: [
		`root = PracticeCard("OpenUI Practice", "", [
  PracticePrompt("Which complexity best describes binary search on a sorted array?"),
  PracticeOptionList([
    PracticeOption("O(log n)", "Halves the search interval at each step", false, false, 0),
    PracticeOption("O(n)", "Scans elements linearly", false, false, 1)
  ]),
  StudyCallout("Hint", "Think about how many times n can be divided by 2.", "tip")
])`,
	],
});

export interface CompilePracticeCardOptions {
	pending: PendingQuestion;
	activeTab: number;
	answers: Map<number, QuestionAnswer>;
	focusedOption: number;
	customDraft: string;
	canContinue: boolean;
	isLast: boolean;
	labels: {
		badge: string;
		placeholder: string;
		optionSelectedHint: string;
		dismiss: string;
		submit: string;
		submitNext: string;
		sourceToggle: string;
	};
}

function lit(value: string): string {
	return JSON.stringify(value);
}

/**
 * Compile KnoMi's structured `PendingQuestion` + live interaction state into a
 * declarative OpenUI Lang program parsed and rendered by `@openuidev/react-lang`.
 */
export function compilePendingQuestionToOpenUI(opts: CompilePracticeCardOptions): string {
	const { pending, activeTab, answers, focusedOption, customDraft, canContinue, isLast, labels } = opts;
	const questions: QuestionData[] = pending.params.questions;
	const current = questions[activeTab] ?? questions[0];
	if (!current) {
		return `root = PracticeCard(${lit(labels.badge)}, "", [])`;
	}

	const answer = answers.get(activeTab);
	const isMulti = current.multiSelect === true;
	const hasPreview = current.options.some((o) => Boolean(o.preview));
	const selectedLabels = new Set(
		answer?.selected ?? (answer?.kind === "option" && answer.answer ? [answer.answer] : []),
	);
	const hasOptionAnswer = answer?.kind === "option" || answer?.kind === "multi";
	const previewText = hasPreview ? current.options[focusedOption]?.preview : undefined;

	const lines: string[] = [];
	const childRefs: string[] = [];

	if (questions.length > 1) {
		const tabRefs: string[] = [];
		questions.forEach((q, idx) => {
			const ref = `tab_${idx}`;
			tabRefs.push(ref);
			lines.push(
				`${ref} = PracticeTab(${lit(q.header)}, ${idx}, ${activeTab === idx}, ${answers.has(idx)})`,
			);
		});
		lines.push(`tabs = PracticeTabs([${tabRefs.join(", ")}])`);
		childRefs.push("tabs");
	}

	lines.push(`prompt = PracticePrompt(${lit(current.question)})`);
	childRefs.push("prompt");

	const optRefs: string[] = [];
	current.options.forEach((opt, idx) => {
		const ref = `opt_${idx}`;
		optRefs.push(ref);
		lines.push(
			`${ref} = PracticeOption(${lit(opt.label)}, ${lit(opt.description ?? "")}, ${selectedLabels.has(opt.label)}, ${isMulti}, ${idx})`,
		);
	});

	const inputPlaceholder = hasOptionAnswer ? labels.optionSelectedHint : labels.placeholder;
	lines.push(`customInput = PracticeCustomInput(${lit(customDraft)}, ${lit(inputPlaceholder)}, ${hasOptionAnswer})`);

	if (previewText) {
		lines.push(`optionList = PracticeOptionList([${optRefs.join(", ")}], customInput, ${lit(previewText)})`);
	} else {
		lines.push(`optionList = PracticeOptionList([${optRefs.join(", ")}], customInput)`);
	}
	childRefs.push("optionList");

	const progress = questions.length > 1 ? `${activeTab + 1} / ${questions.length}` : "";
	const submitLabel = isLast ? labels.submit : labels.submitNext;

	lines.push(
		`root = PracticeCard(${lit(labels.badge)}, ${lit(progress)}, [${childRefs.join(", ")}], ${lit(labels.dismiss)}, ${lit(submitLabel)}, ${canContinue}, ${lit(labels.sourceToggle)})`,
	);

	return lines.join("\n");
}
