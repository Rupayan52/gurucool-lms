import { NextResponse } from "next/server";

const BOOT_SIGNATURE =
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.VERCEL_DEPLOYMENT_ID ||
  "gurucool-mobile-v2";

// Bump NEXT_PUBLIC_ANDROID_APK_VERSION in Vercel (or edit below) whenever you publish a new APK release
const LATEST_ANDROID_VERSION =
  process.env.NEXT_PUBLIC_ANDROID_APK_VERSION?.trim() || "1.2.0";

const ANDROID_APK_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim() || "";

const FORCE_ANDROID_UPDATE =
  process.env.NEXT_PUBLIC_ANDROID_FORCE_UPDATE?.toLowerCase() === "true";

export async function GET() {
  return NextResponse.json(
    {
      version: BOOT_SIGNATURE,
      timestamp: Date.now(),
      android: {
        latestVersion: LATEST_ANDROID_VERSION,
        downloadUrl: ANDROID_APK_DOWNLOAD_URL,
        forceUpdate: FORCE_ANDROID_UPDATE,
        releaseNotes: [
          "Real Android phone notifications with Quiet Hours (IST)",
          "Reliable GuruLens camera & gallery photo access",
          "Faster tab switching and native back-button support",
        ],
      },
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    }
  );
}
