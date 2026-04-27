import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { encryptSecret } from "@/lib/crypto";

/**
 * GET /api/settings — return the current user's Gateway settings (no token).
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await prisma.userSettings.findUnique({
    where: { userId: session.user.id },
    select: { gatewayUrl: true, model: true, gatewayTokenEnc: true },
  });

  return NextResponse.json({
    gatewayUrl: settings?.gatewayUrl ?? "",
    model: settings?.model ?? "",
    hasToken: Boolean(settings?.gatewayTokenEnc),
  });
}

const putSchema = z.object({
  gatewayUrl: z.string().trim().url().or(z.literal("")),
  model: z.string().trim().max(128).optional(),
  token: z.string().max(4096).optional(),
  clearToken: z.boolean().optional(),
});

/**
 * PUT /api/settings — upsert the user's Gateway settings. The token is
 * encrypted at rest; sending an empty string leaves the existing token alone,
 * sending `clearToken: true` removes it.
 */
export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = putSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid body", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { gatewayUrl, model, token, clearToken } = parsed.data;
  const userId = session.user.id;

  const existing = await prisma.userSettings.findUnique({ where: { userId } });

  const nextTokenEnc = clearToken
    ? null
    : token && token.length > 0
      ? encryptSecret(token)
      : (existing?.gatewayTokenEnc ?? null);

  await prisma.userSettings.upsert({
    where: { userId },
    create: {
      userId,
      gatewayUrl: gatewayUrl || null,
      model: model?.length ? model : null,
      gatewayTokenEnc: nextTokenEnc,
    },
    update: {
      gatewayUrl: gatewayUrl || null,
      model: model?.length ? model : null,
      gatewayTokenEnc: nextTokenEnc,
    },
  });

  return NextResponse.json({ ok: true });
}
