"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export function useSpeech() {
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      synthRef.current = window.speechSynthesis || null;
    }
  }, []);

  const speak = useCallback((text: string, lang = "en-US") => {
    const synth = synthRef.current;
    if (!synth || !text) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    try {
      synth.cancel();
      synth.speak(utter);
    } catch {}
  }, []);

  const stop = useCallback(() => {
    const synth = synthRef.current;
    try {
      synth?.cancel();
      setSpeaking(false);
    } catch {}
  }, []);

  return { speak, stop, speaking } as const;
}
