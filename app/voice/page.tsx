"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square, Volume2, VolumeX } from "lucide-react";
import AuthGate from "@components/AuthGate";
import Botanical from "@components/ui/Botanical";
import Tile, { TileLabel } from "@components/ui/Tile";
import { useSpeech } from "@/hooks/useSpeech";
import { useFarm } from "@/contexts/FarmContext";

const LANGS = [
  { code: "en-IN", label: "English" },
  { code: "hi-IN", label: "हिन्दी" },
  { code: "es-ES", label: "Español" },
  { code: "fr-FR", label: "Français" },
  { code: "sw-KE", label: "Kiswahili" },
];

type Status = "idle" | "listening" | "thinking" | "speaking";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function VoicePage() {
  return (
    <AuthGate what="the voice assistant">
      <Voice />
    </AuthGate>
  );
}

function Voice() {
  const { speak, stop, speaking } = useSpeech();
  const { placeLabel } = useFarm();
  const [lang, setLang] = useState("en-IN");
  const [supported, setSupported] = useState(true);
  const [status, setStatus] = useState<Status>("idle");
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<any>(null);
  const finalRef = useRef("");

  const ask = useCallback(
    async (question: string) => {
      const q = question.trim();
      if (!q) {
        setStatus("idle");
        return;
      }
      setStatus("thinking");
      setError(null);
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [{ role: "user", content: q }],
            context: `Answer in the language of this locale: ${lang}. Keep it under 80 words; it will be read aloud.${placeLabel ? ` Farm near ${placeLabel}.` : ""}`,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.reply) throw new Error(data.error || "No answer came back.");
        setAnswer(data.reply);
        speak(data.reply, lang);
        setStatus("idle");
      } catch (e) {
        setError(`${(e as Error).message} Tap the mic to try again.`);
        setStatus("idle");
      }
    },
    [lang, placeLabel, speak]
  );

  useEffect(() => {
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setSupported(false);
      return;
    }
    const rec = new SR();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (event: any) => {
      let fin = "";
      let tmp = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) fin += r[0].transcript;
        else tmp += r[0].transcript;
      }
      if (fin) {
        finalRef.current = (finalRef.current + " " + fin).trim();
        setTranscript(finalRef.current);
      }
      setInterim(tmp);
    };
    rec.onerror = (e: any) => {
      if (e.error === "not-allowed") setError("Microphone access is blocked. Allow it in your browser's site settings.");
      else if (e.error !== "no-speech" && e.error !== "aborted") setError("Didn't catch that. Tap the mic and try again.");
      setStatus("idle");
    };
    rec.onend = () => {
      setInterim("");
      ask(finalRef.current);
    };
    recRef.current = rec;
    return () => {
      rec.onend = null;
      try {
        rec.abort();
      } catch {}
    };
  }, [lang, ask]);

  useEffect(() => {
    if (speaking) setStatus("speaking");
    else setStatus((s) => (s === "speaking" ? "idle" : s));
  }, [speaking]);

  function toggle() {
    const rec = recRef.current;
    if (!rec) return;
    if (status === "listening") {
      rec.stop();
      return;
    }
    stop();
    setError(null);
    setAnswer("");
    finalRef.current = "";
    setTranscript("");
    try {
      rec.start();
      setStatus("listening");
    } catch {}
  }

  const label = {
    idle: "Tap to ask",
    listening: "Listening… tap to finish",
    thinking: "Thinking…",
    speaking: "Speaking",
  }[status];

  return (
    <div className="bento pt-2">
      <Tile tone="pollen" leaf className="sm:col-span-6 lg:col-span-7 flex min-h-[460px] flex-col items-center justify-center text-center" i={0}>
        <Botanical variant="wheat" size={320} className="-left-16 -bottom-16" />
        <Botanical variant="sprout" size={260} className="-right-12 -top-10" />
        <button
          type="button"
          onClick={toggle}
          disabled={!supported || status === "thinking"}
          aria-pressed={status === "listening"}
          aria-label={status === "listening" ? "Stop listening" : "Start speaking"}
          className={`grid h-36 w-36 place-items-center rounded-full transition-transform duration-200 ease-out hover:-translate-y-0.5 disabled:opacity-50 ${
            status === "listening" ? "bg-clay text-cream ring-[10px] ring-clay/25" : "bg-ink text-cream ring-[10px] ring-ink/10"
          }`}
        >
          {status === "thinking" ? (
            <Loader2 size={44} className="animate-spin" aria-hidden />
          ) : status === "listening" ? (
            <Square size={40} strokeWidth={1.5} aria-hidden />
          ) : (
            <Mic size={48} strokeWidth={1.5} aria-hidden />
          )}
        </button>
        <p className="display mt-8 text-4xl" aria-live="polite">{label}</p>
        {!supported && (
          <p className="mt-3 max-w-[40ch] text-sm">
            Voice input isn&apos;t available in this browser. Try Chrome or Edge, or use the chat instead.
          </p>
        )}
        <div className="segmented mt-8 flex-wrap justify-center !bg-ink/10" role="group" aria-label="Language">
          {LANGS.map((l) => (
            <button key={l.code} type="button" aria-pressed={lang === l.code} onClick={() => setLang(l.code)}>
              {l.label}
            </button>
          ))}
        </div>
      </Tile>

      <Tile tone="paper" className="sm:col-span-6 lg:col-span-5 flex flex-col" i={1}>
        <TileLabel icon={Mic}>You said</TileLabel>
        <p className={`mt-3 text-xl font-medium ${transcript || interim ? "" : "muted"}`}>
          {transcript || interim ? (
            <>
              {transcript} <span className="muted">{interim}</span>
            </>
          ) : (
            "“How often should I water onions this week?”"
          )}
        </p>

        <div className="my-6 h-px bg-[var(--line)]" />

        <div className="flex items-center justify-between">
          <TileLabel icon={Volume2}>Sprout says</TileLabel>
          {answer && (
            <button
              type="button"
              className="icon-btn !h-10 !w-10"
              onClick={() => (speaking ? stop() : speak(answer, lang))}
              aria-label={speaking ? "Stop reading" : "Read answer again"}
              title={speaking ? "Stop" : "Replay"}
            >
              {speaking ? <VolumeX size={16} strokeWidth={1.75} aria-hidden /> : <Volume2 size={16} strokeWidth={1.75} aria-hidden />}
            </button>
          )}
        </div>
        {error ? (
          <p className="alert mt-3" role="alert">{error}</p>
        ) : (
          <p className={`mt-3 whitespace-pre-wrap leading-relaxed ${answer ? "" : "muted"}`}>
            {answer || "Your answer appears here and is read aloud."}
          </p>
        )}
      </Tile>
    </div>
  );
}
