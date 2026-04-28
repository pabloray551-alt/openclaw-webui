import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { Sidebar } from "@/components/chat/sidebar";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <div className="flex h-dvh">
      <Sidebar email={session.user.email} />
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
