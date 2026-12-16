// OMP extension: Honcho second brain
// - injects Fabio's peer card + memory rules into the system prompt on every prompt
// - records every exchange (user prompt + final assistant reply) into Honcho, deterministically
//
// Install: ~/.omp/agent/extensions/honcho-memory/index.ts (no dependencies, no API key:
// it reuses OMP's own MCP connection to the "honcho" server and its OAuth sign-in).

import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";
// Undocumented internals: OMP's extension loader routes "@oh-my-pi/pi-coding-agent/<subpath>" to the
// host's own module copy, so MCPManager.instance() is the live manager holding the OAuth'd connection.
// Verified against @oh-my-pi/pi-coding-agent 19.4.1 source. May break on OMP upgrades.
import { MCPManager } from "@oh-my-pi/pi-coding-agent/mcp/manager";
import { callTool } from "@oh-my-pi/pi-coding-agent/mcp/client";
import { basename } from "node:path";

const SERVER = "honcho"; // name used in the active profile's mcp.json
const USER_PEER = "fabio";
// One agent peer per omp profile: this file lives in <root>/profiles/<name>/agent/extensions/honcho-memory/, so the
// profile name is read from its own path ("omp-o", "omp-cubbit"). Outside a named profile (default) it stays "omp".
const profile = /[\\/]profiles[\\/]([^\\/]+)[\\/]agent[\\/]/.exec(import.meta.dir)?.[1];
const AGENT_PEER = profile ? `omp-${profile}` : "omp";
const MAX_CHARS = 24000; // Honcho limit is 25k per message

// Call a Honcho MCP tool through OMP's authenticated connection. No retries on writes.
async function honcho(tool: string, args: Record<string, unknown>, { retryAuth = false } = {}): Promise<string> {
  const mgr = MCPManager.instance();
  if (!mgr) throw new Error("MCP manager not ready");
  let conn = await mgr.waitForConnection(SERVER);
  let res: any;
  try {
    res = await callTool(conn, tool, args);
  } catch (e: any) {
    // Expired token: reconnect re-resolves stored OAuth creds. Only safe for reads.
    if (!retryAuth) throw e;
    const fresh = await mgr.reconnectServer(SERVER);
    if (!fresh) throw e;
    res = await callTool(fresh, tool, args);
  }
  const text = (res?.content ?? []).filter((b: any) => b?.type === "text").map((b: any) => b.text).join("\n");
  if (res?.isError) throw new Error(text || `${tool} failed`);
  return text;
}

// Strip obvious secrets before anything leaves the machine.
const SECRET_PATTERNS: RegExp[] = [
  /sk-[A-Za-z0-9_-]{20,}/g,
  /gh[pousr]_[A-Za-z0-9]{30,}/g,
  /xox[abprs]-[A-Za-z0-9-]{10,}/g,
  /AKIA[0-9A-Z]{16}/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /(password|passwd|secret|token|api[_-]?key)\s*[:=]\s*\S+/gi,
];
const redact = (s: string) => SECRET_PATTERNS.reduce((acc, re) => acc.replace(re, "[REDACTED]"), s);

function textOf(msg: any): string {
  const c = msg?.content;
  if (typeof c === "string") return c;
  if (Array.isArray(c)) return c.filter((b) => b?.type === "text").map((b) => b.text).join("\n");
  return "";
}

function chunks(s: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < s.length; i += MAX_CHARS) out.push(s.slice(i, i + MAX_CHARS));
  return out.length ? out : [""];
}

export default function honchoMemory(pi: ExtensionAPI) {
  let sessionId: string | null = null;
  let session: string | null = null;
  let peerCard = "";
  let pendingPrompt = "";
  let warned = false;

  const warn = (ctx: any, msg: string) => {
    if (warned) return;
    warned = true;
    ctx?.ui?.notify?.(`Honcho: ${msg}`, "warning");
    ctx?.ui?.setStatus?.("honcho", "honcho: offline");
  };

  async function ensureSession(ctx: any) {
    if (session) return session;
    const day = new Date().toISOString().slice(0, 10);
    const project = basename(ctx?.cwd ?? process.cwd()).toLowerCase().replace(/[^a-z0-9-]/g, "-");
    const ompId = ctx?.sessionManager?.getSessionId?.() ?? crypto.randomUUID();
    // Convention: <peer>-<YYYY-MM-DD>-<short-topic>; topic = project dir + short OMP session id
    sessionId = `${AGENT_PEER}-${day}-${project}-${String(ompId).slice(0, 8)}`;
    await honcho("create_session", { session_id: sessionId });
    await honcho("add_peers_to_session", {
      session_id: sessionId,
      peers: [{ peer_id: USER_PEER, observe_me: true }, { peer_id: AGENT_PEER }],
    });
    session = sessionId;
    return session;
  }

  pi.on("session_start", async (_event, ctx) => {
    session = null; // new / resumed / forked OMP session -> new Honcho session
    warned = false;
    try {
      const raw = await honcho("get_peer_card", { peer_id: USER_PEER }, { retryAuth: true });
      try {
        const card = JSON.parse(raw);
        peerCard = Array.isArray(card) ? card.join("\n") : raw;
      } catch {
        peerCard = raw;
      }
      // Silent on success: no status-bar line, no toast. Failures still surface once per session.
    } catch (e: any) {
      warn(ctx, `can't load peer card (${e?.message ?? e}). Continuing without memory.`);
    }
  });

  pi.on("before_agent_start", async (event: any) => {
    pendingPrompt = event?.prompt ?? "";
    const rules = `
## Fabio's second brain (Honcho)
You are talking to Fabio Rapposelli. Honcho (MCP server "honcho", workspace "brain") is his long-term memory.
- Before answering anything about Fabio (his projects, people, preferences, past decisions, infra), search Honcho first:
  use honcho search / query_conclusions; use chat with reasoning_level "low" only for synthesis. Never say you don't know without searching.
- Every exchange in this session is recorded automatically by the honcho-memory extension (session ${sessionId ?? "pending"}). Do NOT call add_messages_to_session yourself.
- When you learn a durable fact (decision, preference, person, date), state it plainly in your reply as one self-contained sentence so it gets recorded.
- Never write as another peer, never delete/rename/merge anything in Honcho, never store secrets.

### Peer card
${peerCard || "(unavailable)"}
`;
    return { systemPrompt: `${event.systemPrompt ?? ""}\n${rules}` };
  });

  pi.on("agent_end", async (event: any, ctx: any) => {
    try {
      const msgs: any[] = event?.messages ?? [];
      const reply = [...msgs].reverse().find((m) => m?.role === "assistant" && textOf(m).trim());
      const userText = redact(pendingPrompt || textOf([...msgs].find((m) => m?.role === "user")));
      const agentText = redact(reply ? textOf(reply) : "");
      if (!userText.trim() && !agentText.trim()) return;

      const s = await ensureSession(ctx);
      const meta = { source: "omp", cwd: ctx?.cwd };
      const batch = [
        ...chunks(userText).filter(Boolean).map((content) => ({ peer_id: USER_PEER, content, metadata: meta })),
        ...chunks(agentText).filter(Boolean).map((content) => ({ peer_id: AGENT_PEER, content, metadata: meta })),
      ];
      await honcho("add_messages_to_session", { session_id: s, messages: batch.slice(0, 100) });
      pendingPrompt = "";
      // Silent on success: recording is the default state, not worth a status-bar line.
    } catch (e: any) {
      // No retry on purpose: a timeout may still have landed server-side.
      warn(ctx, `failed to record exchange (${e?.message ?? e}). Check ${sessionId} before resending.`);
    }
  });
}
