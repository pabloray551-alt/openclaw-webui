import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SettingsForm } from "@/components/settings/settings-form";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const settings = await prisma.userSettings.findUnique({
    where: { userId: session.user.id },
    select: { gatewayUrl: true, model: true, gatewayTokenEnc: true },
  });

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <p className="mt-1 text-sm text-muted">
        Configure the openclaw Gateway this client connects to.
      </p>
      <div className="mt-8">
        <SettingsForm
          initial={{
            gatewayUrl: settings?.gatewayUrl ?? "",
            model: settings?.model ?? "",
            hasToken: Boolean(settings?.gatewayTokenEnc),
          }}
          defaultGatewayUrl={process.env.NEXT_PUBLIC_DEFAULT_GATEWAY_URL ?? ""}
        />
      </div>
    </div>
  );
}
