"use client";

import { UserIcon, SparklesIcon } from "lucide-react";

import { Markdown } from "@/components/chat/markdown";
import { cn } from "@/lib/utils";

export interface ChatMessageView {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  pending?: boolean;
}

export function MessageBubble({ message }: { message: ChatMessageView }) {
  const isUser = message.role === "user";
  return (
    <div
      className={cn(
        "w-full border-b py-6",
        isUser ? "bg-background" : "bg-surface"
      )}
    >
      <div className="mx-auto flex max-w-3xl gap-4 px-4">
        <div
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-md",
            isUser ? "bg-surface-2 text-foreground" : "bg-accent text-accent-foreground"
          )}
        >
          {isUser ? (
            <UserIcon className="size-4" />
          ) : (
            <SparklesIcon className="size-4" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 text-xs font-medium text-muted">
            {isUser ? "You" : "OpenClaw"}
          </div>
          {message.content ? (
            <Markdown content={message.content} />
          ) : message.pending ? (
            <span className="inline-flex gap-1 text-muted">
              <span className="size-1.5 animate-pulse rounded-full bg-muted [animation-delay:-0.3s]" />
              <span className="size-1.5 animate-pulse rounded-full bg-muted [animation-delay:-0.15s]" />
              <span className="size-1.5 animate-pulse rounded-full bg-muted" />
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
