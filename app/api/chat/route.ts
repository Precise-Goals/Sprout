import { NextResponse } from "next/server";
import { askLLM, LLMError, type ChatTurn } from "@/lib/llm";

// Stateless chat endpoint. Threads are kept client-side (localStorage);
// the Sarvam key never leaves the server.

const MAX_TURNS = 20;
const MAX_CHARS = 4000;

// Chat bubbles render plain text: flatten common markdown the model may emit.
function toPlainText(text: string) {
  return text
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/^\s*[*+]\s+/gm, "• ")
    .replace(/^\s*-\s+/gm, "• ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const ERRORS: Record<LLMError["kind"], { status: number; message: string }> = {
  not_configured: { status: 503, message: "The assistant isn't configured yet (missing SARVAM_API on the server)." },
  auth: { status: 503, message: "The assistant's API key was rejected. Check SARVAM_API." },
  rate_limit: { status: 429, message: "The assistant is busy right now. Wait a few seconds and send again." },
  upstream: { status: 502, message: "The assistant couldn't answer just now. Try again in a moment." },
};

export async function POST(req: Request) {
  let body: { messages?: unknown; context?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const raw = Array.isArray(body.messages) ? body.messages : [];
  const messages: ChatTurn[] = raw
    .filter(
      (m): m is ChatTurn =>
        !!m &&
        typeof m === "object" &&
        ((m as ChatTurn).role === "user" || (m as ChatTurn).role === "assistant") &&
        typeof (m as ChatTurn).content === "string" &&
        (m as ChatTurn).content.trim().length > 0
    )
    .slice(-MAX_TURNS)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));

  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return NextResponse.json(
      { error: "Send at least one user message" },
      { status: 400 }
    );
  }

  const farmContext =
    typeof body.context === "string" && body.context.trim()
      ? `\n\nThe farmer's current context: ${body.context.slice(0, 500)}`
      : "";

  try {
    const reply = await askLLM(messages, {
      system:
        "You are Sprout, a friendly agriculture assistant for farmers. Give concise, practical advice on crops, soil, irrigation, pests and weather. Prefer short paragraphs and simple bullet points. Plain text only: no markdown, no headings, no bold. Answer in the language the farmer writes in. If unsure, say so and suggest a local agronomist." +
        farmContext,
    });
    return NextResponse.json({ reply: toPlainText(reply) });
  } catch (e) {
    console.error("/api/chat", e);
    const kind = e instanceof LLMError ? e.kind : "upstream";
    const { status, message } = ERRORS[kind];
    return NextResponse.json({ error: message }, { status });
  }
}
