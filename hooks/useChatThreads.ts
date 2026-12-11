"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  ts: number;
  error?: boolean;
};
export type ChatThread = {
  id: string;
  title: string;
  createdAt: number;
  messages: ChatMessage[];
};

const STORAGE_KEY = "sprout_chat_threads_v1";

const uid = () =>
  Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

const blank = (): ChatThread => ({
  id: uid(),
  title: "New chat",
  createdAt: Date.now(),
  messages: [],
});

export function useChatThreads() {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    let initial: ChatThread[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) initial = JSON.parse(raw) as ChatThread[];
    } catch {}
    if (!initial.length) initial = [blank()];
    setThreads(initial);
    setCurrentId(initial[0].id);
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(threads.slice(0, 30)));
    } catch {}
  }, [threads]);

  const current = useMemo(
    () => threads.find((t) => t.id === currentId) || null,
    [threads, currentId]
  );

  const createThread = useCallback(() => {
    // reuse an existing empty thread instead of piling up blanks
    setThreads((arr) => {
      const empty = arr.find((t) => t.messages.length === 0);
      if (empty) {
        setCurrentId(empty.id);
        return arr;
      }
      const t = blank();
      setCurrentId(t.id);
      return [t, ...arr];
    });
  }, []);

  const deleteThread = useCallback(
    (id: string) => {
      setThreads((arr) => {
        const rest = arr.filter((t) => t.id !== id);
        const next = rest.length ? rest : [blank()];
        if (id === currentId) setCurrentId(next[0].id);
        return next;
      });
    },
    [currentId]
  );

  const addMessage = useCallback(
    (threadId: string, role: ChatMessage["role"], text: string, error = false) => {
      const msg: ChatMessage = { id: uid(), role, text, ts: Date.now(), error };
      setThreads((arr) =>
        arr.map((t) =>
          t.id === threadId
            ? {
                ...t,
                title:
                  t.messages.length === 0 && role === "user"
                    ? text.slice(0, 40)
                    : t.title,
                messages: [...t.messages, msg],
              }
            : t
        )
      );
    },
    []
  );

  return {
    threads,
    current,
    currentId,
    setCurrent: setCurrentId,
    createThread,
    deleteThread,
    addMessage,
  } as const;
}
