import { NextResponse } from "next/server";
import { askGemini } from "@/lib/gemini";

// WhatsApp Cloud API webhook (formerly the separate SproutAi service).
// Configure the webhook URL in Meta as: https://<your-domain>/api/whatsapp

const FAQ: Array<{ keywords: string[]; answer: string }> = [
  {
    keywords: ["wheat", "sowing"],
    answer:
      "Wheat sowing window: Oct 15 – Nov 30. Seed rate 100 kg/ha. Soil pH: 6.0–7.5.",
  },
  {
    keywords: ["soil ph", "ph"],
    answer:
      "Ideal soil pH: 6.0–7.5 for most cereals. Lime acidic soils; add sulfur for alkaline soils.",
  },
];

function lookupContext(question: string): string | null {
  const text = question.toLowerCase();
  for (const entry of FAQ) {
    if (entry.keywords.some((k) => text.includes(k))) return entry.answer;
  }
  return null;
}

async function sendWhatsAppText(to: string, body: string) {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_ID;
  if (!token || !phoneId)
    throw new Error("WHATSAPP_TOKEN or WHATSAPP_PHONE_ID missing");

  const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      text: { body: body.slice(0, 4000) },
    }),
  });
  if (!res.ok) {
    throw new Error(`WhatsApp send error: ${res.status} ${await res.text()}`);
  }
}

// Meta verification handshake
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  if (mode === "subscribe" && token && token === process.env.VERIFY_TOKEN) {
    return new Response(challenge ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

// Incoming messages
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const message = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    const from: string | undefined = message?.from;
    const userText: string = message?.text?.body || "";

    // Always 200 for non-text events (status updates etc.) so Meta doesn't retry
    if (!from || !userText) return new Response("ok", { status: 200 });

    const context = lookupContext(userText);
    const reply = await askGemini(
      [{ role: "user", content: userText }],
      {
        system: `You are an expert agriculture assistant for smallholder farmers. Keep answers short, practical and actionable; use bullet points when helpful.${
          context ? `\n\nUseful context: ${context}` : ""
        }`,
      }
    );
    await sendWhatsAppText(from, reply);
    return new Response("ok", { status: 200 });
  } catch (err) {
    console.error("WhatsApp webhook error", err);
    return NextResponse.json({ error: "webhook failed" }, { status: 500 });
  }
}
