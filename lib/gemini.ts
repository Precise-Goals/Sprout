// Server-only Gemini helper. Never import this from a client component:
// it reads GEMINI_API_KEY, which must stay on the server.

export type ChatTurn = { role: "user" | "assistant"; content: string };

const MODEL = "gemini-2.5-flash";

const DEFAULT_SYSTEM =
  "You are Sprout, a friendly agriculture assistant. Give concise, practical advice on crops, soil, irrigation, pests and weather. Use short paragraphs or bullet points. If you are unsure, say so and suggest consulting a local agronomist.";

export async function askGemini(
  messages: ChatTurn[],
  opts: { system?: string; maxOutputTokens?: number } = {}
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server");
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system || DEFAULT_SYSTEM }] },
        contents: messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: opts.maxOutputTokens ?? 1024,
        },
      }),
    }
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini error ${res.status}: ${text.slice(0, 300)}`);
  }
  const json = await res.json();
  const parts: Array<{ text?: string }> =
    json?.candidates?.[0]?.content?.parts ?? [];
  const reply = parts.map((p) => p.text ?? "").join("").trim();
  return reply || "I couldn't come up with an answer to that — try rephrasing?";
}
