import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";

// ---------------------------------------------------------------------------
// openclaw Gateway client
// ---------------------------------------------------------------------------
//
// The Gateway HTTP surface of openclaw/openclaw is still evolving, and the
// specific chat endpoint depends on which version the user is running. To keep
// this client portable we target a generic OpenAI-compatible `/v1/chat/completions`
// endpoint with SSE streaming, which is the shape most community gateways
// (including openclaw's built-in LLM proxy) expose today. Users configure the
// URL + optional bearer token in the settings page.
//
// If you need to point at a different endpoint or message shape, adapt
// `chatCompletion()` below — the rest of the app flows SSE chunks straight
// through to the browser.

export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ChatCompletionOptions {
  messages: ChatMessage[];
  model?: string;
  signal?: AbortSignal;
}

export interface GatewayConfig {
  baseUrl: string;
  token?: string;
  model?: string;
}

/**
 * Load the per-user Gateway config from the database, decrypting the token.
 * Returns null if the user has not configured a Gateway yet.
 */
export async function loadUserGatewayConfig(
  userId: string
): Promise<GatewayConfig | null> {
  const settings = await prisma.userSettings.findUnique({ where: { userId } });
  if (!settings?.gatewayUrl) return null;

  let token: string | undefined;
  if (settings.gatewayTokenEnc) {
    try {
      token = decryptSecret(settings.gatewayTokenEnc);
    } catch {
      token = undefined;
    }
  }

  return {
    baseUrl: settings.gatewayUrl.replace(/\/+$/, ""),
    token,
    model: settings.model ?? undefined,
  };
}

/**
 * Call an OpenAI-compatible `/v1/chat/completions` endpoint with SSE streaming
 * and return the raw Response so the caller can pipe the body to the browser.
 */
export async function chatCompletion(
  config: GatewayConfig,
  { messages, model, signal }: ChatCompletionOptions
): Promise<Response> {
  const url = `${config.baseUrl}/v1/chat/completions`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  };
  if (config.token) {
    headers["Authorization"] = `Bearer ${config.token}`;
  }

  const body = JSON.stringify({
    model: model ?? config.model ?? "default",
    stream: true,
    messages,
  });

  return fetch(url, { method: "POST", headers, body, signal });
}

/**
 * Parse an OpenAI-compatible SSE stream into incremental content deltas.
 * Yields plain string chunks as they arrive.
 */
export async function* parseContentDeltas(
  stream: ReadableStream<Uint8Array>
): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const raw of lines) {
      const line = raw.trim();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") return;
      try {
        const parsed = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      } catch {
        // Ignore malformed chunks — Gateways occasionally send keep-alives.
      }
    }
  }
}
