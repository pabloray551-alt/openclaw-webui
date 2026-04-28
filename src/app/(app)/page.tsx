import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function HomePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  // Если у пользователя уже есть диалоги — открываем последний, чтобы
  // заход на `/` ощущался как ChatGPT (продолжаем с того места, где закончили).
  const latest = await prisma.conversation.findFirst({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
    select: { id: true },
  });
  if (latest) redirect(`/c/${latest.id}`);

  // Иначе создаём новый диалог и рендерим чат с пустым состоянием.
  const fresh = await prisma.conversation.create({
    data: { userId: session.user.id },
    select: { id: true },
  });
  redirect(`/c/${fresh.id}`);
}
