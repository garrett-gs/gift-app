import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { TopNav } from "@/components/layout/top-nav";
import { DeepLinkHandler } from "@/components/layout/deep-link-handler";
import { RefreshOnReturn } from "@/components/layout/refresh-on-return";
import { BiometricGate } from "@/components/auth/biometric-gate";
import { ShareCredentialsSync } from "@/components/auth/share-credentials-sync";
import { AddItemFab } from "@/components/layout/add-item-fab";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const displayName =
    user.user_metadata?.display_name ||
    user.email?.split("@")[0] ||
    "User";

  return (
    <BiometricGate>
      <div className="app-shell flex min-h-dvh">
        <Suspense>
          <DeepLinkHandler />
        </Suspense>
        <RefreshOnReturn />
        <ShareCredentialsSync />
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopNav displayName={displayName} />
          <main className="min-w-0 flex-1 px-4 py-6 pb-40 md:px-8 md:pb-24">{children}</main>
          <AddItemFab />
        </div>
      </div>
    </BiometricGate>
  );
}
