import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { isDefined } from "./lib/isDefined.ts";

// Mirrors the states the worktree-dashboard understands.
type SessionState = "idle" | "working" | "waiting" | "ended";

let currentState: SessionState = "idle";

function recordState({ state, ctx }: { state: SessionState; ctx: ExtensionContext }): void {
  currentState = state;
  const cwd = ctx.sessionManager.getCwd();
  let root: string | undefined;
  try {
    root = execFileSync("git", ["-C", cwd, "rev-parse", "--show-toplevel"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return;
  }
  if (!isDefined(root) || root.length === 0) return;
  const lines = [
    `id=${ctx.sessionManager.getSessionId()}`,
    `state=${state}`,
    `name=${ctx.sessionManager.getSessionName() ?? ""}`,
    `updated=${Math.floor(Date.now() / 1000)}`,
    `cwd=${cwd}`,
  ];
  try {
    writeFileSync(join(root, ".claude-session-state"), `${lines.join("\n")}\n`);
  } catch {
    // The dashboard tolerates a missing or stale file; never break the session over it.
  }
}

export default function (pi: ExtensionAPI) {
  pi.on("session_start", (_event, ctx) => recordState({ state: "idle", ctx }));
  pi.on("session_info_changed", (_event, ctx) => recordState({ state: currentState, ctx }));
  pi.on("input", (_event, ctx) => {
    recordState({ state: "working", ctx });
  });
  pi.on("before_agent_start", (_event, ctx) => {
    recordState({ state: "working", ctx });
  });
  pi.on("turn_end", (_event, ctx) => recordState({ state: "working", ctx }));
  pi.on("tool_execution_end", (_event, ctx) => recordState({ state: "working", ctx }));
  pi.on("agent_settled", (_event, ctx) => recordState({ state: "idle", ctx }));
  pi.on("session_shutdown", (_event, ctx) => recordState({ state: "ended", ctx }));
}
