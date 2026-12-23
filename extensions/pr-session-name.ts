import { execFileSync } from "node:child_process";
import {
  isBashToolResult,
  type ExtensionAPI,
  type ExtensionContext,
} from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { isDefined } from "./lib/isDefined.ts";

const MAX_TITLE = 40;

function shortenTitle({ title, max }: { title: string; max: number }): string {
  return title.length > max ? `${title.slice(0, max - 1).trimEnd()}…` : title;
}

export default function (pi: ExtensionAPI) {
  // The session name is kept short for lists and pickers; the status shows the untruncated text.
  let status: string | undefined;

  const showName = (ctx: ExtensionContext): void => {
    if (!ctx.hasUI) return;
    const label = status ?? pi.getSessionName();
    ctx.ui.setWidget(
      "session-name",
      isDefined(label) && label.length > 0
        ? (_tui, theme) =>
            new Text(
              label
                .split(/(https?:\/\/\S+)/g)
                .filter((part) => part.length > 0)
                .map((part) =>
                  /^https?:\/\//.test(part)
                    ? theme.bold(theme.fg("mdLinkUrl", part))
                    : theme.fg("text", part),
                )
                .join(""),
              0,
              0,
            )
        : undefined,
    );
  };

  pi.on("session_start", async (_event, ctx) => {
    status = undefined;
    showName(ctx);
  });
  pi.on("session_info_changed", async (_event, ctx) => showName(ctx));

  pi.on("before_agent_start", async (event, ctx) => {
    if (isDefined(pi.getSessionName()) || event.messageType !== "user") return;
    const first = event.prompt
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line.length > 0);
    if (!isDefined(first)) return;
    let head: string | undefined;
    try {
      head = execFileSync(
        "git",
        ["-C", ctx.sessionManager.getCwd(), "symbolic-ref", "--short", "-q", "HEAD"],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
      ).trim();
    } catch {
      head = undefined;
    }
    if (isDefined(head) && head.length > 0) {
      status = `${head}: ${first}`;
      pi.setSessionName(
        `${head}: ${shortenTitle({ title: first, max: Math.max(20, MAX_TITLE - head.length - 2) })}`,
      );
      return;
    }
    status = first;
    pi.setSessionName(shortenTitle({ title: first, max: MAX_TITLE }));
  });

  pi.on("tool_result", async (event, ctx) => {
    if (!isBashToolResult(event) || event.isError) return;
    const command = event.input.command;
    if (typeof command !== "string" || !/\bgh\b[\s\S]*\bpr\b[\s\S]*\bcreate\b/.test(command)) {
      return;
    }

    const match = /https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/pull\/(\d+)/.exec(
      event.content.map((part) => (part.type === "text" ? part.text : "")).join("\n"),
    );
    if (!isDefined(match)) return;

    const [url, number] = match;
    let title: string | undefined;
    try {
      title = execFileSync("gh", ["pr", "view", url, "--json", "title", "-q", ".title"], {
        cwd: ctx.sessionManager.getCwd(),
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 10_000,
      }).trim();
    } catch {
      title = undefined;
    }
    const name =
      isDefined(title) && title.length > 0
        ? `#${number} ${shortenTitle({ title, max: MAX_TITLE })}`
        : `#${number}`;
    status = isDefined(title) && title.length > 0 ? `${url} ${title}` : url;
    pi.setSessionName(name);
    ctx.ui.notify(`Session named: ${name}`, "info");
  });
}
