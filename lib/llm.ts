// Server-only LLM helper (Sarvam AI). Never import this from a client component:
// it reads SARVAM_API, which must stay on the server.
// Docs: https://docs.sarvam.ai/api-reference/chat/chat-completions-v1

export type ChatTurn = { role: "user" | "assistant"; content: string };

const ENDPOINT = "https://api.sarvam.ai/v1/chat/completions";
// Conversational variant: low latency, reasoning off — right for chat/voice.
const MODEL = process.env.SARVAM_MODEL || "sarvam-105b-conversations";

const DEFAULT_SYSTEM =
  "You are Sprout, a friendly agriculture assistant. Give concise, practical advice on crops, soil, irrigation, pests and weather. Use short paragraphs or bullet points. If you are unsure, say so and suggest consulting a local agronomist.";

export class LLMError extends Error {
  constructor(
    message: string,
    public kind: "not_configured" | "auth" | "rate_limit" | "upstream"
  ) {
    super(message);
  }
}

/** Ensure the turn list starts with a user and alternates roles. */
function normalize(messages: ChatTurn[]): ChatTurn[] {
  const out: ChatTurn[] = [];
  for (const m of messages) {
    if (!out.length && m.role !== "user") continue;
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content += "\n\n" + m.content;
    else out.push({ ...m });
  }
  return out;
}

export async function askLLM(
  messages: ChatTurn[],
  opts: { system?: string; maxTokens?: number; temperature?: number } = {}
): Promise<string> {
  const apiKey = process.env.SARVAM_API || process.env.SARVAM_API_KEY;
  if (!apiKey) {
    throw new LLMError("SARVAM_API is not configured on the server", "not_configured");
  }

  const turns = normalize(messages);
  if (!turns.length) throw new LLMError("No user message to answer", "upstream");

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: "system", content: opts.system || DEFAULT_SYSTEM }, ...turns],
        max_tokens: opts.maxTokens ?? 1024,
        temperature: opts.temperature ?? 0.6,
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (e) {
    throw new LLMError(`Sarvam request failed: ${(e as Error).message}`, "upstream");
  }

  if (!res.ok) {
    const text = (await res.text()).slice(0, 300);
    const kind =
      res.status === 401 || res.status === 403
        ? "auth"
        : res.status === 429
          ? "rate_limit"
          : "upstream";
    throw new LLMError(`Sarvam error ${res.status}: ${text}`, kind);
  }

  const json = await res.json();
  const content: string = json?.choices?.[0]?.message?.content ?? "";
  // Some models inline reasoning in <think> tags — never show that to farmers.
  const reply = content.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  return reply || "I couldn't come up with an answer to that — try rephrasing?";
}
