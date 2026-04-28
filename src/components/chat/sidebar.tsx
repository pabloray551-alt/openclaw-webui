"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { PlusIcon, SettingsIcon, LogOutIcon, Trash2Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ConversationListItem {
  id: string;
  title: string;
  updatedAt: string;
}

export function Sidebar({ email }: { email: string | null | undefined }) {
  const router = useRouter();
  const pathname = usePathname();
  const [items, setItems] = useState<ConversationListItem[] | null>(null);

  async function load() {
    const res = await fetch("/api/conversations", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as {
        conversations: ConversationListItem[];
      };
      setItems(data.conversations);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() is async; setItems runs in a later microtask, not synchronously.
    void load();
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    window.addEventListener("openclaw:conversations-changed", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("openclaw:conversations-changed", onFocus);
    };
  }, []);

  const handleNewChat = async () => {
    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      conversation: ConversationListItem;
    };
    await load();
    router.push(`/c/${data.conversation.id}`);
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm("Delete this conversation?")) return;
    const res = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
    if (res.ok) {
      if (pathname === `/c/${id}`) router.push("/");
      await load();
    }
  };

  return (
    <aside className="flex h-dvh w-64 shrink-0 flex-col border-r bg-surface">
      <div className="p-3">
        <Button onClick={handleNewChat} className="w-full" variant="outline">
          <PlusIcon className="size-4" />
          New chat
        </Button>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 pb-2">
        {items === null ? (
          <p className="px-2 py-4 text-sm text-muted">Loading…</p>
        ) : items.length === 0 ? (
          <p className="px-2 py-4 text-sm text-muted">No conversations yet.</p>
        ) : (
          <ul className="space-y-1">
            {items.map((c) => {
              const active = pathname === `/c/${c.id}`;
              return (
                <li key={c.id}>
                  <Link
                    href={`/c/${c.id}`}
                    className={cn(
                      "group flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm",
                      active
                        ? "bg-surface-2 text-foreground"
                        : "text-foreground/90 hover:bg-surface-2"
                    )}
                  >
                    <span className="truncate">{c.title}</span>
                    <button
                      onClick={(e) => handleDelete(c.id, e)}
                      className="shrink-0 rounded p-1 text-muted opacity-0 hover:text-danger group-hover:opacity-100"
                      aria-label="Delete conversation"
                    >
                      <Trash2Icon className="size-4" />
                    </button>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
      <div className="border-t p-3">
        {email ? (
          <div className="mb-2 truncate text-xs text-muted" title={email}>
            {email}
          </div>
        ) : null}
        <div className="flex items-center gap-2">
          <Link href="/settings" className="flex-1">
            <Button variant="ghost" className="w-full justify-start">
              <SettingsIcon className="size-4" />
              Settings
            </Button>
          </Link>
          <form action="/api/auth/signout" method="POST">
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOutIcon className="size-4" />
            </Button>
          </form>
        </div>
      </div>
    </aside>
  );
}
