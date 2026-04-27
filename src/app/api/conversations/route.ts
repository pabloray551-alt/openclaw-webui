import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

/**
 * GET /api/conversations — list the current user's conversations, newest first.
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const conversations = await prisma.conversation.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, updatedAt: true },
  });

  return NextResponse.json({ conversations });
}

const createSchema = z.object({
  title: z.string().trim().max(200).optional(),
});

/**
 * POST /api/conversations — create a new conversation and return it.
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const conversation = await prisma.conversation.create({
    data: {
      userId: session.user.id,
      title: parsed.data.title?.length ? parsed.data.title : "New chat",
    },
    select: { id: true, title: true, updatedAt: true },
  });

  return NextResponse.json({ conversation }, { status: 201 });
}
