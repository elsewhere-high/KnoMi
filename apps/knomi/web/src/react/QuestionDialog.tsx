import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "motion/react";
import { Renderer } from "@openuidev/react-lang";
import type { PendingQuestion, QuestionAnswer, QuestionnaireResult } from "../types/chat.js";
import { chatStore } from "../stores/chat-store.js";
import { AnsweredQuestionCard } from "./chat/AnsweredQuestionCard.js";
import { compilePendingQuestionToOpenUI, knomiOpenUiLibrary } from "./openui/practice-library.js";

// Re-exported so existing import sites keep working; the component itself
// lives in the pure chat/ module (no store/api imports allowed there).
export { AnsweredQuestionCard };

export function QuestionDialog({ pending }: { pending: PendingQuestion }) {
	const { t } = useTranslation();
	const { questionId, params } = pending;
	const questions = params.questions;
	const [activeTab, setActiveTab] = useState(0);
	const [answers, setAnswers] = useState<Map<number, QuestionAnswer>>(new Map());
	const [focusedOptions, setFocusedOptions] = useState<number[]>(questions.map(() => 0));
	// 每个 tab 的自定义文字草稿，提升到外层避免切换 tab 丢失
	const [customDrafts, setCustomDrafts] = useState<Map<number, string>>(new Map());
	const [showSource, setShowSource] = useState(false);

	// Keep the card at its tallest observed height across question tabs.
	// The dialog sits at the bottom of the conversation, so any height change
	// (switching to a taller/shorter question, hovering preview options)
	// triggers the stick-to-bottom pin and visibly shifts the viewport
	// mid-interaction — the same mechanism as the streaming-bubble watermark.
	const heightWatermarkRef = useRef(0);
	const cardObserverRef = useRef<ResizeObserver | null>(null);
	const cardRef = useCallback((el: HTMLDivElement | null) => {
		cardObserverRef.current?.disconnect();
		cardObserverRef.current = null;
		if (!el) return;
		heightWatermarkRef.current = 0;
		el.style.minHeight = "";
		const observer = new ResizeObserver(() => {
			const height = el.offsetHeight;
			if (height > heightWatermarkRef.current) heightWatermarkRef.current = height;
			const minHeight = `${heightWatermarkRef.current}px`;
			if (el.style.minHeight !== minHeight) el.style.minHeight = minHeight;
		});
		observer.observe(el);
		cardObserverRef.current = observer;
	}, []);

	const handleAnswer = useCallback((a: QuestionAnswer) => {
		setAnswers((prev) => {
			const next = new Map(prev);
			// custom/option 答案被撤回（answer 为 null）视为未答，移出 Map。
			// 否则 allAnswered 会把空答案误判为已答。
			if ((a.kind === "custom" || a.kind === "option") && a.answer === null) {
				next.delete(a.questionIndex);
			} else if (a.kind === "multi" && (!a.selected || a.selected.length === 0)) {
				next.delete(a.questionIndex);
			} else {
				next.set(a.questionIndex, a);
			}
			return next;
		});
	}, []);

	const handleDismiss = useCallback(() => {
		void chatStore.dismissQuestion(questionId);
	}, [questionId]);

	const isLast = activeTab === questions.length - 1;
	// 中间题只需当前题有答案；最后一题提交前必须完成全部题目。
	const currentAnswered = answers.has(activeTab);
	const canContinue = currentAnswered && (!isLast || answers.size === questions.length);

	const handleSubmitOrNext = useCallback(() => {
		if (!canContinue) return;
		if (isLast) {
			const result: QuestionnaireResult = {
				answers: Array.from(answers.values()),
				cancelled: false,
			};
			void chatStore.submitQuestionResponse(questionId, result);
		} else {
			setActiveTab((prev) => Math.min(prev + 1, questions.length - 1));
		}
	}, [questionId, answers, canContinue, isLast, questions.length]);

	const setFocusedForTab = useCallback((tab: number, optionIdx: number) => {
		setFocusedOptions((prev) => {
			const next = [...prev];
			next[tab] = optionIdx;
			return next;
		});
	}, []);

	const setCustomDraftForTab = useCallback((tab: number, text: string) => {
		setCustomDrafts((prev) => {
			const next = new Map(prev);
			next.set(tab, text);
			return next;
		});
	}, []);

	const currentQuestion = questions[activeTab];
	const currentCustomDraft = customDrafts.get(activeTab) ?? "";

	const handleOptionSelect = useCallback(
		(label: string) => {
			if (!currentQuestion) return;
			const answer = answers.get(activeTab);
			const isMulti = currentQuestion.multiSelect === true;
			const selectedLabels = new Set(
				answer?.selected ?? (answer?.kind === "option" && answer.answer ? [answer.answer] : []),
			);
			const customAnswer = currentCustomDraft.trim();

			if (isMulti) {
				const next = new Set(selectedLabels);
				if (next.has(label)) next.delete(label);
				else next.add(label);
				if (next.size === 0) {
					if (customAnswer) {
						handleAnswer({ questionIndex: activeTab, question: currentQuestion.question, kind: "custom", answer: customAnswer });
					} else {
						handleAnswer({ questionIndex: activeTab, question: currentQuestion.question, kind: "multi", answer: null, selected: [] });
					}
				} else {
					handleAnswer({
						questionIndex: activeTab,
						question: currentQuestion.question,
						kind: "multi",
						answer: null,
						selected: Array.from(next),
					});
				}
			} else if (selectedLabels.has(label)) {
				if (customAnswer) {
					handleAnswer({ questionIndex: activeTab, question: currentQuestion.question, kind: "custom", answer: customAnswer });
				} else {
					handleAnswer({ questionIndex: activeTab, question: currentQuestion.question, kind: "option", answer: null });
				}
			} else {
				handleAnswer({
					questionIndex: activeTab,
					question: currentQuestion.question,
					kind: "option",
					answer: label,
					preview: currentQuestion.options.find((o) => o.label === label)?.preview,
				});
			}
		},
		[activeTab, answers, currentCustomDraft, currentQuestion, handleAnswer],
	);

	const handleCustomDraftChange = useCallback(
		(text: string) => {
			if (!currentQuestion) return;
			setCustomDraftForTab(activeTab, text);
			const answer = answers.get(activeTab);
			const hasOptionAnswer = answer?.kind === "option" || answer?.kind === "multi";
			if (hasOptionAnswer) return;
			const trimmed = text.trim();
			if (trimmed) {
				handleAnswer({ questionIndex: activeTab, question: currentQuestion.question, kind: "custom", answer: trimmed });
			} else if (answer?.kind === "custom") {
				handleAnswer({ questionIndex: activeTab, question: currentQuestion.question, kind: "custom", answer: null });
			}
		},
		[activeTab, answers, currentQuestion, handleAnswer, setCustomDraftForTab],
	);

	const openuiSource = useMemo(
		() =>
			compilePendingQuestionToOpenUI({
				pending,
				activeTab,
				answers,
				focusedOption: focusedOptions[activeTab] ?? 0,
				customDraft: currentCustomDraft,
				canContinue,
				isLast,
				labels: {
					badge: t("question.openuiBadge", "OpenUI 练习卡"),
					placeholder: t("question.typeSomething"),
					optionSelectedHint: t("question.optionSelectedHint"),
					dismiss: t("question.chatAboutThis"),
					submit: t("question.submit"),
					submitNext: t("question.submitNext"),
					sourceToggle: showSource
						? t("question.hideOpenuiSource", "隐藏 OpenUI")
						: t("question.showOpenuiSource", "查看 OpenUI"),
				},
			}),
		[pending, activeTab, answers, focusedOptions, currentCustomDraft, canContinue, isLast, t, showSource],
	);

	const handleOpenUiAction = useCallback(
		(event: { type?: string; params?: Record<string, unknown> }) => {
			switch (event.type) {
				case "select_tab": {
					const idx = Number(event.params?.index);
					if (Number.isInteger(idx) && idx >= 0 && idx < questions.length) {
						setActiveTab(idx);
					}
					break;
				}
				case "select_option": {
					const label = event.params?.label;
					if (typeof label === "string") {
						handleOptionSelect(label);
					}
					break;
				}
				case "focus_option": {
					const idx = Number(event.params?.index);
					if (Number.isInteger(idx) && idx >= 0) {
						setFocusedForTab(activeTab, idx);
					}
					break;
				}
				case "custom_draft": {
					const text = event.params?.text;
					if (typeof text === "string") {
						handleCustomDraftChange(text);
					}
					break;
				}
				case "submit":
					handleSubmitOrNext();
					break;
				case "dismiss":
					handleDismiss();
					break;
				case "toggle_source":
					setShowSource((prev) => !prev);
					break;
				default:
					break;
			}
		},
		[activeTab, handleCustomDraftChange, handleDismiss, handleOptionSelect, handleSubmitOrNext, questions.length, setFocusedForTab],
	);

	return (
		<motion.div
			className="flex justify-start"
			initial={{ opacity: 0, y: 16 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: 0.3, ease: "easeOut" }}
		>
			<div ref={cardRef} className="w-full max-w-[36.5rem] rounded-lg border border-[var(--knomi-accent-soft)] bg-[var(--knomi-surface)] px-4 py-3 shadow-sm">
				<Renderer
					response={openuiSource}
					library={knomiOpenUiLibrary}
					isStreaming={false}
					onAction={handleOpenUiAction}
				/>
				{showSource ? (
					<pre className="mt-3 overflow-x-auto rounded-md border border-[var(--knomi-border)] bg-[var(--knomi-surface-muted)] p-2.5 font-mono text-xs text-[var(--knomi-text)]">
						{openuiSource}
					</pre>
				) : null}
			</div>
		</motion.div>
	);
}
