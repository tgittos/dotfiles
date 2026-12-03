// Pure helpers for /btw. No runtime imports so `node --test` can run this directly.

export type Block =
	| { type: "text"; text: string }
	| { type: "thinking"; thinking: string }
	| { type: "toolCall"; id: string; name: string; arguments: unknown }
	| { type: "image" };

export type Msg =
	| { role: "user"; content: string | Block[]; timestamp: number }
	| { role: "assistant"; content: Block[]; timestamp: number }
	| { role: "toolResult"; toolName: string; content: Block[]; isError?: boolean; timestamp: number };

export type RunningTool = { name: string; args: unknown; startedAt: number };

/** Tracks the in-flight state of the current agent run from pi events. */
export class LiveTracker {
	partial: Msg | undefined;
	finished: Msg[] = [];
	running = new Map<string, RunningTool>();

	agentStart(): void {
		this.reset();
	}
	agentEnd(): void {
		this.reset();
	}
	messageUpdate(m: Msg): void {
		this.partial = m;
	}
	messageEnd(m: Msg): void {
		this.finished.push(m);
		this.partial = undefined;
	}
	toolStart(id: string, name: string, args: unknown, now: number): void {
		this.running.set(id, { name, args, startedAt: now });
	}
	toolEnd(id: string): void {
		this.running.delete(id);
	}
	private reset(): void {
		this.partial = undefined;
		this.finished = [];
		this.running.clear();
	}
}

const TOOL_RESULT_CHARS = 2000;
const TOOL_ARGS_CHARS = 500;
const TITLE_CHARS = 40;
const DEFAULT_BUDGET = 16000;
const TRUNC = "…[truncated]";


function trunc(s: string, max: number): string {
	if (s.length <= max) return s;
	return s.slice(0, Math.max(0, max - TRUNC.length)) + TRUNC;
}

function json(v: unknown): string {
	try {
		return JSON.stringify(v) ?? "";
	} catch {
		return String(v);
	}
}

function blockText(b: Block): string {
	if (b?.type === "text") return b.text;
	if (b?.type === "image") return "[image]";
	return "";
}

export function renderMessage(m: Msg): string {
	if (m.role === "user") {
		const text = typeof m.content === "string" ? m.content : m.content.map(blockText).filter(Boolean).join("\n");
		return `[user] ${text}`;
	}
	if (m.role === "assistant") {
		const parts: string[] = [];
		for (const b of m.content ?? []) {
			if (b?.type === "text" && b.text.trim()) parts.push(`[assistant] ${b.text}`);
			else if (b?.type === "thinking" && b.thinking.trim()) parts.push(`[assistant thinking] ${b.thinking}`);
			else if (b?.type === "toolCall") parts.push(`[tool call] ${b.name} ${trunc(json(b.arguments), TOOL_ARGS_CHARS)}`);
		}
		return parts.join("\n");
	}
	if (m.role === "toolResult") {
		const text = (m.content ?? []).map(blockText).filter(Boolean).join("\n");
		return trunc(`[tool result ${m.toolName}${m.isError ? " (error)" : ""}] ${text}`, TOOL_RESULT_CHARS + 40);
	}
	return "";
}

const BASE_PROMPT =
	"You are answering a side question about another AI coding agent's session, on that agent's behalf. Speak as the agent, in the first person (\"I'm running the tests…\"). Use only the transcript and in-progress state provided. If the answer isn't there, say you can't see that far back. Be brief: 1–4 sentences unless asked for detail. You have no tools and cannot take actions.";
const TAB_PROMPT =
	"One exception: if, and only if, the user asks you to set or rename the terminal tab title, end your answer with a final line exactly `TAB_TITLE: <title>` (max 40 characters, no quotes). Never emit that line otherwise.";

export type BtwRequestInput = {
	sessionSystemPrompt: string;
	branch: Msg[];
	live: LiveTracker;
	question: string;
	tokenBudget: number;
	now: number;
	isIdle: boolean;
	canSetTabTitle: boolean;
};

