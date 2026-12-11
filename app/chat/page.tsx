"use client";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Plus, SendHorizontal, Sprout, Trash2, Volume2 } from "lucide-react";
import AuthGate from "@components/AuthGate";
import Botanical from "@components/ui/Botanical";
import Tile, { TileLabel } from "@components/ui/Tile";
import { useChatThreads } from "@/hooks/useChatThreads";
import { useSpeech } from "@/hooks/useSpeech";
import { useFarm } from "@/contexts/FarmContext";

const STARTERS = [
  "When should I sow wheat in my region?",
  "My tomato leaves have yellow spots — what is it?",
  "How much urea per acre for maize?",
  "Cheap ways to improve sandy soil?",
];

export default function ChatPage() {
  return (
    <AuthGate what="the assistant">
      <Chat />
    </AuthGate>
  );
}

function Chat() {
  const { threads, current, setCurrent, createThread, deleteThread, addMessage } = useChatThreads();
  const { speak } = useSpeech();
  const { placeLabel } = useFarm();
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [current?.messages.length, pending]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || !current || pending) return;
    const threadId = current.id;
    const history = [
      ...current.messages.filter((m) => !m.error).map((m) => ({ role: m.role, content: m.text })),
      { role: "user" as const, content },
    ];
    setInput("");
    addMessage(threadId, "user", content);
    setPending(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history,
          context: placeLabel ? `Farm located near ${placeLabel}.` : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.reply) throw new Error(data.error || "The assistant couldn't answer just now.");
      addMessage(threadId, "assistant", data.reply);
    } catch (e) {
      addMessage(threadId, "assistant", `${(e as Error).message} Try sending again.`, true);
    } finally {
      setPending(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div className="bento pt-2">
      {/* thread list */}
      <Tile tone="moss" as="section" className="sm:col-span-6 lg:col-span-3 lg:min-h-[70vh] flex flex-col" i={0} aria-label="Conversations">
        <Botanical variant="fern" size={240} className="-left-16 -bottom-16 text-sprout !opacity-15" />
        <div className="flex items-center justify-between">
          <TileLabel icon={MessageCircle}>Chats</TileLabel>
          <button type="button" className="icon-btn !h-10 !w-10" onClick={createThread} aria-label="Start a new chat" title="New chat">
            <Plus size={18} strokeWidth={2} aria-hidden />
          </button>
        </div>
        <ul className="mt-4 grid gap-1 overflow-auto max-h-[200px] lg:max-h-none">
          {threads.map((t) => (
            <li key={t.id} className="group flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrent(t.id)}
                aria-current={t.id === current?.id ? "true" : undefined}
                className={`flex-1 truncate rounded-full px-4 py-2.5 text-left text-sm font-medium ${
                  t.id === current?.id ? "bg-sprout text-ink" : "hover:bg-white/10"
                }`}
              >
                {t.title || "New chat"}
              </button>
              <button
                type="button"
                onClick={() => deleteThread(t.id)}
                className="grid h-9 w-9 place-items-center rounded-full opacity-60 hover:bg-white/10 hover:opacity-100 focus-visible:opacity-100"
                aria-label={`Delete chat “${t.title || "New chat"}”`}
                title="Delete chat"
              >
                <Trash2 size={15} strokeWidth={1.75} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </Tile>

      {/* conversation */}
      <Tile tone="paper" as="section" className="sm:col-span-6 lg:col-span-9 flex h-[min(78vh,780px)] flex-col !p-0" i={1} aria-label="Conversation">
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 md:p-7" aria-live="polite">
          {!current?.messages.length ? (
            <div className="flex h-full flex-col justify-end">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-sprout">
                <Sprout size={22} strokeWidth={1.75} aria-hidden />
              </span>
              <h1 className="display mt-4 text-[clamp(2.25rem,5vw,3.75rem)]">
                Ask Sprout <em>anything</em> about your farm.
              </h1>
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                {STARTERS.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)} className="tile tile--cream tile--interactive !rounded-[20px] !p-4 text-left text-sm font-medium">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {current.messages.map((m) => (
                <div key={m.id} className={`bubble ${m.role === "user" ? "bubble--user" : "bubble--assistant"} ${m.error ? "!border-clay !text-[#7a3412]" : ""}`}>
                  {m.text}
                  {m.role === "assistant" && !m.error && (
                    <button type="button" onClick={() => speak(m.text)} className="mt-2 flex items-center gap-1.5 text-xs font-semibold opacity-60 hover:opacity-100" aria-label="Read this answer aloud">
                      <Volume2 size={14} strokeWidth={1.75} aria-hidden /> Listen
                    </button>
                  )}
                </div>
              ))}
              {pending && (
                <div className="bubble bubble--assistant" aria-label="Sprout is typing">
                  <span className="typing"><span /><span /><span /></span>
                </div>
              )}
            </div>
          )}
        </div>

        <form
          className="flex items-end gap-2 border-t border-[var(--line)] p-3 md:p-4"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <label htmlFor="chat-input" className="sr-only">Message</label>
          <textarea
            id="chat-input"
            ref={inputRef}
            rows={1}
            className="textarea max-h-40 resize-none !rounded-[22px]"
            placeholder="Ask about crops, soil, pests, water…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
          />
          <button type="submit" className="icon-btn icon-btn--solid !h-12 !w-12" disabled={pending || !input.trim()} aria-label="Send message" title="Send (Enter)">
            <SendHorizontal size={18} strokeWidth={1.75} aria-hidden />
          </button>
        </form>
      </Tile>
    </div>
  );
}
