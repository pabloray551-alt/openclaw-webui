import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  chatCompletion,
  loadUserGatewayConfig,
  parseContentDeltas,
  type ChatMessage,
} from "@/lib/openclaw";

/**
 * POST /api/chat
 *
 * Body: { conversationId: string, content: string, model?: string }
 *
 * Flow:
 *   1. Persist the user message.
 *   2. Stream a completion from the configured openclaw Gateway.
 *   3. Re-emit plain content deltas as SSE (`data: <chunk>`) so the browser
 *      can render them with any SSE-capable reader (EventSource or fetch+ReadableStream).
 *   4. Persist the assistant message once streaming completes.
 */

const bodySchema = z.object({
  conversationId: z.string().min(1),
  content: z.string().min(1).max(32_000),
  model: z.string().trim().max(128).optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return sseError("Unauthorized. Sign in and try again.", 401);
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return sseError("Invalid body.", 400);
  }

  const { conversationId, content, model } = parsed.data;
  const userId = session.user.id;

  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
  });
  if (!conversation || conversation.userId !== userId) {
    return sseError("Conversation not found.", 404);
  }

  const config = await loadUserGatewayConfig(userId);
  if (!config) {
    return sseError(
      "No Gateway configured. Open Settings and add your openclaw Gateway URL.",
      400
    );
  }

  await prisma.message.create({
    data: { conversationId, role: "user", content },
  });

  const history = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "asc" },
    select: { role: true, content: true },
  });

  const messages: ChatMessage[] = history.map((m) => ({
    role: m.role as ChatMessage["role"],
    content: m.content,
  }));

  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort());

  let upstream: Response;
  try {
    upstream = await chatCompletion(config, {
      messages,
      model,
      signal: abort.signal,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gateway fetch failed.";
    return sseError(`Gateway error: ${msg}`, 502);
  }

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    return sseError(
      `Gateway responded ${upstream.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`,
      502
    );
  }

  const encoder = new TextEncoder();
  let assistantText = "";

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const delta of parseContentDeltas(upstream.body!)) {
          assistantText += delta;
          controller.enqueue(encoder.encode(sseData({ delta })));
        }
        controller.enqueue(encoder.encode(sseData({ done: true })));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        controller.enqueue(encoder.encode(sseData({ error: msg })));
      } finally {
        controller.close();

        try {
          if (assistantText.length) {
            await prisma.message.create({
              data: {
                conversationId,
                role: "assistant",
                content: assistantText,
              },
            });
          }
          const shouldAutoTitle =
            conversation.title === "New chat" && content.trim().length > 0;
          await prisma.conversation.update({
            where: { id: conversationId },
            data: {
              updatedAt: new Date(),
              ...(shouldAutoTitle
                ? { title: content.trim().slice(0, 80) }
                : {}),
            },
          });
        } catch {
          // Persistence errors are already surfaced via logs; don't crash the stream.
        }
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

function sseData(payload: unknown): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

function sseError(message: string, status: number): Response {
  const body = sseData({ error: message });
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