export function buildBtwRequest(input: BtwRequestInput): { systemPrompt: string; userText: string } {
	const { branch, live, tokenBudget: budget, now } = input;
	const charsFor = (t: number) => Math.floor(t * 4);

	// 1. Merge persisted history with messages finished in this run but not yet persisted.
	// Match by content, not "newer than": timestamps can collide or arrive out of order.
	const key = (m: Msg) => `${m.role}|${m.timestamp}|${renderMessage(m).slice(0, 300)}`;
	const minLiveTs = live.finished.reduce((mn, m) => Math.min(mn, m.timestamp ?? 0), Infinity);
	const seen = new Set(branch.filter((m) => (m.timestamp ?? 0) >= minLiveTs).map(key));
	const msgs = [...branch, ...live.finished.filter((m) => !seen.has(key(m)))];

	// 2. Live section.
	let liveSection = "";
	if (!input.isIdle || live.partial || live.running.size > 0) {
		const lines: string[] = [];
		if (live.partial) lines.push(renderMessage(live.partial));
		for (const t of live.running.values()) {
			const secs = Math.max(0, Math.round((now - t.startedAt) / 1000));
			lines.push(`[running tool] ${t.name} ${trunc(json(t.args), TOOL_ARGS_CHARS)} (${secs}s)`);
		}
		if (lines.length === 0) lines.push("(between steps)");
		liveSection = `\n\n<in_progress>\n${trunc(lines.join("\n"), charsFor(budget * 0.25))}\n</in_progress>`;
	}

	// 3. Session system prompt.
	const sysSection = `<session_system_prompt>\n${trunc(input.sessionSystemPrompt ?? "", charsFor(budget * 0.15))}\n</session_system_prompt>\n\n`;
	const questionSection = `\n\nQuestion: ${input.question}`;

	// 4. Transcript, newest first, within remaining budget.
	let remaining = charsFor(budget) - sysSection.length - liveSection.length - questionSection.length - 40;
	const kept: string[] = [];
	let i = msgs.length - 1;
	for (; i >= 0; i--) {
		const block = renderMessage(msgs[i]);
		if (!block) continue;
		if (block.length + 2 > remaining) break;
		kept.unshift(block);
		remaining -= block.length + 2;
	}
	const omitted = msgs.slice(0, i + 1).filter((m) => renderMessage(m)).length;
	if (omitted > 0) kept.unshift(`[… ${omitted} earlier messages omitted]`);
	if (kept.length === 0) kept.push("[no activity yet]");

	const userText = `${sysSection}<transcript>\n${kept.join("\n\n")}\n</transcript>${liveSection}${questionSection}`;
	const systemPrompt = input.canSetTabTitle ? `${BASE_PROMPT}\n\n${TAB_PROMPT}` : BASE_PROMPT;
	return { systemPrompt, userText };
}

const TITLE_LINE = /^\s*TAB_TITLE:\s*(.*)$/;

export function parseAnswer(text: string): { answer: string; tabTitle?: string } {
	let tabTitle: string | undefined;
	const kept: string[] = [];
	for (const line of text.split("\n")) {
		const m = TITLE_LINE.exec(line);
		if (!m) {
			kept.push(line);
			continue;
		}
		const t = m[1].trim().replace(/^["'`“”‘’]+|["'`“”‘’]+$/g, "").trim();
		if (t) tabTitle = t.slice(0, TITLE_CHARS);
	}
	const answer = kept.join("\n").trim();
	return tabTitle ? { answer, tabTitle } : { answer };
}

export type BtwConfig = { model?: { provider: string; id: string }; tokenBudget: number };

export function parseConfig(raw: unknown): BtwConfig {
	const cfg: BtwConfig = { tokenBudget: DEFAULT_BUDGET };
	if (!raw || typeof raw !== "object") return cfg;
	const r = raw as Record<string, unknown>;
	if (typeof r.model === "string") {
		const slash = r.model.indexOf("/");
		if (slash > 0 && slash < r.model.length - 1) {
			cfg.model = { provider: r.model.slice(0, slash), id: r.model.slice(slash + 1) };
		}
	}
	if (typeof r.tokenBudget === "number" && Number.isFinite(r.tokenBudget) && r.tokenBudget > 0) {
		cfg.tokenBudget = Math.floor(r.tokenBudget);
	}
	return cfg.model ? { model: cfg.model, tokenBudget: cfg.tokenBudget } : cfg;
}
