import { NextResponse } from "next/server";
import { askGemini, type ChatTurn } from "@/lib/gemini";

// Stateless chat endpoint. Threads are kept client-side (localStorage);
// the Gemini key never leaves the server.

const MAX_TURNS = 20;
const MAX_CHARS = 4000;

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
    const reply = await askGemini(messages, {
      system:
        "You are Sprout, a friendly agriculture assistant for farmers. Give concise, practical advice on crops, soil, irrigation, pests and weather. Prefer short paragraphs and bullet points. Plain text only, no markdown headings. If unsure, say so and suggest a local agronomist." +
        farmContext,
    });
    return NextResponse.json({ reply });
  } catch (e) {
    console.error("/api/chat", e);
    const notConfigured = (e as Error)?.message?.includes("not configured");
    return NextResponse.json(
      {
        error: notConfigured
          ? "The assistant isn't configured yet (missing GEMINI_API_KEY)."
          : "The assistant couldn't answer just now. Try again in a moment.",
      },
      { status: notConfigured ? 503 : 502 }
    );
  }
}
