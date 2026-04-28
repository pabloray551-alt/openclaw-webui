"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SendIcon, SquareIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  MessageBubble,
  type ChatMessageView,
} from "@/components/chat/message";

interface InitialMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
}

export function ChatView({
  conversationId,
  initialMessages,
}: {
  conversationId: string;
  initialMessages: InitialMessage[];
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessageView[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const send = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;

    const userMsg: ChatMessageView = {
      id: `tmp-${Date.now()}-u`,
      role: "user",
      content: trimmed,
    };
    const assistantMsg: ChatMessageView = {
      id: `tmp-${Date.now()}-a`,
      role: "assistant",
      content: "",
      pending: true,
    };
    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput("");
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, content: trimmed }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const text = await res.text().catch(() => "");
        const message = extractSseError(text) ?? `Error ${res.status}`;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsg.id
              ? { ...m, content: `⚠️ ${message}`, pending: false }
              : m
          )
        );
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let acc = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const event of events) {
          const line = event.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload) continue;
          try {
            const parsed = JSON.parse(payload) as {
              delta?: string;
              done?: boolean;
              error?: string;
            };
            if (parsed.error) {
              acc += `\n\n⚠️ ${parsed.error}`;
            }
            if (parsed.delta) {
              acc += parsed.delta;
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsg.id
                  ? { ...m, content: acc, pending: false }
                  : m
              )
            );
            if (parsed.done) break;
          } catch {
            // игнорируем ошибки парсинга на keep-alive-чанках
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        const msg = err instanceof Error ? err.message : "Request failed";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsg.id
              ? { ...m, content: `⚠️ ${msg}`, pending: false }
              : m
          )
        );
      }
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
      // Обновляем заголовки диалогов в сайдбаре (авто-заголовок по первому сообщению).
      window.dispatchEvent(new Event("openclaw:conversations-changed"));
      router.refresh();
    }
  }, [conversationId, input, isStreaming, router]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  return (
    <div className="flex h-dvh min-w-0 flex-1 flex-col">
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center px-6 text-center">
            <div>
              <h1 className="text-2xl font-semibold">OpenClaw WebUI</h1>
              <p className="mt-2 max-w-md text-muted">
                Ask your openclaw Gateway anything. Your conversation is stored
                locally; set your Gateway URL in{" "}
                <a href="/settings" className="underline">
                  Settings
                </a>
                .
              </p>
            </div>
          </div>
        ) : (
          messages.map((m) => <MessageBubble key={m.id} message={m} />)
        )}
      </div>

      <div className="border-t bg-background p-4">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Message OpenClaw…"
            rows={1}
            className="max-h-48 min-h-[2.5rem] py-2"
            disabled={isStreaming}
          />
          {isStreaming ? (
            <Button
              onClick={stop}
              variant="outline"
              size="icon"
              aria-label="Stop"
              title="Stop generating"
            >
              <SquareIcon className="size-4" />
            </Button>
          ) : (
            <Button
              onClick={() => void send()}
              size="icon"
              disabled={!input.trim()}
              aria-label="Send"
              title="Send (Enter)"
            >
              <SendIcon className="size-4" />
            </Button>
          )}
        </div>
        <div className="mx-auto mt-2 max-w-3xl text-center text-xs text-muted">
          Press <kbd className="rounded border px-1">Enter</kbd> to send,{" "}
          <kbd className="rounded border px-1">Shift+Enter</kbd> for newline.
        </div>
      </div>
    </div>
  );
}

function extractSseError(text: string): string | null {
  const match = /data:\s*(\{.*\})/.exec(text);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1]) as { error?: string };
    return parsed.error ?? null;
  } catch {
    return null;
  }
}
