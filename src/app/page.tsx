import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth-guard";
import RootEntrySwitch from "@/components/RootEntrySwitch";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = searchParams ? await searchParams : {};
  const forceWeb = sp?.web === "1";

  // 1. Instant app-style session resume: skip welcome/auth if already signed in
  if (!forceWeb) {
    const session = await requireAuth().catch(() => null);
    if (session) {
      if (session.role === "TEACHER" || session.role === "ADMIN") {
        redirect("/teacher");
      }
      redirect("/dashboard");
    }
  }

  // 2. Detect Android WebView / APK on the server so the marketing page never flashes
  const hdrs = await headers();
  const ua = hdrs.get("user-agent") || "";
  const isNativeAppUa = /\bwv\b|GuruCoolApp/i.test(ua);

  return <RootEntrySwitch initialIsNativeApp={!forceWeb && isNativeAppUa} />;
}
