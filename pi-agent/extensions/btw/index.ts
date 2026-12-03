/**
 * /btw <question> — ask a side question about the running session.
 *
 * Answers from recent history plus live in-flight state using one tool-less model call.
 * Never writes to the session or steers the run. Inside herdr, the model may rename the
 * tab when asked, via a `TAB_TITLE:` marker line that this extension applies.
 */

import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { getMarkdownTheme } from "@earendil-works/pi-coding-agent";
import { Container, Markdown, matchesKey, Text, truncateToWidth } from "@earendil-works/pi-tui";
import { type BtwConfig, buildBtwRequest, LiveTracker, type Msg, parseAnswer, parseConfig } from "./context.ts";

type Outcome = { ok: true; answer: string; tabTitle?: string } | { ok: false; error: string };

function loadConfig(): BtwConfig {
	try {
		return parseConfig(JSON.parse(readFileSync(join(homedir(), ".pi", "agent", "btw.json"), "utf8")));
	} catch {
		return parseConfig(undefined);
	}
}

const canSetTabTitle = () => process.env.HERDR_ENV === "1" && !!process.env.HERDR_TAB_ID;

function renameTab(title: string): Promise<string | undefined> {
	return new Promise((resolve) => {
		execFile(
			process.env.HERDR_BIN_PATH || "herdr",
			["tab", "rename", process.env.HERDR_TAB_ID!, title],
			{ timeout: 5000 },
			(err, _stdout, stderr) => {
				if (!err) return resolve(undefined);
				resolve((String(stderr).split("\n")[0] || err.message).trim());
			},
		);
	});
}

function resolveModel(ctx: ExtensionCommandContext, config: BtwConfig) {
	if (config.model) {
		const { provider, id } = config.model;
		const m = ctx.modelRegistry.find(provider, id);
		if (m && ctx.modelRegistry.hasConfiguredAuth(m)) return m;
		ctx.ui.notify(`btw: ${provider}/${id} unavailable, using session model`, "warning");
	}
	return ctx.model;
}

export default function (pi: ExtensionAPI) {
	const live = new LiveTracker();

	pi.on("agent_start", async () => live.agentStart());
	pi.on("agent_end", async () => live.agentEnd());
	pi.on("message_update", async (event) => {
		if (event.message.role === "assistant") live.messageUpdate(event.message as Msg);
	});
	pi.on("message_end", async (event) => {
		live.messageEnd(event.message as Msg);
	});
	pi.on("tool_execution_start", async (event) => {
		live.toolStart(event.toolCallId, event.toolName, event.args, Date.now());
	});
	pi.on("tool_execution_end", async (event) => live.toolEnd(event.toolCallId));

	pi.registerCommand("btw", {
		description: "Ask a side question about the running session",
		handler: async (args, ctx) => {
			const question = args.trim();
			if (!question) {
				ctx.ui.notify("Usage: /btw <question>", "warning");
				return;
			}
			const config = loadConfig();
			const model = resolveModel(ctx, config);
			if (!model) {
				ctx.ui.notify("btw: no model selected", "error");
				return;
			}

			const branch = ctx.sessionManager
				.getBranch()
				.filter((e) => e.type === "message")
				.map((e) => (e as { message: Msg }).message);
			const tabOk = canSetTabTitle();
			const { systemPrompt, userText } = buildBtwRequest({
				sessionSystemPrompt: ctx.getSystemPrompt(),
				branch,
				live,
				question,
				tokenBudget: config.tokenBudget,
				now: Date.now(),
				isIdle: ctx.isIdle(),
				canSetTabTitle: tabOk,
			});

			const abort = new AbortController();
			const ask = async (): Promise<Outcome> => {
				try {
					const res = await ctx.modelRegistry.complete(
						model,
						{ systemPrompt, messages: [{ role: "user", content: [{ type: "text", text: userText }], timestamp: Date.now() }] },
						{ signal: abort.signal, cacheRetention: "none" },
					);
					if (res.stopReason === "error") return { ok: false, error: res.errorMessage ?? "model error" };
					const text = res.content
						.filter((c): c is { type: "text"; text: string } => c.type === "text")
						.map((c) => c.text)
						.join("\n");
					const parsed = parseAnswer(text);
					return { ok: true, answer: parsed.answer, tabTitle: tabOk ? parsed.tabTitle : undefined };
				} catch (e) {
					return { ok: false, error: e instanceof Error ? e.message : String(e) };
				}
			};
			// Applies the rename (if any) and returns the status line to show.
			const applyTitle = async (o: Outcome): Promise<string | undefined> => {
				if (!o.ok || !o.tabTitle || abort.signal.aborted) return undefined;
				const err = await renameTab(o.tabTitle);
				return err ? `tab rename failed: ${err}` : `tab → "${o.tabTitle}"`;
			};

			if (ctx.mode !== "tui") {
				const o = await ask();
				if (!o.ok) return ctx.ui.notify(`btw: ${o.error}`, "error");
				const status = await applyTitle(o);
				ctx.ui.notify(status ? `${o.answer}\n${status}` : o.answer, "info");
				return;
			}

			await ctx.ui.custom<void>(
				(tui, theme, _kb, done) => {
					let closed = false;
					const body = new Container();
					body.addChild(new Text(theme.fg("dim", "thinking…"), 1, 0));

					const container = new Container();
					container.addChild(new Text(theme.fg("accent", theme.bold(`btw · ${model.id}`)), 1, 0));
					container.addChild(new Text(theme.fg("muted", `Q: ${question}`), 1, 0));
					container.addChild(body);
					container.addChild(new Text(theme.fg("dim", "esc close"), 1, 0));

					// Full rounded box: side borders make the answer readable over the chat behind it.
					const edge = (s: string) => theme.fg("accent", s);
					const renderBoxed = (width: number) => {
						const inner = Math.max(1, width - 2);
						const rows = container.render(inner).map((l) => edge("│") + truncateToWidth(l, inner, "", true) + edge("│"));
						return [edge(`╭${"─".repeat(inner)}╮`), ...rows, edge(`╰${"─".repeat(inner)}╯`)];
					};

					// Must never reject: an unhandled rejection here would take down pi.
					ask()
						.then(async (o) => {
						if (closed) return;
						body.clear();
						if (!o.ok) {
							body.addChild(new Text(theme.fg("error", o.error), 1, 1));
						} else {
							body.addChild(new Markdown(o.answer || "_(no answer)_", 1, 1, getMarkdownTheme()));
							const status = await applyTitle(o);
							if (closed) return;
							if (status) body.addChild(new Text(theme.fg("dim", status), 1, 0));
						}
						container.invalidate();
						tui.requestRender();
						})
						.catch(() => {});

					return {
						render: renderBoxed,
						invalidate: () => container.invalidate(),
						handleInput: (data: string) => {
							if (matchesKey(data, "escape") || matchesKey(data, "enter")) {
								closed = true;
								abort.abort();
								done(undefined);
							}
						},
					};
				},
				{ overlay: true, overlayOptions: { anchor: "center", width: "70%" } },
			);
		},
	});
}
