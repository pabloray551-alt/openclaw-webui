import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";

// ---------------------------------------------------------------------------
// Клиент openclaw Gateway
// ---------------------------------------------------------------------------
//
// HTTP-поверхность openclaw/openclaw всё ещё развивается, и конкретный
// чат-эндпоинт зависит от версии у пользователя. Чтобы клиент оставался
// переносимым, мы целимся в обобщённый OpenAI-совместимый эндпоинт
// `/v1/chat/completions` с SSE-стримингом — именно его сегодня выставляет
// большинство публичных gateway'ев (в том числе встроенный LLM-прокси
// openclaw). URL и опциональный bearer-токен пользователь настраивает
// на странице Settings.
//
// Если нужно подключиться к другому эндпоинту или формату сообщений,
// адаптируйте `chatCompletion()` ниже — остальной пайплайн просто
// прокачивает SSE-чанки в браузер без изменений.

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
 * Загружает Gateway-конфиг пользователя из БД и расшифровывает токен.
 * Возвращает null, если пользователь ещё не настроил Gateway.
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
 * Вызывает OpenAI-совместимый `/v1/chat/completions` со стримингом SSE
 * и возвращает сырой Response, чтобы вызывающий код мог прокинуть тело в браузер.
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
 * Парсит OpenAI-совместимый SSE-поток в инкрементальные content-дельты.
 * Возвращает чанки строки по мере их поступления.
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
        // Игнорируем битые чанки — gateway'и иногда шлют keep-alive.
      }
    }
  }
}
