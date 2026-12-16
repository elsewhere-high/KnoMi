// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createParser } from "@openuidev/react-lang";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { PendingQuestion } from "../../types/chat.js";

const submitMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const dismissMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string, fallback?: string) => {
			const map: Record<string, string> = {
				"question.openuiBadge": "OpenUI Practice",
				"question.typeSomething": "Type something…",
				"question.optionSelectedHint": "Option selected; deselect to enter custom text",
				"question.chatAboutThis": "Chat about this",
				"question.submit": "Submit",
				"question.submitNext": "Next",
				"question.showOpenuiSource": "View OpenUI",
				"question.hideOpenuiSource": "Hide OpenUI",
			};
			return map[key] ?? fallback ?? key;
		},
	}),
}));

vi.mock("../../stores/chat-store.js", () => ({
	chatStore: {
		submitQuestionResponse: submitMock,
		dismissQuestion: dismissMock,
	},
}));

import { QuestionDialog } from "../QuestionDialog.js";
import { compilePendingQuestionToOpenUI, knomiOpenUiLibrary } from "./practice-library.js";

beforeAll(() => {
	if (typeof globalThis.ResizeObserver === "undefined") {
		globalThis.ResizeObserver = class {
			observe() {}
			unobserve() {}
			disconnect() {}
		};
	}
});

afterEach(() => {
	cleanup();
	submitMock.mockClear();
	dismissMock.mockClear();
});

const samplePending: PendingQuestion = {
	questionId: "q-openui-1",
	params: {
		questions: [
			{
				header: "Q1",
				question: "Which structure enables O(log n) lookup in a sorted array?",
				options: [
					{ label: "Binary search", description: "Divides the search range in half" },
					{ label: "Linear scan", description: "Checks elements one by one" },
				],
			},
		],
	},
};

describe("KnoMi OpenUI practice library", () => {
	it("compiles PendingQuestion into valid OpenUI Lang with zero parser errors", () => {
		const code = compilePendingQuestionToOpenUI({
			pending: samplePending,
			activeTab: 0,
			answers: new Map(),
			focusedOption: 0,
			customDraft: "",
			canContinue: false,
			isLast: true,
			labels: {
				badge: "OpenUI Practice",
				placeholder: "Type something…",
				optionSelectedHint: "Option selected",
				dismiss: "Chat about this",
				submit: "Submit",
				submitNext: "Next",
				sourceToggle: "View OpenUI",
			},
		});

		const parser = createParser(knomiOpenUiLibrary.toJSONSchema(), knomiOpenUiLibrary.root);
		const parsed = parser.parse(code);
		expect(parsed.meta.errors).toEqual([]);
		expect(parsed.root).not.toBeNull();
	});

	it("renders interactive practice options via OpenUI Renderer and submits user choice", () => {
		const { container } = render(<QuestionDialog pending={samplePending} />);

		expect(screen.getByText("OpenUI Practice")).toBeTruthy();
		const optionBtn = container.querySelector('markdown-block[content="Binary search"]')?.closest("button");
		expect(optionBtn).toBeTruthy();
		fireEvent.click(optionBtn!);

		const submitBtn = screen.getByRole("button", { name: "Submit" });
		expect((submitBtn as HTMLButtonElement).disabled).toBe(false);
		fireEvent.click(submitBtn);

		expect(submitMock).toHaveBeenCalledTimes(1);
		expect(submitMock).toHaveBeenCalledWith("q-openui-1", {
			answers: [
				{
					questionIndex: 0,
					question: "Which structure enables O(log n) lookup in a sorted array?",
					kind: "option",
					answer: "Binary search",
					preview: undefined,
				},
			],
			cancelled: false,
		});
	});
});
