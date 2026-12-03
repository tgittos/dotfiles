import { test } from "node:test";
import assert from "node:assert/strict";
import { LiveTracker, buildBtwRequest, parseAnswer, parseConfig, renderMessage, type Msg } from "./context.ts";

const a = (text: string, timestamp: number): Msg => ({ role: "assistant", content: [{ type: "text", text }], timestamp });

test("tracks partial then finished", () => {
	const t = new LiveTracker();
	const a1 = a("hi", 1);
	t.messageUpdate(a1);
	assert.equal(t.partial, a1);
	t.messageEnd(a1);
	assert.equal(t.partial, undefined);
	assert.deepEqual(t.finished, [a1]);
});

test("tracks running tools", () => {
	const t = new LiveTracker();
	t.toolStart("t1", "bash", { command: "ls" }, 1000);
	assert.deepEqual(t.running.get("t1"), { name: "bash", args: { command: "ls" }, startedAt: 1000 });
	t.toolEnd("t1");
	assert.equal(t.running.size, 0);
});

test("agentStart and agentEnd reset", () => {
	for (const reset of ["agentStart", "agentEnd"] as const) {
		const t = new LiveTracker();
		t.messageUpdate(a("p", 1));
		t.messageEnd(a("f", 2));
		t.messageUpdate(a("p2", 3));
		t.toolStart("t1", "bash", {}, 0);
		t[reset]();
		assert.equal(t.partial, undefined);
		assert.deepEqual(t.finished, []);
		assert.equal(t.running.size, 0);
	}
});

const u = (text: string, timestamp: number): Msg => ({ role: "user", content: text, timestamp });
const tr = (text: string, timestamp: number): Msg => ({ role: "toolResult", toolName: "bash", content: [{ type: "text", text }], timestamp });
const req = (over: Partial<Parameters<typeof buildBtwRequest>[0]>) =>
	buildBtwRequest({
		sessionSystemPrompt: "You are pi.",
		branch: [],
		live: new LiveTracker(),
		question: "what are you doing?",
		tokenBudget: 16000,
		now: 10_000,
		isIdle: true,
		canSetTabTitle: false,
		...over,
	});
const count = (hay: string, needle: string) => hay.split(needle).length - 1;

test("renderMessage formats tool calls and truncates results", () => {
	const call: Msg = { role: "assistant", content: [{ type: "toolCall", id: "1", name: "bash", arguments: { command: "ls" } }], timestamp: 1 };
	assert.ok(renderMessage(call).includes('[tool call] bash {"command":"ls"}'));
	const out = renderMessage(tr("x".repeat(5000), 2));
	assert.ok(out.length < 2100);
	assert.ok(out.endsWith("…[truncated]"));
});

test("dedupes finished-but-unpersisted message", () => {
	const live = new LiveTracker();
	live.messageEnd(a("alpha-one", 2));
	live.messageEnd(a("alpha-two", 3));
	const { userText } = req({ branch: [u("hello", 1), a("alpha-one", 2)], live, isIdle: false });
	assert.equal(count(userText, "alpha-one"), 1);
	assert.equal(count(userText, "alpha-two"), 1);
});

test("respects budget and keeps newest", () => {
	const big = "y".repeat(1_000_000);
	const branch = [tr(big, 1), tr(big, 2), tr(big, 3), tr(big, 4), a("latest step", 5)];
	const { userText } = req({ branch, tokenBudget: 1000 });
	assert.ok(Math.ceil(userText.length / 4) <= 1000 + 200);
	assert.ok(userText.includes("latest step"));
	assert.ok(userText.includes("earlier messages omitted"));
});

test("empty idle session", () => {
	const { userText } = req({});
	assert.ok(userText.includes("[no activity yet]"));
	assert.ok(!userText.includes("<in_progress>"));
});

test("includes live state", () => {
	const live = new LiveTracker();
	live.messageUpdate(a("editing mailer", 1));
	live.toolStart("t1", "bash", { command: "rspec" }, 5000);
	const { userText } = req({ live, isIdle: false, now: 10_000 });
	for (const s of ["<in_progress>", "editing mailer", "[running tool] bash", "(5s)"]) assert.ok(userText.includes(s), s);
	assert.ok(userText.endsWith("Question: what are you doing?"));
});

test("tab title prompt only when allowed", () => {
	assert.ok(!req({ canSetTabTitle: false }).systemPrompt.includes("TAB_TITLE"));
	assert.ok(req({ canSetTabTitle: true }).systemPrompt.includes("TAB_TITLE"));
});

test("parseAnswer", () => {
	assert.deepEqual(parseAnswer('Renamed.\nTAB_TITLE: "Stagger vendor contacts"'), { answer: "Renamed.", tabTitle: "Stagger vendor contacts" });
	assert.equal(parseAnswer("ok\nTAB_TITLE: " + "z".repeat(60)).tabTitle, "z".repeat(40));
	assert.deepEqual(parseAnswer("just an answer"), { answer: "just an answer" });
	assert.deepEqual(parseAnswer("TAB_TITLE:   "), { answer: "" });
});

test("parseConfig", () => {
	assert.deepEqual(parseConfig({}), { tokenBudget: 16000 });
	assert.deepEqual(parseConfig({ model: "openrouter/anthropic/claude-x", tokenBudget: 8000 }), {
		model: { provider: "openrouter", id: "anthropic/claude-x" },
		tokenBudget: 8000,
	});
	assert.deepEqual(parseConfig({ model: 3, tokenBudget: -1 }), { tokenBudget: 16000 });
	assert.deepEqual(parseConfig(null), { tokenBudget: 16000 });
});

test("dedupe survives same-millisecond and out-of-order timestamps", () => {
	const live = new LiveTracker();
	live.messageEnd(a("persisted-one", 5));
	live.messageEnd(tr("same-ms-result", 5));
	live.messageEnd(a("older-ts-unsaved", 3));
	const { userText } = req({ branch: [u("go", 1), a("persisted-one", 5)], live, isIdle: false });
	assert.equal(count(userText, "persisted-one"), 1);
	assert.equal(count(userText, "same-ms-result"), 1);
	assert.equal(count(userText, "older-ts-unsaved"), 1);
});
