// OMP extension: Honcho second brain
// - injects Fabio's peer card + memory rules into the system prompt on every prompt
// - records every exchange (what a person typed + the final assistant reply) into Honcho, deterministically
// - does nothing in subagent sessions: what agents tell each other is not something Fabio said
//
// Install: ~/.omp/agent/extensions/honcho-memory/index.ts (no dependencies, no API key:
// it reuses OMP's own MCP connection to the "honcho" server and its OAuth sign-in).

import type { AgentEndEvent, ExtensionAPI, ExtensionContext } from "@oh-my-pi/pi-coding-agent";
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
  let cardLoaded = false; // an empty card is still a loaded one: don't ask again before every prompt
  let warned = false;
  let since = Date.now(); // older messages are history: recorded when they were new, or before this extension was there
  const seen = new Set<string>();

  // OMP loads extensions again in every subagent session.
  const isSub = (ctx: ExtensionContext) => ctx.agent?.kind === "sub";

  // Status-bar segment: a nerd-font database glyph coloured by state, then how many exchanges were recorded this session
  // ("login" when the OAuth sign-in is missing or expired, "!" on any other failure). omp draws it inside the status
  // line only if the profile's statusLine lists the `status` segment (see personal/honcho/statusline.yml); otherwise it
  // falls back to a footer row.
  type State = "connecting" | "ready" | "recording" | "error" | "login";
  const SGR: Record<State, string> = { connecting: "2", ready: "32", recording: "33", error: "31", login: "31" };
  const GLYPH = "\uF1C0"; // nf-fa-database
  let state: State = "connecting";
  let recorded = 0;
  type StatusUi = { setStatus?: (key: string, text: string | undefined) => void };
  let ui: StatusUi | undefined;
  const paint = () => {
    const tail = state === "login" ? " login" : state === "error" ? " !" : recorded > 0 ? ` ${recorded}` : "";
    ui?.setStatus?.("honcho", `\x1b[${SGR[state]}m${GLYPH}${tail}\x1b[0m`);
  };
  const setState = (next: State, ctx?: { ui?: StatusUi }) => {
    state = next;
    ui = ctx?.ui ?? ui;
    paint();
  };
  // MCP errors are not always `instanceof Error` here, so read `message` structurally.
  const messageOf = (e: unknown): string => (typeof e === "object" && e !== null && "message" in e ? String(e.message) : String(e));
  // Unauthorised vs any other failure, for the colour and the "login" hint.
  const failure = (e: unknown): State => (/401|invalid_token|unauthori[sz]ed|not authenticated/i.test(messageOf(e)) ? "login" : "error");

  const warn = (ctx: any, msg: string) => {
    if (warned) return;
    warned = true;
    ctx?.ui?.notify?.(`Honcho: ${msg}`, "warning");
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
      // The agent's replies give Fabio's their meaning; Honcho needn't build a profile of the agent.
      peers: [{ peer_id: USER_PEER, observe_me: true }, { peer_id: AGENT_PEER, observe_me: false }],
    });
    session = sessionId;
    return session;
  }

  // At session_start the MCP manager has not loaded its servers yet ("the server is not configured in this session"),
  // so a first failure of that kind is retried for a while before it counts as one.
  const notReadyYet = (e: unknown) => /not configured in this session|manager not ready/i.test(messageOf(e));

  // retryAuth reconnects the server (a round trip through the OAuth gateway): fine once at session start, not before
  // every prompt while signed out. After a /mcp sign-in the manager's connection is live, so a plain call works.
  async function loadPeerCard(ctx: any, { attempt = 0, retryAuth = true } = {}): Promise<void> {
    try {
      const raw = await honcho("get_peer_card", { peer_id: USER_PEER }, { retryAuth });
      try {
        const card = JSON.parse(raw);
        peerCard = Array.isArray(card) ? card.join("\n") : raw;
      } catch {
        peerCard = raw;
      }
      cardLoaded = true;
      setState("ready", ctx);
      // Silent on success: no toast. Failures also surface once per session.
    } catch (e: unknown) {
      if (notReadyYet(e) && attempt < 10 && ctx?.setTimeout) {
        setState("connecting", ctx);
        ctx.setTimeout(() => loadPeerCard(ctx, { attempt: attempt + 1, retryAuth }), 1500);
        return;
      }
      setState(failure(e), ctx);
      warn(ctx, `can't load peer card (${messageOf(e)}). Continuing without memory.`);
    }
  }

  // new / resumed / forked OMP session -> new Honcho session
  function begin() {
    session = null;
    sessionId = null;
    since = Date.now();
    seen.clear();
    recorded = 0;
    warned = false;
  }

  // What is new since the last agent_end, which gets the whole context each time. OMP says who a user message is from:
  // attribution is "user" for what a person typed, "agent" for assignments, and synthetic for its own "continue".
  function takeNew(messages: AgentEndEvent["messages"]): { typed: string; reply: string } {
    const take = (m: (typeof messages)[number]): string => {
      const key = `${m.role}:${m.timestamp}`;
      if (!(m.timestamp >= since) || seen.has(key)) return "";
      seen.add(key);
      return textOf(m).trim();
    };
    const typed = messages.filter((m) => m.role === "user" && m.attribution === "user" && !m.synthetic);
    const reply = messages.findLast((m) => m.role === "assistant" && textOf(m).trim());
    return { typed: typed.map(take).filter(Boolean).join("\n\n"), reply: reply ? take(reply) : "" };
  }

  pi.on("session_switch", (_event, ctx) => {
    if (!isSub(ctx)) begin();
  });
  pi.on("session_branch", (_event, ctx) => {
    if (!isSub(ctx)) begin();
  });

  pi.on("session_start", async (_event, ctx) => {
    if (isSub(ctx)) return;
    begin();
    peerCard = "";
    cardLoaded = false;
    setState("connecting", ctx);
    await loadPeerCard(ctx);
  });

  pi.on("before_agent_start", async (event: any, ctx: any) => {
    if (isSub(ctx)) return;
    // Retry until a card has loaded: the server may have been slow to connect, or /mcp has signed in since.
    if (!cardLoaded) await loadPeerCard(ctx, { retryAuth: false });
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

  // Also when OMP goes on by itself (willContinue): that can be an hour later, after the next prompt, or never.
  pi.on("agent_end", async (event, ctx) => {
    if (isSub(ctx)) return;
    try {
      const { typed, reply } = takeNew(event.messages);
      const userText = redact(typed);
      const agentText = redact(reply);
      if (!userText && !agentText) return;

      setState("recording", ctx);
      const s = await ensureSession(ctx);
      const meta = { source: "omp", cwd: ctx?.cwd };
      const batch = [
        ...chunks(userText).filter(Boolean).map((content) => ({ peer_id: USER_PEER, content, metadata: meta })),
        ...chunks(agentText).filter(Boolean).map((content) => ({ peer_id: AGENT_PEER, content, metadata: meta })),
      ];
      await honcho("add_messages_to_session", { session_id: s, messages: batch.slice(0, 100) });
      recorded += 1;
      setState("ready");
    } catch (e: any) {
      setState(failure(e), ctx);
      // No retry on purpose: a timeout may still have landed server-side.
      warn(ctx, `failed to record exchange (${e?.message ?? e}). Check ${sessionId} before resending.`);
    }
  });
}
