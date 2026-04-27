import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function HomePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  // If the user already has conversations, jump to the most recent one so
  // landing on `/` feels like ChatGPT (picks up where you left off).
  const latest = await prisma.conversation.findFirst({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });
  if (latest) redirect(`/c/${latest.id}`);

  // Otherwise, create a fresh conversation and render the empty-state chat.
  const fresh = await prisma.conversation.create({
    data: { userId: session.user.id },
    select: { id: true },
  });
  redirect(`/c/${fresh.id}`);
}
